// Search and scoring shared by the page, the tests and the measuring script.
export const words = t => (t.toLowerCase().match(/[a-z0-9]+/g) || []);

// Cut a section into pieces of about `size` words that overlap by `lap`. size 0 keeps it whole.
export function pieces(sections, size = 0, lap = 30) {
  const out = [];
  for (const s of sections) {
    const w = s.text.split(' ');
    if (!size || w.length <= size) { out.push({ n: s.n, text: s.text }); continue; }
    for (let i = 0; i < w.length; i += size - lap) {
      out.push({ n: s.n, text: w.slice(i, i + size).join(' ') });
      if (i + size >= w.length) break;
    }
  }
  return out;
}

// BM25 keyword search with the usual constants.
export function keywordIndex(ps, k1 = 1.2, b = 0.75) {
  const docs = ps.map(p => words(p.text)), avg = docs.reduce((a, d) => a + d.length, 0) / docs.length, df = new Map();
  const tf = docs.map(d => { const m = new Map(); d.forEach(w => m.set(w, (m.get(w) || 0) + 1)); m.forEach((_, w) => df.set(w, (df.get(w) || 0) + 1)); return m; });
  return q => docs.map((d, i) => [...new Set(words(q))].reduce((s, w) => {
    const f = tf[i].get(w); if (!f) return s;
    const n = df.get(w), idf = Math.log(1 + (docs.length - n + 0.5) / (n + 0.5));
    return s + idf * f * (k1 + 1) / (f + k1 * (1 - b + b * d.length / avg));
  }, 0));
}

export const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };

// Section numbers, best first. A section scores as its best piece. Pieces scoring `floor` or less are not found.
export function rankSections(ps, scores, floor = -Infinity) {
  const best = new Map();
  ps.forEach((p, i) => { if (scores[i] > floor && scores[i] > (best.get(p.n) ?? -Infinity)) best.set(p.n, scores[i]); });
  return [...best].sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(x => x[0]);
}

// Merge two rankings by position (reciprocal rank fusion).
export function merge(a, b, k = 60) {
  const s = new Map();
  for (const r of [a, b]) r.forEach((n, i) => s.set(n, (s.get(n) || 0) + 1 / (k + i + 1)));
  return [...s].sort((x, y) => y[1] - x[1] || x[0] - y[0]).map(x => x[0]);
}

// Position of the first right section, counted from 1. 0 means it was not found.
export const placeOf = (ranking, answers) => ranking.findIndex(n => answers.includes(n)) + 1;
export const hits = (places, k) => places.filter(p => p > 0 && p <= k).length;
