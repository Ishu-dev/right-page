// node tests/browser.mjs PATH_TO_playwright-core [URL]     Downloads about 140 MB of models.
import assert from 'node:assert/strict'; import { pathToFileURL } from 'node:url';
const pw = (await import(pathToFileURL(process.argv[2]))).default, url = process.argv[3] || 'http://localhost:8471/';
const b = await pw.chromium.launch({ channel: 'chrome' }), errs = []; let bytes = 0;
const page = async (w, h) => { const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', e => errs.push(e.message)); p.on('response', r => { if (/\.onnx/.test(r.url()) && r.ok()) bytes = Math.max(bytes, +r.headers()['content-length'] || 0); }); await p.goto(url); await p.waitForSelector('.row'); return p; };
const p = await page(1360, 860), ok = m => console.log('ok', m);
assert.equal(await p.locator('.cells .cell').count(), 120); assert.match(await p.locator('#head').textContent(), /22 of 40 .* 10 in Hinglish and 21/); ok('chart and headline');
assert.equal(await p.locator('.sheet[open] mark').textContent(), 'targeted advertising directed at children'); ok('proof is marked');
await p.click('[data-k=hi]'); assert.match(await p.locator('#verdict').textContent(), /Missed/); ok('same question in Hinglish is missed');
await p.click('[data-k="keyword/pieces"]'); await p.click('[data-k=dev]'); assert.equal(await p.locator('.sheet').count(), 0); assert.match(await p.locator('#verdict').textContent(), /no word matched/); ok('keywords find nothing in Devanagari');
await p.locator('.cells .cell').nth(5).click(); assert.match(await p.locator('#q').textContent(), /pre-ticked/); await p.click('#next'); assert.match(await p.locator('#q').textContent(), /contacts list/); ok('cells and next change the question');
for (const [k, q, want] of [['english/pieces', 'Can children be shown targeted advertising?', 'Section 9'], ['multi/pieces', 'क्या बच्चों को ऐड्स दिखाना मना है?', 'Section 9']]) {
  await p.click(`[data-k="${k}"]`); await p.fill('#mine', q); bytes = 0; await p.click('#own button'); await p.waitForFunction(() => /Done|could not/.test(load.textContent), null, { timeout: 150000 });
  assert.match(await p.locator('#sheets').textContent(), new RegExp(want)); ok(`own question, ${k}, model file ${(bytes / 1e6).toFixed(0)} MB`); }
await p.click('#next'); assert.equal(await p.locator('[aria-pressed=true]').count(), 2);
const m = await page(390, 844); assert.ok(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); ok('no sideways scroll on a phone');
const o = await page(800, 600); await o.route('**cdn.jsdelivr**', r => r.abort()); await o.fill('#mine', 'hello there'); await o.click('#own button'); await o.waitForFunction(() => /could not/.test(load.textContent)); ok('says so when the model cannot load');
assert.deepEqual(errs, []); ok('no page errors'); await b.close();
