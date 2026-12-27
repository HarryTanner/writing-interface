// The app opened as a file, on a real folder, with a stand-in for the AI: node tests/app.js [screenshot-dir]
// Folder access is bridged to a temporary folder, because a test cannot press the browser's permission prompt.
const { chromium } = require('playwright'), assert = require('assert'), fs = require('fs'), path = require('path'), os = require('os'), { execFile } = require('child_process');
const root = path.join(__dirname, '..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'writing-')), shots = process.argv[2], at = (...p) => path.join(dir, ...p), text = (...p) => fs.readFileSync(at(...p), 'utf8');
const ops = {
  list: (p) => fs.readdirSync(at(...p), { withFileTypes: true }).map((d) => [d.name, d.isDirectory() ? 'directory' : 'file']), exists: (p, k) => fs.existsSync(at(...p)) && fs.statSync(at(...p)).isDirectory() === (k === 'directory'),
  mkdir: (p) => { fs.mkdirSync(at(...p), { recursive: true }); }, touch: (p) => { fs.closeSync(fs.openSync(at(...p), 'a')); }, read: (p) => [text(...p), fs.statSync(at(...p)).mtimeMs], write: (p, t) => { fs.writeFileSync(at(...p), t); }, rm: (p) => { fs.rmSync(at(...p)); },
};
const bridge = () => {
  const missing = () => new DOMException('missing', 'NotFoundError');
  const file = (p) => ({ kind: 'file', name: p[p.length - 1], getFile: async () => { const [t, lastModified] = await disk('read', p); return new File([t], p[p.length - 1], { lastModified }); },
    createWritable: async (o) => { let t = o && o.keepExistingData ? (await disk('read', p))[0] : '', bytes = new TextEncoder().encode(t).length; return { seek: async (n) => { if (n !== bytes) throw new Error('only the end is supported here'); }, write: async (x) => { t += x; }, close: () => disk('write', p, t) }; } });
  const folder = (p, name) => ({ kind: 'directory', name,
    getDirectoryHandle: async (n, o) => { const q = [...p, n]; if (!(await disk('exists', q, 'directory'))) { if (!o || !o.create) throw missing(); await disk('mkdir', q); } return folder(q, n); },
    getFileHandle: async (n, o) => { const q = [...p, n]; if (!(await disk('exists', q, 'file'))) { if (!o || !o.create) throw missing(); await disk('touch', q); } return file(q); },
    removeEntry: async (n) => { if (!(await disk('exists', [...p, n], 'file'))) throw missing(); await disk('rm', [...p, n]); },
    entries: async function* () { for (const [n, k] of await disk('list', p)) yield [n, k === 'file' ? file([...p, n]) : folder([...p, n], n)]; } });
  delete window.FileSystemObserver; window.showDirectoryPicker = async () => folder([], 'my-book');
};
const until = async (f, what) => { for (let i = 0; i < 60; i++) { try { const x = f(); if (x) return x; } catch (e) { /* not yet */ } await new Promise((r) => setTimeout(r, 100)); } throw new Error('waited in vain for ' + what); };
const listen = (last) => new Promise((res, rej) => execFile('sh', [at('ai/wait.sh'), String(last)], (e, out) => (e ? rej(e) : res(out))));

(async () => {
  const browser = await chromium.launch(), errors = [], ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: shots ? 2 : 1 });
  await ctx.route(/^https?:/, (r) => { errors.push('went to the network: ' + r.request().url()); r.abort(); });
  let page; const open = async () => {
    if (page) await page.close({ runBeforeUnload: false }); page = await ctx.newPage(); page.setDefaultTimeout(7000); page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/AudioContext/.test(m.text()) && errors.push(m.text()));
    await page.exposeFunction('disk', (op, ...a) => ops[op](...a)); await page.addInitScript(bridge); await page.goto('file://' + path.join(root, 'index.html')); await page.evaluate(() => { W.store.remember = async () => {}; });
    await page.click('#w-folder'); await page.waitForFunction(() => W.app.ready);
  };
  const shot = async (n) => { if (shots) { await page.mouse.move(700, 5); await page.waitForTimeout(600); await page.screenshot({ path: path.join(shots, n + '.png') }); } };
  const ask = async (t) => { await page.fill('dialog input', t); await page.keyboard.press('Enter'); await page.waitForSelector('dialog', { state: 'detached' }); }, saved = () => page.evaluate(async () => { await W.app.keep(); await W.store.chain; });
  const body = (id) => W_read(text('pages', id + '.md')), W_read = (t) => t.split('\n---\n')[1].trim();

  // Writing.
  await open(); await ask('Lists before writing'); await page.waitForFunction(() => W.app.page);
  assert.ok(await page.evaluate(() => document.fonts.check('18px "Courier Prime"') && [...document.fonts].some((f) => f.status === 'loaded')), 'the typewriter face is loaded');
  await page.keyboard.type('A list is always written. It has edges, and a begining.'); await page.keyboard.press('Enter');
  await page.keyboard.type('## Shopping lists'); await page.keyboard.press('Enter'); await page.keyboard.type('They are read '); await page.keyboard.press('Control+i'); await page.keyboard.type('once'); await page.keyboard.press('Control+i'); await page.keyboard.type(' and thrown away');
  await page.keyboard.press('Control+Alt+f'); await page.keyboard.type('See [@goody1977, p. 81].'); await page.keyboard.press('Enter'); await page.keyboard.type('.');
  await saved(); let t = body('lists-before-writing');
  assert.match(t, /^A list is always written\. It has edges, and a begining\. \^\w{5}\n\n## Shopping lists \^\w{5}\n\nThey are read \*once\* and thrown away\^\[See \[@goody1977, p\. 81\]\.\]\. \^\w{5}$/);
  assert.strictEqual(await page.locator('#outline .heads li').innerText(), 'Shopping lists');

  // The line you type on stays where it is.
  const y = () => page.evaluate(() => Math.round(W.editor.view.coordsAtPos(W.editor.view.state.selection.head).top)); const ys = [];
  for (let i = 0; i < 6; i++) { await page.keyboard.press('Enter'); await page.keyboard.type('Another paragraph that goes on for a good while, so that it needs more than the one line it began on.'); await page.waitForTimeout(260); ys.push(await y()); }
  assert.ok(Math.max(...ys) - Math.min(...ys) <= 3, 'the line moved: ' + ys); await shot('page');
  await page.evaluate(() => { while (W.editor.doc().childCount > 3) W.editor.view.dispatch(W.editor.view.state.tr.delete(W.editor.doc().content.size - W.editor.doc().lastChild.nodeSize, W.editor.doc().content.size)); }); await saved();

  // Splitting keeps the id with the text; nothing has two.
  await page.evaluate(() => { const v = W.editor.view; v.focus(); v.dispatch(v.state.tr.setSelection(PM.TextSelection.create(v.state.doc, 1))); }); const id0 = /\^(\w{5})/.exec(t)[1];
  await page.keyboard.press('Enter'); assert.deepStrictEqual(await page.evaluate((id) => { const a = []; W.editor.doc().forEach((b) => a.push(b.attrs.id)); return [a.indexOf(id), new Set(a).size === a.length]; }, id0), [1, true]); await page.keyboard.press('Backspace');

  // The history: a paragraph is put back alone, and the record is unbroken.
  await saved(); await page.keyboard.type('Surely '); await saved(); await page.click('#margin [role=tab]:nth-child(3)'); await page.waitForSelector('.version'); assert.ok((await page.locator('.version').count()) >= 2);
  await shot('versions'); await page.locator('.version', { hasNotText: 'Surely' }).first().getByText('Put this back').click(); await saved(); assert.match(body('lists-before-writing'), /^A list is always/); assert.match(await page.innerText('.seal'), /unbroken/);

  // An AI reads along: one page only, and what it says arrives.
  assert.strictEqual(await page.innerText('#ai'), 'AI: off'); assert.ok(!fs.existsSync(at('ai/page.md')));
  await page.click('#margin [role=tab]:nth-child(1)'); await page.click('#ai'); await until(() => /live: on/.test(text('ai/page.md')), 'the page to be shared');
  let heard = await listen(0), turn = +/turn: (\d+)/.exec(heard)[1]; assert.match(heard, /A list is always written/); const code = /\[(\w{5}) @\d+\] A list/.exec(heard)[1]; await page.waitForFunction(() => /reading/.test(document.querySelector('#ai').innerText));
  const say = (n, head, words) => fs.writeFileSync(at('ai/comments', n + '.md'), '---\npage: "lists-before-writing"\nat: "' + code + '"\n' + head + '\nauthor: "ai:claude"\n---\n\n' + words + '\n'); fs.mkdirSync(at('ai/comments'), { recursive: true });
  say('one', 'about: "a begining"\nkind: grammar\nsuggest: "a beginning"', ''); say('two', 'about: "always written"\nkind: question', 'Always? What of tally sticks and counting songs?'); say('three', 'kind: reading\ntodo: true', 'Goody, The Domestication of the Savage Mind (1977), on lists.');
  await page.waitForFunction(() => document.querySelectorAll('.slip').length === 2); await until(() => !fs.readdirSync(at('ai/comments')).length, 'comments to be filed'); assert.strictEqual(await page.locator('.pencil').count(), 2); await shot('ai');
  await page.click('.slip.grammar .main'); await saved(); assert.match(body('lists-before-writing'), /and a beginning\./);
  heard = await listen(turn); assert.match(heard, /a beginning/); assert.ok(!/Shopping/.test(heard), 'only what changed: ' + heard);
  say('bad', 'kind: nonsense', 'x'); await page.waitForSelector('.toast:has-text("kind must be")'); fs.rmSync(at('ai/comments/bad.md'));
  await page.click('.slip.question >> text=To do'); await page.keyboard.press('Control+Shift+Enter'); await page.keyboard.type('Ask the library'); await page.keyboard.press('Enter'); assert.strictEqual(await page.locator('.tasks li').count(), 3); await shot('todo');
  await page.click('#ai'); await until(() => /live: off/.test(text('ai/page.md')), 'the copy to be wiped'); assert.ok(!/written/.test(text('ai/page.md'))); assert.match(await listen(0), /AI is off/);

  // The map: a line, a question on it, and the question becomes a page.
  await page.evaluate(() => { W.app.create({ title: 'How law began', body: 'Law begins as a list.' }); }); await page.click('#go-map'); await page.waitForTimeout(200);
  const spot = (id, grip) => page.evaluate(([id, grip]) => { const m = W.app.map, n = m.by.get(id), [x, y] = m.screen(grip ? m.grip(n) : n), r = document.querySelector('#map').getBoundingClientRect(); return [r.left + x, r.top + y]; }, [id, grip]);
  await page.evaluate(() => { W.book.places = { 'how-law-began': [0, 260], 'lists-before-writing': [160, -160] }; W.app.map.cam = { x: 0, y: 60, k: 1 }; }); await page.click('#go-map');
  await page.mouse.move(...(await spot('how-law-began'))); await page.waitForTimeout(80); await page.mouse.move(...(await spot('how-law-began', true)), { steps: 4 }); await page.mouse.down(); await page.mouse.move(...(await spot('lists-before-writing')), { steps: 8 }); if (shots) { await page.waitForTimeout(100); await page.screenshot({ path: path.join(shots, 'line.png') }); } await page.mouse.up();
  await saved(); assert.match(text('pages/how-law-began.md'), /needs: \["lists-before-writing"\]/);
  const mid = await page.evaluate(() => { const m = W.app.map, r = m.route(m.edges[0]), p = { x: (r[0].x + r[1].x) / 2, y: (r[0].y + r[1].y) / 2 }, [x, y] = m.screen(p), b = document.querySelector('#map').getBoundingClientRect(); return [b.left + x, b.top + y]; });
  await page.mouse.click(...mid); await page.click('#menu >> text=question in between'); await ask('Who was allowed to read them?'); await saved();
  assert.match(text('pages/how-law-began.md'), /needs: \["who-was-allowed-to-read-them"\]/); assert.match(text('pages/who-was-allowed-to-read-them.md'), /type: question[\s\S]*needs: \["lists-before-writing"\]/); await shot('map');
  await page.click('text=Write this'); await page.waitForFunction(() => W.app.view === 'page' && W.app.page.id === 'who-was-allowed-to-read-them'); await page.keyboard.type('Few people were.'); await saved();
  t = body('who-was-allowed-to-read-them'); assert.match(t, /^Builds on \[Lists before writing\]\(lists-before-writing\.md\)\. Leads to \[How law began\]\(how-law-began\.md\)\. \^\w{5}\n\nFew people were\. \^\w{5}$/);
  assert.deepStrictEqual(await page.evaluate(() => W.book.order), ['lists-before-writing', 'who-was-allowed-to-read-them', 'how-law-began']); await shot('written');

  // Links to a paragraph, typed as [[.
  await page.keyboard.type(' See [['); await page.fill('dialog input', 'thrown away'); await page.waitForSelector('.hits li:has-text("paragraph in")'); await page.keyboard.press('Enter'); await page.waitForFunction(() => /See Lists/.test(W.editor.doc().textContent)); await saved(); assert.match(body('who-was-allowed-to-read-them'), /See \[Lists before writing\]\(lists-before-writing\.md#\^\w{5}\)/);

  // Another program changes a page, and both change one at once.
  fs.appendFileSync(at('pages/who-was-allowed-to-read-them.md'), '\nAdded elsewhere.\n'); await page.waitForFunction(() => /Added elsewhere/.test(W.editor.doc().textContent));
  await page.evaluate(() => { W.app.touch(W.app.page); }); fs.appendFileSync(at('pages/who-was-allowed-to-read-them.md'), '\nAnd again.\n'); await until(() => fs.readdirSync(at('conflicts')).length === 1, 'their version to be set aside');

  // The bin, and back. Then the book is opened afresh.
  await page.click('#go-map'); await page.evaluate(() => { W.app.map.on.click('how-law-began'); }); await page.click('#margin >> text=Bin'); await until(() => fs.readdirSync(at('bin')).length === 1, 'the bin'); assert.ok(!fs.existsSync(at('pages/how-law-began.md'))); await page.click('.toast:has-text("in the bin") >> text=Undo'); await until(() => fs.existsSync(at('pages/how-law-began.md')), 'it to come back');
  await saved(); await page.waitForTimeout(600); await open(); assert.strictEqual(await page.evaluate(() => W.app.pages.size), 3); await page.evaluate(() => W.app.open('lists-before-writing')); assert.strictEqual(await page.evaluate(() => W.history.of('lists-before-writing').broken), 0);
  const log = at('history/lists-before-writing.jsonl'); fs.writeFileSync(log, fs.readFileSync(log, 'utf8').replace('always', 'never')); await open(); await page.evaluate(() => W.app.open('lists-before-writing')); assert.ok((await page.evaluate(() => W.history.of('lists-before-writing').broken)) > 0, 'a changed record shows');

  assert.deepStrictEqual(errors, []); await browser.close(); fs.rmSync(dir, { recursive: true }); console.log('app test passed');
})().catch((e) => { console.error(e, '\n' + dir); process.exit(1); });
