// node tools/measure.mjs PATH_TO_transformers.js [out.json]     Downloads two models (about 150 MB) on first run.
import fs from 'fs'; import { pathToFileURL } from 'url';
import { pieces, keywordIndex, dot, rankSections, merge, placeOf, hits } from '../docs/search.js';
const { pipeline } = await import(pathToFileURL(process.argv[2]));
const at = f => new URL('../docs/' + f, import.meta.url);
const act = JSON.parse(fs.readFileSync(at('act.json'))), qs = JSON.parse(fs.readFileSync(at('questions.json')));
const models = { english: { id: 'Xenova/all-MiniLM-L6-v2', q: '', d: '' }, multi: { id: 'Xenova/multilingual-e5-small', q: 'query: ', d: 'passage: ' } };
const LANGS = ['en', 'hi', 'dev'];
const cuts = { whole: 0, pieces: 120 }, out = { questions: qs.length, results: {} };
const add = (name, lang, places) => { (out.results[name] ??= {})[lang] = places; };
const ranks = {}, vectors = {};
for (const [cut, size] of Object.entries(cuts)) {
  const ps = pieces(act, size), kw = keywordIndex(ps);
  for (const l of LANGS) { ranks[`keyword/${cut}/${l}`] = qs.map(q => rankSections(ps, kw(q[l]), 0)); }
}
for (const [m, c] of Object.entries(models)) {
  const ex = await pipeline('feature-extraction', c.id, { dtype: 'q8' });
  const embed = async t => { const r = []; for (const x of t) r.push(Array.from((await ex(x, { pooling: 'mean', normalize: true })).data)); return r; };
  const Q = { en: await embed(qs.map(q => c.q + q.en)), hi: await embed(qs.map(q => c.q + q.hi)), dev: await embed(qs.map(q => c.q + q.dev)) };
  for (const [cut, size] of Object.entries(cuts)) {
    const ps = pieces(act, size), D = await embed(ps.map(p => c.d + p.text));
    if (size) vectors[m] = Buffer.from(Int8Array.from(D.flat(), x => Math.round(x * 127))).toString('base64');   // for typing your own question on the page
    for (const l of LANGS) ranks[`${m}/${cut}/${l}`] = Q[l].map(v => rankSections(ps, D.map(d => dot(v, d))));
  }
}
for (const cut of Object.keys(cuts)) for (const m of Object.keys(models)) for (const l of LANGS)
  ranks[`${m}+keyword/${cut}/${l}`] = qs.map((_, i) => merge(ranks[`${m}/${cut}/${l}`][i], ranks[`keyword/${cut}/${l}`][i]));
out.top = {};
for (const [k, r] of Object.entries(ranks)) { const i = k.lastIndexOf('/'), name = k.slice(0, i), l = k.slice(i + 1);
  add(name, l, r.map((x, j) => placeOf(x, qs[j].answer))); (out.top[name] ??= {})[l] = r.map(x => x.slice(0, 3)); }
// Exact sign test on the questions where one setup got the top 3 and the other did not.
export function signTest(a, b) {
  let w = 0, l = 0; a.forEach((p, i) => { const x = p > 0 && p <= 3, y = b[i] > 0 && b[i] <= 3; if (x && !y) w++; if (y && !x) l++; });
  const n = w + l; let c = 1, s = 0; for (let i = 0; i <= Math.min(w, l); i++) { s += c; c = c * (n - i) / (i + 1); }
  return { only_first: w, only_second: l, p: Math.min(1, 2 * s / 2 ** n) };
}
const R = out.results, E = 'english/pieces', M = 'multi/pieces';
out.compare = { 'English vs Hinglish, English model': signTest(R[E].en, R[E].hi), 'English vs Hinglish, multilingual model': signTest(R[M].en, R[M].hi),
  'Devanagari vs Hinglish, multilingual model': signTest(R[M].dev, R[M].hi), 'English model vs keywords, English': signTest(R[E].en, R['keyword/pieces'].en),
  'pieces vs whole, English model, English': signTest(R[E].en, R['english/whole'].en) };
console.log(out.compare);
for (const [n, r] of Object.entries(out.results)) console.log(n.padEnd(24), LANGS.map(l => `${l} first ${hits(r[l], 1)} top3 ${hits(r[l], 3)} top5 ${hits(r[l], 5)}`).join('   '));
if (process.argv[3]) fs.writeFileSync(at('vectors.json'), JSON.stringify(vectors));
if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify(out));
