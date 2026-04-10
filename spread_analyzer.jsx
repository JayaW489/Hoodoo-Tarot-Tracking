import { useState, useEffect, useCallback, useRef } from "react";

// ─── CARD DATABASE ───
const SUITS = ["Baskets", "Sticks", "Knives", "Coins"];
const SUIT_ORDER = { Sticks: 0, Baskets: 1, Coins: 2, Knives: 3 };
const RANKS = ["Ace", "2", "3", "4", "5", "6", "7", "8", "9", "10"];
const COURTS = ["Son", "Daughter", "Mother", "Father"];
const COURT_ORDER = { Son: 0, Daughter: 1, Mother: 2, Father: 3 };

const MAJORS = [
  "The Ancestor", "Dr. Buzzard", "The Big Queen", "Big Mama John",
  "The Rootworker", "The Courting", "The Crossroads", "The Chariot",
  "Black Herman", "The Hermit", "The Wheel", "Railroad Bill",
  "The Hanged Man", "The Ancestors", "Aunt Caroline", "The Big House",
  "The Tower", "Grandchildren", "The Moon", "Big Mama",
  "Gullah Jack", "The World"
];

const ALL_CARDS = [
  ...MAJORS.map(name => ({ name, type: "major", suit: null, rank: null })),
  ...SUITS.flatMap(suit =>
    RANKS.map(rank => ({ name: `${rank} of ${suit}`, type: "minor", suit, rank }))
  ),
  ...SUITS.flatMap(suit =>
    COURTS.map(court => ({ name: `${court} of ${suit}`, type: "court", suit, court }))
  )
];

const POSITIONS = [
  { box: 1, row: 1, col: 1, label: "Past Relating" },
  { box: 2, row: 1, col: 2, label: "Past Creating" },
  { box: 3, row: 1, col: 3, label: "Past Outcome" },
  { box: 4, row: 2, col: 1, label: "Present Relating" },
  { box: 5, row: 2, col: 2, label: "Present Creating (Pivot)" },
  { box: 6, row: 2, col: 3, label: "Present Outcome" },
  { box: 7, row: 3, col: 1, label: "Future Relating" },
  { box: 8, row: 3, col: 2, label: "Future Creating" },
  { box: 9, row: 3, col: 3, label: "Future Outcome (Pure)" },
];

const COL_NAMES = { 1: "Relating", 2: "Creating", 3: "Outcome" };
const ROW_NAMES = { 1: "Past", 2: "Present", 3: "Future" };

// ─── ANALYSIS ENGINE ───
function analyzeSpread(cards) {
  const findings = [];
  if (cards.filter(c => c.card).length < 9) return findings;

  const grid = {};
  cards.forEach(c => { grid[c.box] = c; });

  // Orientation counts
  const upright = cards.filter(c => !c.reversed).length;
  const reversed = cards.filter(c => c.reversed).length;
  findings.push({ rule: 0, type: "ratio", label: "Orientation Ratio", detail: `${upright} upright, ${reversed} reversed` });

  // Type distribution
  const types = { major: 0, minor: 0, court: 0 };
  cards.forEach(c => { if (c.cardData) types[c.cardData.type]++; });
  findings.push({ rule: 0, type: "types", label: "Type Distribution", detail: `${types.major} majors, ${types.court} courts, ${types.minor} minors` });
  if (types.major === 3 && types.court === 3 && types.minor === 3) {
    findings.push({ rule: 0, type: "balance", label: "Perfect Type Balance", detail: "3/3/3 distribution achieved" });
  }

  // Latin square check (one upright per row, one per column)
  const uprightPositions = cards.filter(c => !c.reversed);
  const uprightRows = new Set(uprightPositions.map(c => POSITIONS[c.box - 1].row));
  const uprightCols = new Set(uprightPositions.map(c => POSITIONS[c.box - 1].col));
  if (upright === 3 && uprightRows.size === 3 && uprightCols.size === 3) {
    findings.push({ rule: 0, type: "latin", label: "Latin Square", detail: "Uprights form a perfect permutation — one per row, one per column. Maximum efficiency." });
  }

  // Symmetry check: row orientations mirror column orientations
  const rowPatterns = [1, 2, 3].map(r =>
    [1, 2, 3].map(c => grid[((r - 1) * 3) + c]?.reversed ? "R" : "U").join("")
  );
  const colPatterns = [1, 2, 3].map(c =>
    [1, 2, 3].map(r => grid[((r - 1) * 3) + c]?.reversed ? "R" : "U").join("")
  );
  let symmetric = true;
  for (let i = 0; i < 3; i++) {
    if (rowPatterns[i] !== colPatterns[i]) symmetric = false;
  }
  if (symmetric) {
    findings.push({ rule: 6, type: "sync", label: "Fate-Epiphany Synchronization", detail: "Row orientations mirror column orientations. Fate and epiphany are sending the same signal." });
  }

  // Anti-diagonal check (boxes 3, 5, 7)
  const antiDiag = [3, 5, 7].map(b => grid[b]);
  if (antiDiag.every(c => c?.reversed)) {
    findings.push({ rule: 2, type: "structural", label: "Anti-Diagonal Reversed", detail: "Boxes 3, 5, 7 all reversed. May be structural condition, not recognition prompt." });
  }
  if (antiDiag.every(c => !c?.reversed)) {
    findings.push({ rule: 0, type: "structural", label: "Anti-Diagonal Upright", detail: "Boxes 3, 5, 7 all upright. Center path is clear." });
  }

  // Main diagonal check (boxes 1, 5, 9)
  const mainDiag = [1, 5, 9].map(b => grid[b]);
  if (mainDiag.every(c => c?.reversed)) {
    findings.push({ rule: 0, type: "structural", label: "Main Diagonal Reversed", detail: "Boxes 1, 5, 9 all reversed. Identity-pivot-outcome path blocked." });
  }
  if (mainDiag.every(c => !c?.reversed)) {
    findings.push({ rule: 0, type: "structural", label: "Main Diagonal Upright", detail: "Boxes 1, 5, 9 all upright. Identity-pivot-outcome path clear." });
  }

  // Rule 1: Out-of-sequence cards in same row
  for (let r = 1; r <= 3; r++) {
    const rowCards = [1, 2, 3].map(c => grid[((r - 1) * 3) + c]).filter(c => c?.cardData);
    // Check numbered cards in same suit
    const numbered = rowCards.filter(c => c.cardData.type === "minor" && c.cardData.rank);
    const suitGroups = {};
    numbered.forEach(c => {
      if (!suitGroups[c.cardData.suit]) suitGroups[c.cardData.suit] = [];
      suitGroups[c.cardData.suit].push(c);
    });
    Object.entries(suitGroups).forEach(([suit, group]) => {
      if (group.length >= 2) {
        const vals = group.map(c => parseInt(c.cardData.rank === "Ace" ? "1" : c.cardData.rank));
        for (let i = 1; i < vals.length; i++) {
          if (vals[i] < vals[i - 1]) {
            findings.push({ rule: 1, type: "temporal", label: `Temporal Inversion Row ${r}`, detail: `${suit}: ${group.map(c => c.card).join(" → ")}. Effect preceded cause.` });
          }
        }
      }
    });
    // Check same-rank court cards
    const courts = rowCards.filter(c => c.cardData.type === "court" && c.cardData.court);
    const courtRankGroups = {};
    courts.forEach(c => {
      const rank = c.cardData.court;
      if (!courtRankGroups[rank]) courtRankGroups[rank] = [];
      courtRankGroups[rank].push(c);
    });
    Object.entries(courtRankGroups).forEach(([rank, group]) => {
      if (group.length >= 2) {
        const suitsInOrder = group.map(c => SUIT_ORDER[c.cardData.suit]);
        for (let i = 1; i < suitsInOrder.length; i++) {
          if (suitsInOrder[i] < suitsInOrder[i - 1]) {
            findings.push({ rule: 1, type: "temporal", label: `Same Rank Row ${r}`, detail: `Two ${rank}s: ${group.map(c => `${c.card} (${c.reversed ? "R" : "U"})`).join(", ")}. Out of suit sequence.` });
          }
        }
      }
    });
  }

  // Box 1 / Box 9 mirror (rule from insights doc)
  const b1 = grid[1], b9 = grid[9];
  if (b1 && b9) {
    const mirror = b1.reversed !== b9.reversed ? "opposite orientation" : "same orientation";
    findings.push({ rule: 0, type: "mirror", label: "Box 1 ↔ Box 9 Mirror", detail: `${b1.card} (${b1.reversed ? "R" : "U"}) ↔ ${b9.card} (${b9.reversed ? "R" : "U"}). ${mirror}. Cause and effect.` });
  }

  // Column analysis
  for (let c = 1; c <= 3; c++) {
    const colCards = [1, 2, 3].map(r => grid[((r - 1) * 3) + c]);
    const orientations = colCards.map(card => card?.reversed ? "R" : "U").join(" → ");
    const allReversed = colCards.every(card => card?.reversed);
    const allUpright = colCards.every(card => !card?.reversed);

    let colStatus = "";
    if (allUpright) colStatus = "Fully resolved";
    else if (allReversed) colStatus = "Fully unrecognized";
    else if (!colCards[2]?.reversed) colStatus = "Resolving toward future";
    else if (!colCards[0]?.reversed && colCards[2]?.reversed) colStatus = "Degrading";

    // Track suit movement in column
    const suitFlow = colCards.map(card => card?.cardData?.suit || "Major").join(" → ");

    // Track type movement
    const typeFlow = colCards.map(card => card?.cardData?.type || "?").join(" → ");

    // Detect direction: personal→universal or universal→personal
    const typeOrder = colCards.map(card => card?.cardData?.type);
    let direction = "";
    if (typeOrder[0] === "court" && typeOrder[2] === "major") direction = "Personal → Universal (expanding)";
    else if (typeOrder[0] === "major" && typeOrder[2] === "court") direction = "Universal → Personal (funneling)";
    else if (typeOrder[0] === "major" && typeOrder[2] === "minor") direction = "Archetypal → Specific (funneling)";
    else if (typeOrder[0] === "minor" && typeOrder[2] === "major") direction = "Specific → Archetypal (expanding)";

    findings.push({
      rule: 3, type: "column", label: `${COL_NAMES[c]} Column`,
      detail: `${orientations}. ${colStatus}. Types: ${typeFlow}. Suits: ${suitFlow}.${direction ? " Direction: " + direction : ""}`
    });
  }

  // Row analysis
  for (let r = 1; r <= 3; r++) {
    const rowCards = [1, 2, 3].map(c => grid[((r - 1) * 3) + c]);
    const orientations = rowCards.map(card => card?.reversed ? "R" : "U").join(" → ");
    const suitFlow = rowCards.map(card => card?.cardData?.suit || "Major").join(" → ");
    const typeFlow = rowCards.map(card => card?.cardData?.type || "?").join(" → ");
    findings.push({
      rule: 0, type: "row", label: `${ROW_NAMES[r]} Row`,
      detail: `${orientations}. Types: ${typeFlow}. Suits: ${suitFlow}.`
    });
  }

  // Suit frequency
  const suitCount = {};
  cards.forEach(c => {
    const s = c.cardData?.suit || "Major";
    suitCount[s] = (suitCount[s] || 0) + 1;
  });
  findings.push({ rule: 0, type: "suits", label: "Suit Distribution", detail: Object.entries(suitCount).map(([s, n]) => `${s}: ${n}`).join(", ") });

  // Pivot analysis (Box 5)
  const pivot = grid[5];
  if (pivot) {
    findings.push({ rule: 20, type: "pivot", label: "Pivot (Box 5)", detail: `${pivot.card} (${pivot.reversed ? "R — still converting" : "U — conversion active"}). Type: ${pivot.cardData?.type}.` });
  }

  // Box 9 analysis
  if (b9) {
    findings.push({ rule: 0, type: "outcome", label: "Pure Outcome (Box 9)", detail: `${b9.card} (${b9.reversed ? "R — not yet recognized" : "U — recognized"}). No action dimension.` });
  }

  // Number sum
  const numbers = cards.filter(c => c.cardData?.rank && c.cardData.rank !== "Ace")
    .map(c => parseInt(c.cardData.rank));
  const aces = cards.filter(c => c.cardData?.rank === "Ace").length;
  const total = numbers.reduce((a, b) => a + b, 0) + aces;
  if (total > 0) {
    const reduced = reduceNumber(total);
    findings.push({ rule: 0, type: "numerology", label: "Number Sum", detail: `Total: ${total}, reduces to ${reduced}` });
  }

  // Four corners (1, 3, 7, 9)
  const corners = [1, 3, 7, 9].map(b => grid[b]);
  findings.push({
    rule: 0, type: "corners", label: "Four Corners",
    detail: corners.map(c => `${c.card} (${c.reversed ? "R" : "U"})`).join(" → ")
  });

  return findings;
}

function reduceNumber(n) {
  while (n > 9 && n !== 11 && n !== 22) {
    n = String(n).split("").reduce((a, b) => a + parseInt(b), 0);
  }
  return n;
}

// Cross-spread analysis
function analyzeCrossSpreads(spreads) {
  if (spreads.length < 2) return [];
  const findings = [];
  const recent = spreads.slice(-5);

  // Track pivot changes
  const pivots = recent.map(s => {
    const p = s.cards.find(c => c.box === 5);
    return p ? { card: p.card, reversed: p.reversed, date: s.date } : null;
  }).filter(Boolean);

  if (pivots.length >= 2) {
    const pivotChanged = pivots.some((p, i) => i > 0 && p.card !== pivots[i - 1].card);
    const pivotFlipped = pivots.some((p, i) => i > 0 && p.card === pivots[i - 1].card && p.reversed !== pivots[i - 1].reversed);
    if (pivotChanged) {
      findings.push({ type: "cross", label: "Pivot Changing", detail: `Pivot cards across recent spreads: ${pivots.map(p => `${p.reversed ? "R " : ""}${p.card}`).join(" → ")}. Active conversion.` });
    }
    if (pivotFlipped) {
      findings.push({ type: "cross", label: "Pivot Flipped", detail: "Same card in pivot changed orientation between spreads." });
    }
  }

  // Track box 9
  const box9s = recent.map(s => {
    const b = s.cards.find(c => c.box === 9);
    return b ? { card: b.card, reversed: b.reversed, type: b.cardData?.type } : null;
  }).filter(Boolean);

  if (box9s.length >= 2) {
    findings.push({ type: "cross", label: "Box 9 Progression", detail: box9s.map(b => `${b.reversed ? "R " : ""}${b.card} (${b.type})`).join(" → ") });
  }

  // Track orientation ratio shifts
  const ratios = recent.map(s => {
    const u = s.cards.filter(c => !c.reversed).length;
    return { upright: u, reversed: 9 - u, date: s.date };
  });
  if (ratios.length >= 2) {
    const ratioStr = ratios.map(r => `${r.upright}U/${r.reversed}R`).join(" → ");
    findings.push({ type: "cross", label: "Orientation Shift", detail: ratioStr });
  }

  // Track column resolution across spreads
  for (let c = 1; c <= 3; c++) {
    const colStates = recent.map(s => {
      const colCards = [1, 2, 3].map(r => s.cards.find(card => card.box === ((r - 1) * 3) + c));
      const allUp = colCards.every(card => !card?.reversed);
      const allRev = colCards.every(card => card?.reversed);
      return allUp ? "resolved" : allRev ? "unresolved" : "mixed";
    });
    if (colStates.some((s, i) => i > 0 && s !== colStates[i - 1])) {
      findings.push({ type: "cross", label: `${COL_NAMES[c]} Column Rate`, detail: colStates.join(" → ") });
    }
  }

  // Track recurring cards
  const cardFreq = {};
  recent.forEach(s => {
    s.cards.forEach(c => {
      if (!cardFreq[c.card]) cardFreq[c.card] = { count: 0, positions: [], orientations: [] };
      cardFreq[c.card].count++;
      cardFreq[c.card].positions.push(c.box);
      cardFreq[c.card].orientations.push(c.reversed ? "R" : "U");
    });
  });
  Object.entries(cardFreq)
    .filter(([_, v]) => v.count >= 2)
    .sort((a, b) => b[1].count - a[1].count)
    .forEach(([card, data]) => {
      findings.push({
        type: "cross", label: `Recurring: ${card}`,
        detail: `Appeared ${data.count}x. Positions: ${data.positions.join(", ")}. Orientations: ${data.orientations.join(", ")}`
      });
    });

  // Track Latin square emergence
  const latinHistory = recent.map(s => {
    const up = s.cards.filter(c => !c.reversed);
    if (up.length !== 3) return false;
    const rows = new Set(up.map(c => POSITIONS[c.box - 1].row));
    const cols = new Set(up.map(c => POSITIONS[c.box - 1].col));
    return rows.size === 3 && cols.size === 3;
  });
  if (latinHistory.includes(true)) {
    findings.push({ type: "cross", label: "Latin Square History", detail: latinHistory.map((v, i) => v ? "✓" : "✗").join(" → ") });
  }

  // Symmetry tracking
  const symHistory = recent.map(s => {
    const grid = {};
    s.cards.forEach(c => { grid[c.box] = c; });
    const rowP = [1, 2, 3].map(r => [1, 2, 3].map(c => grid[((r - 1) * 3) + c]?.reversed ? "R" : "U").join(""));
    const colP = [1, 2, 3].map(c => [1, 2, 3].map(r => grid[((r - 1) * 3) + c]?.reversed ? "R" : "U").join(""));
    return rowP[0] === colP[0] && rowP[1] === colP[1] && rowP[2] === colP[2];
  });
  if (symHistory.includes(true)) {
    findings.push({ type: "cross", label: "Symmetry History", detail: symHistory.map((v, i) => v ? "SYNC" : "—").join(" → ") });
  }

  return findings;
}

// ─── STORAGE ───
async function loadSpreads() {
  try {
    const result = await window.storage.get("spreads-data");
    return result ? JSON.parse(result.value) : [];
  } catch { return []; }
}

async function saveSpreads(spreads) {
  try {
    await window.storage.set("spreads-data", JSON.stringify(spreads));
  } catch (e) { console.error("Save failed:", e); }
}

async function loadOutcomes() {
  try {
    const result = await window.storage.get("outcomes-data");
    return result ? JSON.parse(result.value) : {};
  } catch { return {}; }
}

async function saveOutcomes(outcomes) {
  try {
    await window.storage.set("outcomes-data", JSON.stringify(outcomes));
  } catch (e) { console.error("Save failed:", e); }
}

// ─── MAIN APP ───
export default function SpreadAnalyzer() {
  const [view, setView] = useState("input"); // input, analysis, history, cross, patterns
  const [spreads, setSpreads] = useState([]);
  const [outcomes, setOutcomes] = useState({});
  const [loading, setLoading] = useState(true);
  const [currentSpread, setCurrentSpread] = useState(
    POSITIONS.map(p => ({ box: p.box, card: "", reversed: false, cardData: null }))
  );
  const [spreadDate, setSpreadDate] = useState(new Date().toISOString().slice(0, 16));
  const [spreadNote, setSpreadNote] = useState("");
  const [selectedSpread, setSelectedSpread] = useState(null);
  const [searchCard, setSearchCard] = useState("");
  const [outcomeText, setOutcomeText] = useState("");
  const [editingOutcome, setEditingOutcome] = useState(null);
  const [notification, setNotification] = useState("");

  useEffect(() => {
    (async () => {
      const s = await loadSpreads();
      const o = await loadOutcomes();
      setSpreads(s);
      setOutcomes(o);
      setLoading(false);
    })();
  }, []);

  const notify = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(""), 2500);
  };

  const updateCard = (box, cardName) => {
    const cardData = ALL_CARDS.find(c => c.name === cardName) || null;
    setCurrentSpread(prev => prev.map(c =>
      c.box === box ? { ...c, card: cardName, cardData } : c
    ));
  };

  const toggleReversed = (box) => {
    setCurrentSpread(prev => prev.map(c =>
      c.box === box ? { ...c, reversed: !c.reversed } : c
    ));
  };

  const saveSpread = async () => {
    if (currentSpread.filter(c => c.card).length < 9) {
      notify("Fill all 9 positions");
      return;
    }
    const spread = {
      id: Date.now().toString(),
      date: spreadDate,
      note: spreadNote,
      cards: currentSpread.map(c => ({ ...c })),
    };
    const updated = [...spreads, spread].sort((a, b) => new Date(a.date) - new Date(b.date));
    setSpreads(updated);
    await saveSpreads(updated);
    setSelectedSpread(spread);
    setView("analysis");
    notify("Spread saved");
    resetInput();
  };

  const resetInput = () => {
    setCurrentSpread(POSITIONS.map(p => ({ box: p.box, card: "", reversed: false, cardData: null })));
    setSpreadDate(new Date().toISOString().slice(0, 16));
    setSpreadNote("");
  };

  const deleteSpread = async (id) => {
    const updated = spreads.filter(s => s.id !== id);
    setSpreads(updated);
    await saveSpreads(updated);
    const updatedOutcomes = { ...outcomes };
    delete updatedOutcomes[id];
    setOutcomes(updatedOutcomes);
    await saveOutcomes(updatedOutcomes);
    if (selectedSpread?.id === id) setSelectedSpread(null);
    notify("Deleted");
  };

  const saveOutcome = async (spreadId) => {
    if (!outcomeText.trim()) return;
    const updated = {
      ...outcomes,
      [spreadId]: {
        text: outcomeText,
        date: new Date().toISOString(),
      }
    };
    setOutcomes(updated);
    await saveOutcomes(updated);
    setOutcomeText("");
    setEditingOutcome(null);
    notify("Outcome logged");
  };

  const filteredCards = searchCard
    ? ALL_CARDS.filter(c => c.name.toLowerCase().includes(searchCard.toLowerCase()))
    : ALL_CARDS;

  if (loading) return <div style={styles.loading}>Loading spread data...</div>;

  return (
    <div style={styles.app}>
      {notification && <div style={styles.notification}>{notification}</div>}

      {/* NAV */}
      <div style={styles.nav}>
        <div style={styles.title}>SPREAD ANALYZER</div>
        <div style={styles.navButtons}>
          {[
            ["input", "New Pull"],
            ["history", `History (${spreads.length})`],
            ["cross", "Cross-Analysis"],
            ["patterns", "Patterns"]
          ].map(([v, label]) => (
            <button key={v} onClick={() => setView(v)}
              style={{ ...styles.navBtn, ...(view === v ? styles.navBtnActive : {}) }}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* INPUT VIEW */}
      {view === "input" && (
        <div style={styles.content}>
          <div style={styles.inputHeader}>
            <input type="datetime-local" value={spreadDate}
              onChange={e => setSpreadDate(e.target.value)} style={styles.dateInput} />
            <input placeholder="Note (optional)" value={spreadNote}
              onChange={e => setSpreadNote(e.target.value)} style={styles.noteInput} />
          </div>

          <div style={styles.grid}>
            {POSITIONS.map(pos => {
              const card = currentSpread.find(c => c.box === pos.box);
              return (
                <div key={pos.box} style={{
                  ...styles.gridCell,
                  ...(card?.reversed ? styles.gridCellReversed : {}),
                  ...(card?.card ? styles.gridCellFilled : {})
                }}>
                  <div style={styles.boxLabel}>Box {pos.box}</div>
                  <div style={styles.posLabel}>{pos.label}</div>
                  <select value={card?.card || ""} onChange={e => updateCard(pos.box, e.target.value)}
                    style={styles.cardSelect}>
                    <option value="">Select card</option>
                    <optgroup label="─── Elders (Major) ───">
                      {MAJORS.map(m => <option key={m} value={m}>{m}</option>)}
                    </optgroup>
                    {SUITS.map(suit => (
                      <optgroup key={suit} label={`─── ${suit} ───`}>
                        {COURTS.map(court => (
                          <option key={`${court}-${suit}`} value={`${court} of ${suit}`}>{court} of {suit}</option>
                        ))}
                        {RANKS.map(rank => (
                          <option key={`${rank}-${suit}`} value={`${rank} of ${suit}`}>{rank} of {suit}</option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <button onClick={() => toggleReversed(pos.box)}
                    style={{ ...styles.revBtn, ...(card?.reversed ? styles.revBtnActive : {}) }}>
                    {card?.reversed ? "R ↓" : "U ↑"}
                  </button>
                </div>
              );
            })}
          </div>

          <button onClick={saveSpread} style={styles.saveBtn}>
            Save & Analyze
          </button>
        </div>
      )}

      {/* ANALYSIS VIEW */}
      {view === "analysis" && selectedSpread && (
        <div style={styles.content}>
          <div style={styles.analysisHeader}>
            <span>{new Date(selectedSpread.date).toLocaleString()}</span>
            {selectedSpread.note && <span style={styles.analysiNote}>{selectedSpread.note}</span>}
          </div>

          {/* Mini grid display */}
          <div style={styles.miniGrid}>
            {selectedSpread.cards.map(c => (
              <div key={c.box} style={{
                ...styles.miniCell,
                ...(c.reversed ? styles.miniCellR : styles.miniCellU)
              }}>
                <span style={styles.miniBox}>{c.box}</span>
                <span style={styles.miniCard}>{c.reversed ? "R " : ""}{c.card}</span>
              </div>
            ))}
          </div>

          {/* Findings */}
          <div style={styles.findings}>
            <div style={styles.sectionTitle}>STRUCTURAL ANALYSIS</div>
            {analyzeSpread(selectedSpread.cards).map((f, i) => (
              <div key={i} style={{
                ...styles.finding,
                ...(f.type === "sync" ? styles.findingHighlight : {}),
                ...(f.type === "latin" ? styles.findingHighlight : {}),
                ...(f.type === "temporal" ? styles.findingWarn : {}),
              }}>
                <div style={styles.findingLabel}>
                  {f.label}
                  {f.rule > 0 && <span style={styles.ruleTag}>Rule {f.rule}</span>}
                </div>
                <div style={styles.findingDetail}>{f.detail}</div>
              </div>
            ))}
          </div>

          {/* Outcome logging */}
          <div style={styles.outcomeSection}>
            <div style={styles.sectionTitle}>OUTCOME (log when 2-3 day offset resolves)</div>
            {outcomes[selectedSpread.id] ? (
              <div style={styles.outcomeLogged}>
                <div>{outcomes[selectedSpread.id].text}</div>
                <div style={styles.outcomeDate}>
                  Logged: {new Date(outcomes[selectedSpread.id].date).toLocaleString()}
                </div>
              </div>
            ) : (
              <div style={styles.outcomeInput}>
                <textarea placeholder="What manifested 2-3 days after this pull?"
                  value={outcomeText} onChange={e => setOutcomeText(e.target.value)}
                  style={styles.outcomeTextarea} />
                <button onClick={() => saveOutcome(selectedSpread.id)} style={styles.outcomeBtn}>
                  Log Outcome
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* HISTORY VIEW */}
      {view === "history" && (
        <div style={styles.content}>
          <div style={styles.sectionTitle}>SPREAD HISTORY ({spreads.length})</div>
          {spreads.length === 0 && <div style={styles.empty}>No spreads yet. Start pulling.</div>}
          {[...spreads].reverse().map(s => (
            <div key={s.id} style={styles.historyItem} onClick={() => { setSelectedSpread(s); setView("analysis"); }}>
              <div style={styles.historyDate}>{new Date(s.date).toLocaleString()}</div>
              <div style={styles.historyCards}>
                {s.cards.map(c => (
                  <span key={c.box} style={{
                    ...styles.historyCard,
                    ...(c.reversed ? styles.historyCardR : {})
                  }}>
                    {c.reversed ? "R " : ""}{c.card}
                  </span>
                ))}
              </div>
              {s.note && <div style={styles.historyNote}>{s.note}</div>}
              {outcomes[s.id] && <div style={styles.historyOutcome}>✓ Outcome logged</div>}
              <button onClick={e => { e.stopPropagation(); deleteSpread(s.id); }}
                style={styles.deleteBtn}>×</button>
            </div>
          ))}
        </div>
      )}

      {/* CROSS-ANALYSIS VIEW */}
      {view === "cross" && (
        <div style={styles.content}>
          <div style={styles.sectionTitle}>CROSS-SPREAD ANALYSIS</div>
          {spreads.length < 2 ? (
            <div style={styles.empty}>Need at least 2 spreads for cross-analysis.</div>
          ) : (
            <>
              {analyzeCrossSpreads(spreads).map((f, i) => (
                <div key={i} style={styles.finding}>
                  <div style={styles.findingLabel}>{f.label}</div>
                  <div style={styles.findingDetail}>{f.detail}</div>
                </div>
              ))}
            </>
          )}
        </div>
      )}

      {/* PATTERNS VIEW */}
      {view === "patterns" && (
        <div style={styles.content}>
          <div style={styles.sectionTitle}>PATTERN LIBRARY</div>
          {spreads.length < 3 ? (
            <div style={styles.empty}>Need at least 3 spreads with outcomes to detect patterns.</div>
          ) : (
            <>
              {/* Structural configs that preceded logged outcomes */}
              <div style={styles.patternSection}>
                <div style={styles.patternTitle}>Outcome-Paired Configurations</div>
                {Object.entries(outcomes).map(([id, outcome]) => {
                  const spread = spreads.find(s => s.id === id);
                  if (!spread) return null;
                  const findings = analyzeSpread(spread.cards);
                  const hasLatin = findings.some(f => f.type === "latin");
                  const hasSync = findings.some(f => f.type === "sync");
                  const upright = spread.cards.filter(c => !c.reversed).length;
                  const types = { major: 0, minor: 0, court: 0 };
                  spread.cards.forEach(c => { if (c.cardData) types[c.cardData.type]++; });

                  return (
                    <div key={id} style={styles.patternItem}>
                      <div style={styles.patternConfig}>
                        <span>{upright}U/{9 - upright}R</span>
                        <span>{types.major}M/{types.court}C/{types.minor}m</span>
                        {hasLatin && <span style={styles.patternTag}>Latin</span>}
                        {hasSync && <span style={styles.patternTag}>Sync</span>}
                      </div>
                      <div style={styles.patternOutcome}>{outcome.text}</div>
                      <div style={styles.patternDate}>
                        Pull: {new Date(spread.date).toLocaleDateString()} →
                        Outcome: {new Date(outcome.date).toLocaleDateString()}
                      </div>
                    </div>
                  );
                })}
                {Object.keys(outcomes).length === 0 && (
                  <div style={styles.empty}>No outcomes logged yet. Log outcomes on individual spreads when the 2-3 day offset resolves.</div>
                )}
              </div>

              {/* Recurring structural features */}
              <div style={styles.patternSection}>
                <div style={styles.patternTitle}>Structural Frequency</div>
                {(() => {
                  const features = { latin: 0, sync: 0, antiDiagR: 0, mainDiagR: 0, pivotR: 0, box9R: 0 };
                  spreads.forEach(s => {
                    const f = analyzeSpread(s.cards);
                    if (f.some(x => x.type === "latin")) features.latin++;
                    if (f.some(x => x.type === "sync")) features.sync++;
                    if (f.some(x => x.label === "Anti-Diagonal Reversed")) features.antiDiagR++;
                    if (f.some(x => x.label === "Main Diagonal Reversed")) features.mainDiagR++;
                    const pivot = s.cards.find(c => c.box === 5);
                    if (pivot?.reversed) features.pivotR++;
                    const b9 = s.cards.find(c => c.box === 9);
                    if (b9?.reversed) features.box9R++;
                  });
                  return Object.entries(features)
                    .filter(([_, v]) => v > 0)
                    .map(([k, v]) => (
                      <div key={k} style={styles.freqItem}>
                        <span style={styles.freqLabel}>{k}</span>
                        <span style={styles.freqBar}>
                          <span style={{ ...styles.freqFill, width: `${(v / spreads.length) * 100}%` }} />
                        </span>
                        <span style={styles.freqCount}>{v}/{spreads.length}</span>
                      </div>
                    ));
                })()}
              </div>

              {/* Offset tracking */}
              <div style={styles.patternSection}>
                <div style={styles.patternTitle}>Offset Tracking</div>
                {Object.entries(outcomes).map(([id, outcome]) => {
                  const spread = spreads.find(s => s.id === id);
                  if (!spread) return null;
                  const pullDate = new Date(spread.date);
                  const outcomeDate = new Date(outcome.date);
                  const daysDiff = Math.round((outcomeDate - pullDate) / (1000 * 60 * 60 * 24));
                  return (
                    <div key={id} style={styles.offsetItem}>
                      <span>{daysDiff} days</span>
                      <span style={styles.offsetNote}>{spread.note || new Date(spread.date).toLocaleDateString()}</span>
                    </div>
                  );
                })}
                {Object.keys(outcomes).length >= 3 && (() => {
                  const diffs = Object.entries(outcomes).map(([id, o]) => {
                    const s = spreads.find(sp => sp.id === id);
                    if (!s) return null;
                    return Math.round((new Date(o.date) - new Date(s.date)) / (1000 * 60 * 60 * 24));
                  }).filter(Boolean);
                  const avg = (diffs.reduce((a, b) => a + b, 0) / diffs.length).toFixed(1);
                  return <div style={styles.offsetAvg}>Average offset: {avg} days</div>;
                })()}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ─── STYLES ───
const styles = {
  app: {
    fontFamily: "'JetBrains Mono', 'SF Mono', 'Fira Code', monospace",
    background: "transparent",
    color: "var(--text-color, #e8e6e3)",
    minHeight: "100vh",
    fontSize: "13px",
    lineHeight: "1.5",
    position: "relative",
  },
  loading: {
    padding: "40px",
    textAlign: "center",
    color: "var(--text-secondary, #888)",
  },
  notification: {
    position: "fixed",
    top: "12px",
    left: "50%",
    transform: "translateX(-50%)",
    background: "var(--text-color, #e8e6e3)",
    color: "var(--bg-color, #1a1a1a)",
    padding: "8px 20px",
    borderRadius: "4px",
    fontSize: "12px",
    fontWeight: "600",
    zIndex: 100,
    letterSpacing: "0.05em",
  },
  nav: {
    padding: "16px 20px",
    borderBottom: "1px solid var(--border-color, #333)",
  },
  title: {
    fontSize: "11px",
    fontWeight: "700",
    letterSpacing: "0.2em",
    marginBottom: "12px",
    color: "var(--text-secondary, #888)",
  },
  navButtons: {
    display: "flex",
    gap: "4px",
    flexWrap: "wrap",
  },
  navBtn: {
    background: "transparent",
    border: "1px solid var(--border-color, #333)",
    color: "var(--text-secondary, #888)",
    padding: "6px 12px",
    borderRadius: "3px",
    fontSize: "11px",
    cursor: "pointer",
    fontFamily: "inherit",
    letterSpacing: "0.03em",
  },
  navBtnActive: {
    background: "var(--text-color, #e8e6e3)",
    color: "var(--bg-color, #1a1a1a)",
    borderColor: "var(--text-color, #e8e6e3)",
  },
  content: {
    padding: "20px",
  },
  inputHeader: {
    display: "flex",
    gap: "8px",
    marginBottom: "16px",
    flexWrap: "wrap",
  },
  dateInput: {
    background: "transparent",
    border: "1px solid var(--border-color, #333)",
    color: "var(--text-color, #e8e6e3)",
    padding: "8px",
    borderRadius: "3px",
    fontFamily: "inherit",
    fontSize: "12px",
  },
  noteInput: {
    background: "transparent",
    border: "1px solid var(--border-color, #333)",
    color: "var(--text-color, #e8e6e3)",
    padding: "8px",
    borderRadius: "3px",
    fontFamily: "inherit",
    fontSize: "12px",
    flex: 1,
    minWidth: "150px",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gap: "6px",
    marginBottom: "16px",
  },
  gridCell: {
    border: "1px solid var(--border-color, #333)",
    borderRadius: "4px",
    padding: "8px",
    display: "flex",
    flexDirection: "column",
    gap: "4px",
    minHeight: "100px",
    transition: "all 0.15s",
  },
  gridCellFilled: {
    borderColor: "var(--text-secondary, #666)",
  },
  gridCellReversed: {
    borderColor: "#c4785a",
    background: "rgba(196, 120, 90, 0.06)",
  },
  boxLabel: {
    fontSize: "10px",
    fontWeight: "700",
    letterSpacing: "0.15em",
    color: "var(--text-secondary, #666)",
  },
  posLabel: {
    fontSize: "9px",
    color: "var(--text-secondary, #555)",
    letterSpacing: "0.05em",
  },
  cardSelect: {
    background: "transparent",
    border: "1px solid var(--border-color, #333)",
    color: "var(--text-color, #e8e6e3)",
    padding: "4px",
    borderRadius: "2px",
    fontFamily: "inherit",
    fontSize: "11px",
    width: "100%",
  },
  revBtn: {
    background: "transparent",
    border: "1px solid var(--border-color, #333)",
    color: "var(--text-secondary, #888)",
    padding: "3px 8px",
    borderRadius: "2px",
    cursor: "pointer",
    fontFamily: "inherit",
    fontSize: "11px",
    alignSelf: "flex-start",
  },
  revBtnActive: {
    background: "rgba(196, 120, 90, 0.15)",
    borderColor: "#c4785a",
    color: "#c4785a",
  },
  saveBtn: {
    background: "var(--text-color, #e8e6e3)",
    color: "var(--bg-color, #1a1a1a)",
    border: "none",
    padding: "10px 24px",
    borderRadius: "3px",
    fontSize: "12px",
    fontWeight: "600",
    cursor: "pointer",
    fontFamily: "inherit",
    letterSpacing: "0.05em",
    width: "100%",
  },
  analysisHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "16px",
    fontSize: "12px",
    color: "var(--text-secondary, #888)",
    flexWrap: "wrap",
    gap: "8px",
  },
  analysiNote: {
    fontStyle: "italic",
  },
  miniGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gap: "4px",
    marginBottom: "20px",
  },
  miniCell: {
    padding: "6px 8px",
    borderRadius: "3px",
    fontSize: "11px",
    display: "flex",
    gap: "6px",
    alignItems: "center",
  },
  miniCellU: {
    background: "rgba(120, 180, 120, 0.1)",
    border: "1px solid rgba(120, 180, 120, 0.25)",
  },
  miniCellR: {
    background: "rgba(196, 120, 90, 0.1)",
    border: "1px solid rgba(196, 120, 90, 0.25)",
    color: "#c4785a",
  },
  miniBox: {
    fontWeight: "700",
    fontSize: "10px",
    color: "var(--text-secondary, #666)",
    minWidth: "14px",
  },
  miniCard: {
    fontSize: "11px",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  findings: {
    display: "flex",
    flexDirection: "column",
    gap: "6px",
    marginBottom: "20px",
  },
  sectionTitle: {
    fontSize: "10px",
    fontWeight: "700",
    letterSpacing: "0.2em",
    color: "var(--text-secondary, #666)",
    marginBottom: "12px",
    paddingBottom: "6px",
    borderBottom: "1px solid var(--border-color, #333)",
  },
  finding: {
    padding: "8px 12px",
    border: "1px solid var(--border-color, #2a2a2a)",
    borderRadius: "3px",
    background: "rgba(255,255,255,0.02)",
  },
  findingHighlight: {
    borderColor: "rgba(120, 180, 120, 0.4)",
    background: "rgba(120, 180, 120, 0.05)",
  },
  findingWarn: {
    borderColor: "rgba(196, 120, 90, 0.4)",
    background: "rgba(196, 120, 90, 0.05)",
  },
  findingLabel: {
    fontSize: "11px",
    fontWeight: "600",
    marginBottom: "2px",
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  ruleTag: {
    fontSize: "9px",
    padding: "1px 6px",
    borderRadius: "2px",
    background: "rgba(255,255,255,0.08)",
    color: "var(--text-secondary, #888)",
    fontWeight: "400",
  },
  findingDetail: {
    fontSize: "11px",
    color: "var(--text-secondary, #999)",
    lineHeight: "1.6",
  },
  outcomeSection: {
    marginTop: "20px",
  },
  outcomeLogged: {
    padding: "12px",
    border: "1px solid rgba(120, 180, 120, 0.3)",
    borderRadius: "3px",
    background: "rgba(120, 180, 120, 0.05)",
    fontSize: "12px",
  },
  outcomeDate: {
    marginTop: "6px",
    fontSize: "10px",
    color: "var(--text-secondary, #666)",
  },
  outcomeInput: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },
  outcomeTextarea: {
    background: "transparent",
    border: "1px solid var(--border-color, #333)",
    color: "var(--text-color, #e8e6e3)",
    padding: "10px",
    borderRadius: "3px",
    fontFamily: "inherit",
    fontSize: "12px",
    minHeight: "60px",
    resize: "vertical",
  },
  outcomeBtn: {
    background: "transparent",
    border: "1px solid var(--text-secondary, #666)",
    color: "var(--text-color, #e8e6e3)",
    padding: "8px 16px",
    borderRadius: "3px",
    cursor: "pointer",
    fontFamily: "inherit",
    fontSize: "11px",
    alignSelf: "flex-start",
  },
  historyItem: {
    padding: "12px",
    border: "1px solid var(--border-color, #2a2a2a)",
    borderRadius: "3px",
    marginBottom: "6px",
    cursor: "pointer",
    position: "relative",
    transition: "border-color 0.15s",
  },
  historyDate: {
    fontSize: "11px",
    color: "var(--text-secondary, #888)",
    marginBottom: "6px",
  },
  historyCards: {
    display: "flex",
    flexWrap: "wrap",
    gap: "4px",
  },
  historyCard: {
    fontSize: "10px",
    padding: "2px 6px",
    borderRadius: "2px",
    background: "rgba(120, 180, 120, 0.08)",
    border: "1px solid rgba(120, 180, 120, 0.15)",
  },
  historyCardR: {
    background: "rgba(196, 120, 90, 0.08)",
    border: "1px solid rgba(196, 120, 90, 0.15)",
    color: "#c4785a",
  },
  historyNote: {
    fontSize: "11px",
    color: "var(--text-secondary, #777)",
    marginTop: "6px",
    fontStyle: "italic",
  },
  historyOutcome: {
    fontSize: "10px",
    color: "rgba(120, 180, 120, 0.7)",
    marginTop: "4px",
  },
  deleteBtn: {
    position: "absolute",
    top: "8px",
    right: "8px",
    background: "transparent",
    border: "none",
    color: "var(--text-secondary, #555)",
    fontSize: "16px",
    cursor: "pointer",
    padding: "2px 6px",
    fontFamily: "inherit",
  },
  empty: {
    padding: "30px",
    textAlign: "center",
    color: "var(--text-secondary, #555)",
    fontSize: "12px",
  },
  patternSection: {
    marginBottom: "24px",
  },
  patternTitle: {
    fontSize: "11px",
    fontWeight: "600",
    marginBottom: "10px",
    color: "var(--text-color, #ccc)",
  },
  patternItem: {
    padding: "10px 12px",
    border: "1px solid var(--border-color, #2a2a2a)",
    borderRadius: "3px",
    marginBottom: "6px",
  },
  patternConfig: {
    display: "flex",
    gap: "10px",
    fontSize: "11px",
    color: "var(--text-secondary, #888)",
    marginBottom: "4px",
  },
  patternTag: {
    padding: "1px 6px",
    borderRadius: "2px",
    background: "rgba(120, 180, 120, 0.15)",
    color: "rgba(120, 180, 120, 0.8)",
    fontSize: "9px",
    fontWeight: "600",
  },
  patternOutcome: {
    fontSize: "12px",
    lineHeight: "1.5",
  },
  patternDate: {
    fontSize: "10px",
    color: "var(--text-secondary, #666)",
    marginTop: "4px",
  },
  freqItem: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    marginBottom: "6px",
    fontSize: "11px",
  },
  freqLabel: {
    minWidth: "100px",
    color: "var(--text-secondary, #888)",
  },
  freqBar: {
    flex: 1,
    height: "6px",
    background: "rgba(255,255,255,0.05)",
    borderRadius: "3px",
    overflow: "hidden",
  },
  freqFill: {
    height: "100%",
    background: "var(--text-color, #e8e6e3)",
    borderRadius: "3px",
    transition: "width 0.3s",
    display: "block",
  },
  freqCount: {
    minWidth: "30px",
    textAlign: "right",
    color: "var(--text-secondary, #666)",
    fontSize: "10px",
  },
  offsetItem: {
    display: "flex",
    gap: "12px",
    fontSize: "11px",
    marginBottom: "4px",
    alignItems: "center",
  },
  offsetNote: {
    color: "var(--text-secondary, #777)",
    fontSize: "10px",
  },
  offsetAvg: {
    marginTop: "10px",
    padding: "8px 12px",
    border: "1px solid rgba(120, 180, 120, 0.3)",
    borderRadius: "3px",
    fontSize: "12px",
    fontWeight: "600",
  },
};
