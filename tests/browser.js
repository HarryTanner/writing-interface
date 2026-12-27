// The browser's own storage, which is the same interface as a real folder, and a very long page: node tests/browser.js
const { chromium } = require('playwright'), assert = require('assert'), http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : path.normalize(q.url.split('?')[0])); if (!f.startsWith(root) || !fs.existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); fs.createReadStream(f).pipe(r); });
server.listen(0, async () => {
  const browser = await chromium.launch(), page = await browser.newPage(), errors = []; page.setDefaultTimeout(8000); page.on('pageerror', (e) => errors.push(e.message));
  try {
    const url = 'http://localhost:' + server.address().port + '/', start = async () => { await page.goto(url); await page.click('#w-browser'); await page.waitForFunction(() => W.app.ready); }, saved = () => page.evaluate(async () => { await W.app.keep(); await W.store.chain; });
    await start(); await page.fill('dialog input', 'Long'); await page.keyboard.press('Enter'); await page.waitForFunction(() => W.app.page); await page.keyboard.type('One.'); await saved(); await page.keyboard.type(' Two.'); await saved();
    assert.strictEqual(await page.evaluate(() => W.store.failed), false);
    assert.strictEqual((await page.evaluate(() => W.store.text('history/long.jsonl'))).trim().split('\n').length, await page.evaluate(() => W.history.of('long').list.length));
    // Everything the AI needs can be written, also the names that begin with a dot.
    assert.deepStrictEqual(await page.evaluate(async () => { const bad = []; for (const n in W.aikit) { try { await W.store.write('ai/' + n, W.aikit[n]); if ((await W.store.text('ai/' + n)) !== W.aikit[n]) bad.push(n); } catch (e) { bad.push(n + ': ' + e.message); } } return bad; }), []);
    page.on('dialog', (d) => d.accept()); await start(); assert.match(await page.evaluate(() => W.editor.doc().textContent), /One\. Two\./); assert.strictEqual(await page.evaluate(() => W.history.of('long').broken), 0);
    // 30,000 words, and a letter still appears at once.
    await page.evaluate(() => { const p = W.app.page; p.body = Array.from({ length: 300 }, (_, i) => (i % 20 ? '' : '## Part ' + i + '\n\n') + 'word and another '.repeat(33) + 'end.').join('\n\n'); W.editor.load(p); W.editor.view.focus(); const tr = W.editor.view.state.tr; W.editor.view.dispatch(tr.setSelection(PM.TextSelection.atEnd(tr.doc))); W.editor.onChange(); });
    const ms = await page.evaluate(async () => { const v = W.editor.view, out = []; for (let i = 0; i < 60; i++) { const t = performance.now(); v.dispatch(v.state.tr.insertText('x')); out.push(performance.now() - t); await new Promise((r) => setTimeout(r, 25)); } return out.sort((a, b) => a - b); });
    console.log('a letter on a 30,000-word page: ' + ms[30].toFixed(1) + ' ms, at worst ' + ms[59].toFixed(1) + ' ms'); assert.ok(ms[30] < 16, 'typing is slow');
    assert.deepStrictEqual(errors, []); console.log('browser test passed');
  } catch (e) { console.error(e); process.exitCode = 1; }
  await browser.close(); server.close();
});
