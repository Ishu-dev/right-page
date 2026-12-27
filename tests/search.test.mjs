import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { pieces, keywordIndex, rankSections, merge, placeOf, hits } from '../docs/search.js';
const read = f => JSON.parse(fs.readFileSync(new URL('../docs/' + f, import.meta.url)));
const act = read('act.json'), qs = read('questions.json'), res = read('results.json'), vec = read('vectors.json');

test('the law has 44 numbered sections and the schedule', () => { assert.deepEqual(act.map(s => s.n), Array.from({ length: 45 }, (_, i) => i + 1)); for (const s of act.slice(0, 44)) assert.ok(s.text.startsWith(s.n + '. ')); });
test('every label is backed by its phrase in every section it names', () => { assert.equal(qs.length, 40); for (const q of qs) { for (const n of q.answer) assert.ok(act[n - 1].text.includes(q.proof), q.en); for (const l of ['en', 'hi', 'dev']) assert.ok(q[l].length > 10); } });
test('each question uses the script it claims', () => { for (const q of qs) { assert.ok(!/[\u0900-\u097f]/.test(q.en + q.hi)); assert.ok(!/[a-z]/i.test(q.dev), q.dev); } });
test('pieces lose no words and keep their section', () => { for (const s of act) { const ps = pieces([s], 120, 30); let t = ps[0].text.split(' '); for (const p of ps.slice(1)) t = t.concat(p.text.split(' ').slice(30)); assert.equal(t.join(' '), s.text); assert.ok(ps.every(p => p.n === s.n)); } });
test('keyword search ranks the piece with the rarer word first, and unmatched words find nothing', () => { const ps = [{ n: 1, text: 'data law data' }, { n: 2, text: 'data children' }, { n: 3, text: 'law' }], k = keywordIndex(ps); assert.equal(rankSections(ps, k('data children'), 0)[0], 2); assert.deepEqual(rankSections(ps, k('zebra'), 0), []); });
test('a section counts once, by its best piece', () => assert.deepEqual(rankSections([{ n: 1 }, { n: 2 }, { n: 1 }], [0.1, 0.5, 0.9]), [1, 2]));
test('merging rewards agreement', () => assert.deepEqual(merge([1, 2, 3], [2, 3, 1])[0], 2));
test('places count from one and a miss is zero', () => { assert.equal(placeOf([5, 6, 7], [7, 9]), 3); assert.equal(placeOf([5], [1]), 0); assert.equal(hits([1, 3, 4, 0], 3), 2); });
test('saved keyword results can be reproduced', () => { for (const [c, size] of [['whole', 0], ['pieces', 120]]) { const ps = pieces(act, size), k = keywordIndex(ps); for (const l of ['en', 'hi', 'dev']) assert.deepEqual(qs.map(q => placeOf(rankSections(ps, k(q[l]), 0), q.answer)), res.results['keyword/' + c][l]); } });
test('saved top threes agree with the saved places', () => { for (const [k, r] of Object.entries(res.results)) for (const l of ['en', 'hi', 'dev']) r[l].forEach((p, i) => assert.equal(p > 0 && p <= 3, res.top[k][l][i].some(n => qs[i].answer.includes(n)))); });
test('one stored vector per piece', () => { for (const v of Object.values(vec)) assert.equal(Buffer.from(v, 'base64').length, pieces(act, 120).length * 384); });
