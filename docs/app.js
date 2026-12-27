import { pieces, keywordIndex, dot, rankSections, hits } from './search.js';
const get = f => fetch(f).then(r => { if (!r.ok) throw Error(f + ' ' + r.status); return r.json(); });
const [act, qs, res] = await Promise.all(['act.json', 'questions.json', 'results.json'].map(get));
const $ = id => document.getElementById(id), section = new Map(act.map(s => [s.n, s]));
const LANGS = { en: 'English', hi: 'Hinglish', dev: 'हिंदी' }, PLAIN = { en: 'English', hi: 'Hinglish', dev: 'Hindi in Devanagari' };
const SETUPS = { 'multi/pieces': 'Multilingual AI', 'english/pieces': 'English AI', 'keyword/pieces': 'Keywords' };
const MODELS = { multi: { id: 'Xenova/multilingual-e5-small', q: 'query: ', mb: 118 }, english: { id: 'Xenova/all-MiniLM-L6-v2', q: '', mb: 23 } };
const st = { i: 12, lang: 'en', setup: 'multi/pieces', own: null }, ps = pieces(act, 120);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const name = n => n === 45 ? 'The Schedule' : `Section ${n}`;

function group(id, map, key) {
  $(id).replaceChildren(...Object.entries(map).map(([k, t]) => { const b = el('button', { type: 'button', textContent: t, onclick: () => { st[key] = k; if (key === 'lang') st.own = null; draw(); } }); b.dataset.k = k; return b; }));
}
group('langs', LANGS, 'lang'); group('setups', SETUPS, 'setup');

// A short passage of a section: around the proof phrase when there is one, else from the start.
function passage(n, proof) {
  const t = section.get(n).text, at = proof ? t.indexOf(proof) : -1, p = el('p');
  const cut = x => x.length < t.length ? x.slice(0, x.lastIndexOf(' ')) + ' …' : x;
  if (at < 0) { p.textContent = cut(t.slice(0, 430)); return p; }
  const from = at < 120 ? 0 : t.indexOf(' ', at - 100) + 1;
  p.append(from ? '… ' : '', t.slice(from, at), el('mark', { textContent: proof }), cut(t.slice(at + proof.length, at + 330))); return p;
}
function sheets(top, answers = [], proof) {
  const open = Math.max(0, top.findIndex(n => answers.includes(n)));   // the right one, or the first when it was missed
  $('sheets').replaceChildren(...top.map((n, i) => { const ok = answers.includes(n), d = el('details', { className: 'sheet' + (ok ? ' right' : ''), open: i === open });
    d.name = 'sheet'; d.append(el('summary', {}, el('small', { textContent: `${i + 1}. ${name(n)}${ok ? ', the right one' : ''}` }), el('b', { textContent: section.get(n).title.replace('The Schedule: penalties', 'Penalties') })), passage(n, ok ? proof : null));
    return el('li', {}, d); }));
}
function draw() {
  const q = qs[st.i], places = res.results[st.setup], top = res.top[st.setup][st.lang][st.i], label = SETUPS[st.setup];
  for (const [id, k] of [['langs', st.lang], ['setups', st.setup]]) for (const b of $(id).children) b.setAttribute('aria-pressed', b.dataset.k === k && !(id === 'langs' && st.own));
  if (st.own) { $('q').textContent = st.own.text; $('q').lang = ''; sheets(st.own.top); $('verdict').textContent = `${st.own.by} thinks these fit best. Nobody has marked the right answer for your question.`; }
  else {
    $('q').textContent = q[st.lang]; $('q').lang = { en: 'en', hi: 'hi-Latn', dev: 'hi' }[st.lang]; sheets(top, q.answer, q.proof);
    const p = places[st.lang][st.i], want = q.answer.map(name).join(' or ');
    $('verdict').textContent = p === 1 ? `Found first: ${want}.` : p && p <= 3 ? `Found at number ${p}: ${want}.` : p ? `Missed. The answer is in ${want}, down at number ${p}.` : `Missed. The answer is in ${want}, and no word matched it.`;
  }
  const n = Object.fromEntries(Object.keys(LANGS).map(l => [l, hits(places[l], 3)]));
  $('head').textContent = `${label} finds the right section for ${n.en} of 40 questions in English, ${n.hi} in Hinglish and ${n.dev} in Devanagari.`;
  $('rows').replaceChildren(...Object.keys(LANGS).map(l => el('div', { className: 'row' }, el('span', { textContent: LANGS[l] }),
    el('div', { className: 'cells' }, ...places[l].map((p, i) => { const on = p > 0 && p <= 3; return el('button', { type: 'button', className: 'cell' + (on ? ' on' : '') + (i === st.i && l === st.lang && !st.own ? ' cur' : ''), title: qs[i][l], ariaLabel: `${PLAIN[l]}, question ${i + 1}, ${on ? 'found' : 'missed'}: ${qs[i][l]}`, onclick: () => { Object.assign(st, { i, lang: l, own: null }); draw(); } }); })),
    el('span', { className: 'n' }, String(n[l]), el('small', { textContent: '/40' })))));
}
$('next').onclick = () => { st.own = null; st.i = (st.i + 1) % qs.length; draw(); };

const label = k => { const [m, c] = k.split('/'); return `${{ keyword: 'Keywords', english: 'English AI', multi: 'Multilingual AI', 'english+keyword': 'English AI + keywords', 'multi+keyword': 'Multilingual AI + keywords' }[m]}, ${c === 'whole' ? 'whole sections' : 'small pieces'}`; };
$('table').append(el('caption', { textContent: 'Right section in the top three, out of 40' }), el('tr', {}, ...['Search', 'English', 'Hinglish', 'Devanagari'].map(t => el('th', { textContent: t, scope: 'col' }))),
  ...Object.entries(res.results).map(([k, r]) => el('tr', {}, el('td', { textContent: label(k) }), ...['en', 'hi', 'dev'].map(l => el('td', { textContent: hits(r[l], 3) })))));

const loaded = {}; let vectors;
async function search(text) {
  const m = st.setup.split('/')[0];
  if (m === 'keyword') return rankSections(ps, keywordIndex(ps)(text), 0);
  vectors ??= await get('vectors.json');
  loaded[m] ??= import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2').then(t => t.pipeline('feature-extraction', MODELS[m].id, { dtype: 'q8' }));
  let ex; try { ex = await loaded[m]; } catch (e) { delete loaded[m]; throw e; }
  const v = (await ex(MODELS[m].q + text, { pooling: 'mean', normalize: true })).data, D = Int8Array.from(atob(vectors[m]), c => c.charCodeAt(0));
  return rankSections(ps, ps.map((_, i) => dot(v, D.subarray(i * v.length, (i + 1) * v.length))));
}
$('own').onsubmit = async e => {
  e.preventDefault(); const text = $('mine').value.trim(), m = st.setup.split('/')[0], b = e.target.querySelector('button'); if (!text) return;
  b.disabled = true; $('load').textContent = m === 'keyword' ? 'Searching.' : `Searching. The first time, this downloads about ${MODELS[m].mb} MB.`;
  try { const top = (await search(text)).slice(0, 3);
    if (top.length) { st.own = { text, top, by: SETUPS[st.setup] }; draw(); $('load').textContent = 'Done. The sections are at the top of the page.'; $('q').scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
    else $('load').textContent = 'No word in your question appears in the law. Try one of the AI searches.';
  } catch { $('load').textContent = 'The model could not be downloaded. Check the connection, or switch to Keywords, which needs no download.'; }
  b.disabled = false;
};
draw();
