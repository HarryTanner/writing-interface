// The app opened as a file, on a real folder, with a stand-in for the AI: node tests/app.js [screenshot-dir]
const { chromium } = require('playwright'), assert = require('assert'), fs = require('fs'), path = require('path'), os = require('os'), { execFile } = require('child_process'), disk = require('./disk.js');
const root = path.join(__dirname, '..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'writing-')), shots = process.argv[2], at = (...p) => path.join(dir, ...p), text = (...p) => fs.readFileSync(at(...p), 'utf8');
const until = async (f, what) => { for (let i = 0; i < 60; i++) { try { const x = f(); if (x) return x; } catch (e) { /* not yet */ } await new Promise((r) => setTimeout(r, 100)); } throw new Error('waited in vain for ' + what); };
const listen = (last) => new Promise((res, rej) => execFile('sh', [at('ai/wait.sh'), String(last)], (e, out) => (e ? rej(e) : res(out))));

(async () => {
  const browser = await chromium.launch(), errors = [], ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: shots ? 2 : 1 });
  const VERSION = 'https://raw.githubusercontent.com/HarryTanner/writing-interface/main/js/version.js';
  await ctx.route(/^https?:/, (r) => { if (r.request().url() === VERSION) return r.fulfill({ path: path.join(root, 'js/version.js'), headers: { 'access-control-allow-origin': '*' } }); errors.push('went to the network: ' + r.request().url()); r.abort(); });
  let page, pick = dir; const open = async () => {
    if (page) await page.close({ runBeforeUnload: false }); page = await ctx.newPage(); page.setDefaultTimeout(7000); page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/AudioContext/.test(m.text()) && errors.push(m.text()));
    await disk(page, () => pick); await page.goto('file://' + path.join(root, 'index.html')); await page.evaluate(() => { W.store.remember = async () => {}; W.store.keep = async () => {}; });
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
  assert.deepStrictEqual(await page.evaluate(() => { const v = W.editor.view, doc = v.state.doc, b = [...v.dom.querySelectorAll('p')].find((p) => p.getBoundingClientRect().height > 40) || null; if (!b) return [doc.childCount, 0]; const r = document.createRange(), t = b.firstChild, right = b.getBoundingClientRect().right; let best = 0; for (let i = 0; i < t.length; i++) { if (/\s/.test(t.data[i])) continue; r.setStart(t, i); r.setEnd(t, i + 1); best = Math.max(best, r.getBoundingClientRect().right); } return Math.abs(best - right) < 1.5; }), true, 'the text reaches the right edge');
  await page.evaluate(() => { while (W.editor.doc().childCount > 3) W.editor.view.dispatch(W.editor.view.state.tr.delete(W.editor.doc().content.size - W.editor.doc().lastChild.nodeSize, W.editor.doc().content.size)); }); await saved();

  // The timer counts down, waits, survives a reload of its state, and says when time is up. A distraction is put aside, and the cursor is where it was.
  const face = () => page.innerText('#timer'); await page.click('#timer'); await page.click('#menu >> text=25 minutes'); assert.match(await face(), /^(25:00|24:5\d)$/); await page.waitForTimeout(2200); assert.match(await face(), /^24:5[0-8]$/); await page.click('#timer'); await page.click('#menu >> text=Pause'); const held = await face(); assert.match(held, /paused/); await page.waitForTimeout(1200); assert.strictEqual(await face(), held); await page.evaluate(() => W.timer.open()); assert.strictEqual(await face(), held); await page.click('#timer'); await page.click('#menu >> text=Go on');
  await page.evaluate(() => { const v = W.editor.view; v.focus(); v.dispatch(v.state.tr.setSelection(PM.TextSelection.atEnd(v.state.doc))); }); const later = async (t) => { await page.keyboard.press('Control+Alt+n'); await page.waitForSelector('dialog.later'); await page.keyboard.type(t); await page.keyboard.press('Enter'); await page.waitForSelector('dialog', { state: 'detached' }); };
  await later('Ring the bank'); await later('Look up “tally”'); await page.keyboard.type('!'); await page.keyboard.press('Backspace'); await saved(); assert.strictEqual(body('lists-before-writing'), t); assert.deepStrictEqual(JSON.parse(text('later.json')).map((x) => x.text), ['Ring the bank', 'Look up “tally”']); assert.strictEqual(await page.innerText('#later'), 'Later 2');
  await page.click('#timer'); if (shots) await shot('jot'); await page.keyboard.type('From the timer'); await page.keyboard.press('Enter'); await page.waitForSelector('#menu', { state: 'detached' }); assert.ok(await page.evaluate(() => W.editor.view.hasFocus())); assert.match(await face(), /^24:/); await saved(); assert.strictEqual(JSON.parse(text('later.json'))[2].text, 'From the timer'); await page.click('#timer'); await page.keyboard.press('Escape'); assert.ok(await page.evaluate(() => !document.querySelector('#menu') && W.editor.view.hasFocus()));
  await page.click('#timer'); await page.click('#menu >> text=See the 3 things kept'); await page.click('.later li:has-text("From the timer") >> text=Remove'); await page.keyboard.press('Escape'); await page.waitForSelector('dialog', { state: 'detached' });
  await page.focus('#footnotes textarea'); await later('Third'); assert.ok(await page.evaluate(() => document.activeElement.matches('#footnotes textarea')), 'back in the footnote'); await page.keyboard.press('Enter');
  await page.evaluate(() => { W.timer.run.end = Date.now() + 700; W.timer.run.words -= 7; }); await page.click('.toast:has-text("7 words in 25 minutes. 3 things kept") >> text=See', { timeout: 4000 }); assert.strictEqual(await face(), 'Timer'); await page.click('.later li:has-text("Third") >> text=Remove'); await page.click('.later li:has-text("tally") >> text=To do'); await page.waitForTimeout(100); await page.click('.later li:has-text("bank") input'); await shot('later'); await page.keyboard.press('Escape'); await saved();
  assert.deepStrictEqual(JSON.parse(text('later.json')).map((x) => [x.text, x.done]), [['Ring the bank', true]]); assert.strictEqual(JSON.parse(text('margin/lists-before-writing.json'))[0].text, 'Look up “tally”'); assert.strictEqual(await page.innerText('#later'), 'Later'); await page.evaluate(() => { W.margin.items.length = 0; W.margin.add([]); });

  // Typeface and size: of the book, and of some words. Equations, typed and from the window.
  const type = async (label) => { await page.click('#type'); await page.click('#menu >> text="' + label + '"'); await page.keyboard.press('Escape'); }, choose = (words) => page.evaluate((w) => { const r = W.editor.find(null, w), v = W.editor.view; v.focus(); v.dispatch(v.state.tr.setSelection(PM.TextSelection.create(v.state.doc, r.from, r.to))); }, words);
  await page.evaluate(() => { const v = W.editor.view; v.focus(); v.dispatch(v.state.tr.setSelection(PM.TextSelection.atEnd(v.state.doc))); }); const px = (q) => page.evaluate((q) => getComputedStyle(document.querySelector(q)).fontSize, q);
  await type('14'); assert.strictEqual(await px('#text p'), '21px'); await until(() => JSON.parse(text('book.json')).size === 14, 'the size to be kept'); await type('12'); assert.strictEqual(await px('#text p'), '18px');
  await choose('thrown away'); await type('16'); await page.click('#type'); await shot('type'); await page.keyboard.press('Escape'); await saved(); assert.match(body('lists-before-writing'), /\*once\* and \[thrown away\]\{size=16\}\^\[See/); assert.strictEqual(await px('#text [data-type]'), '24px'); await type('As the rest of the book'); await saved(); assert.strictEqual(body('lists-before-writing'), t);
  await page.evaluate(() => { const v = W.editor.view; v.dispatch(v.state.tr.setSelection(PM.TextSelection.atEnd(v.state.doc))); }); await page.keyboard.press('Enter'); await page.keyboard.type('It cost $5 or US$6. If $x^2$ then ');
  await page.click('[data-do=math]'); await page.fill('.equation textarea', '\\frac{-b \\pm \\sqrt{b^2-4ac}}{2a} \\foo'); assert.match(await page.innerText('.equation .hint'), /Not understood: \\foo/); await page.fill('.equation textarea', '\\frac{-b \\pm \\sqrt{b^2-4ac}}{2a} = \\sum_{i=1}^{n} \\int_0^1 x_i\\,dx'); await page.click('.equation label input'); await shot('equation'); await page.keyboard.press('Escape'); assert.strictEqual(await page.locator('#text math').count(), 1);
  await page.click('[data-do=math]'); await page.fill('.equation textarea', '\\frac{a}{b}'); await page.click('.equation label input'); await page.click('.equation .main'); await page.waitForSelector('dialog', { state: 'detached' }); await page.waitForTimeout(50); await saved(); assert.match(body('lists-before-writing'), /\n\nIt cost \\\$5 or US\\\$6\. If \$x\^2\$ then \$\$\\frac\{a\}\{b\}\$\$ \^\w{5}$/);
  assert.ok(await page.evaluate(() => { const f = document.querySelector('#text .block mfrac').getBoundingClientRect(), m = document.querySelector('#text .block msup, #text .math:not(.block) msup').getBoundingClientRect(); return f.height > 20 && m.height > 10; }), 'equations are laid out');
  await page.click('#text .math.block'); await page.fill('.equation textarea', '\\frac{a}{c}'); await page.click('.equation .main'); await page.waitForSelector('dialog', { state: 'detached' }); await page.waitForTimeout(50); await saved(); assert.match(body('lists-before-writing'), /\{c\}\$\$/); await shot('math');
  await page.evaluate(() => { const v = W.editor.view, d = v.state.doc; v.dispatch(v.state.tr.delete(d.content.size - d.lastChild.nodeSize, d.content.size)); }); await saved(); assert.strictEqual(body('lists-before-writing'), t);

  // Splitting keeps the id with the text; nothing has two.
  await page.evaluate(() => { const v = W.editor.view; v.focus(); v.dispatch(v.state.tr.setSelection(PM.TextSelection.create(v.state.doc, 1))); }); const id0 = /\^(\w{5})/.exec(t)[1];
  await page.keyboard.press('Enter'); assert.deepStrictEqual(await page.evaluate((id) => { const a = []; W.editor.doc().forEach((b) => a.push(b.attrs.id)); return [a.indexOf(id), new Set(a).size === a.length]; }, id0), [1, true]); await page.keyboard.press('Backspace');

  // The history: a paragraph is put back alone, and the record is unbroken.
  await saved(); await page.keyboard.type('Surely '); await saved(); await page.click('#margin [role=tab]:nth-child(3)'); await page.click('.units >> text=Paragraph'); await page.waitForSelector('.version'); assert.ok((await page.locator('.version').count()) >= 2);
  await shot('versions'); await page.locator('.version', { hasNotText: 'Surely' }).first().getByText('Put this back').click(); await saved(); assert.match(body('lists-before-writing'), /^A list is always/); assert.match(await page.innerText('.seal'), /unbroken/);
  // One sentence alone: back to what it was, and one that was taken out, while the sentence beside it keeps its later change.
  await page.click('.units >> text=Sentence'); const swap = async (a, b) => { await page.evaluate(([a, b]) => { const r = W.editor.find(null, a), v = W.editor.view; v.focus(); v.dispatch(b ? v.state.tr.insertText(b, r.from, r.to) : v.state.tr.delete(r.from, r.to)); }, [a, b]); await saved(); }, first = () => body('lists-before-writing').split('\n')[0].replace(/ \^\w+$/, '');
  await swap('It has edges', 'It surely has hard edges'); await swap('always written', 'nearly always written'); await page.evaluate(() => { const r = W.editor.find(null, 'hard edges'), v = W.editor.view; v.dispatch(v.state.tr.setSelection(PM.TextSelection.create(v.state.doc, r.from))); });
  await page.waitForFunction(() => document.querySelectorAll('.version').length === 2 && /hard edges/.test(document.querySelector('.this-one').textContent)); assert.ok(!/always written/.test(await page.innerText('#margin'))); await shot('sentence');
  await page.click('.version >> text=Put this back'); await saved(); assert.strictEqual(first(), 'A list is nearly always written. It has edges, and a begining.');
  await swap(' It has edges, and a begining.', ''); await page.click('.version:has-text("It has edges") >> text=Put this back'); await saved(); assert.strictEqual(first(), 'A list is nearly always written. It has edges, and a begining.'); await swap('nearly always', 'always');
  assert.strictEqual(await page.evaluate(() => getComputedStyle(document.querySelector('#text p')).textAlign), 'justify');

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

  // Zotero and Second Brain: read from where they are, followed, cited, inserted; never written to.
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'writing-outside-')), lib = path.join(out, 'library.json'), brain = path.join(out, 'backup.json'), work = (key, family, title, year) => ({ id: key, 'citation-key': key, type: 'book', title, author: [{ family, given: 'A.' }], issued: { 'date-parts': [[year]] } });
  fs.writeFileSync(lib, JSON.stringify([work('goody1977', 'Goody', 'The Domestication of the Savage Mind', 1977)]));
  const notes = { app: 'second-brain', entities: [{ id: 'n-1', type: 'note', kind: 'quote', body: 'A list relies on discontinuity. [@goody1977, p. 81]' }, { id: 'q-1', type: 'question', title: 'Who counted first?', body: '' }, { id: 'c-1', type: 'connection', title: 'Counting', members: ['n-1', 'q-1'] }], bibliography: [{ name: 'x.json', text: JSON.stringify([work('ong1982', 'Ong', 'Orality and Literacy', 1982)]) }] }; fs.writeFileSync(brain, JSON.stringify(notes)); const before = [lib, brain].map((f) => fs.readFileSync(f, 'utf8')).join();
  assert.strictEqual(await page.locator('#references').isVisible(), false); await page.click('#margin >> role=tab[name="Sources"]'); pick = lib; await page.click('text=Choose the file…'); await page.waitForSelector('.source:has-text("Savage Mind")'); assert.match(await page.innerText('#references'), /Goody, A\. 1977\. The Domestication/); assert.strictEqual(await page.innerText('#footnotes .shown'), 'See Goody 1977, p. 81.');
  await page.click('#margin >> role=tab[name="Notes"]'); pick = brain; await page.click('text=Connect Second Brain…'); await page.waitForSelector('[data-note=n-1]'); assert.match(await page.innerText('[data-note=n-1]'), /\(Goody 1977, p\. 81\)/); await shot('notes');
  await page.click('#text p >> nth=0'); await page.keyboard.press('End'); await page.click('[data-note=n-1] >> text=Insert'); await saved(); assert.match(body('lists-before-writing'), /\n\n> A list relies on discontinuity\. \[@goody1977, p\. 81\] \^\w{5}\n\n/);
  await page.keyboard.type(' And [@'); await page.fill('dialog input', 'ong, 12'); await page.waitForSelector('.hits li:has-text("p. 12")'); await page.keyboard.press('Enter'); await page.waitForSelector('dialog', { state: 'detached' }); await page.keyboard.type('.'); await saved(); assert.match(body('lists-before-writing'), /And \[@ong1982, p\. 12\]\. \^/); assert.strictEqual(await page.locator('.cite').last().innerText(), '(Ong 1982, p. 12)'); await shot('cited');
  await page.click('[data-note=n-1] >> text=Connected'); await page.click('[data-note=q-1] >> text=To map'); await until(() => fs.existsSync(at('pages/who-counted-first.md')), 'the question');
  fs.writeFileSync(lib, JSON.stringify([work('goody1977', 'Goody', 'The Domestication of the Savage Mind', 1978)])); await page.waitForFunction(() => /Goody, A\. 1978/.test(document.querySelector('#references').textContent), null, { timeout: 9000 });
  assert.strictEqual(fs.readFileSync(brain, 'utf8'), before.slice(before.indexOf('{"app"'))); await page.click('#margin >> role=tab[name="Sources"]'); await shot('sources');
  await page.click('#ai'); await until(() => /^source \[ong1982 @\d+\] Ong/m.test(text('ai/page.md')), 'the works cited, for the AI'); assert.ok(!/Who counted/.test(text('ai/page.md')), 'notes are not shared'); await page.click('#ai'); await until(() => /live: off/.test(text('ai/page.md')), 'the copy to be wiped');
  await page.evaluate(() => W.app.remove(W.app.pages.get('who-counted-first'))); await until(() => fs.existsSync(at('bin')) && fs.readdirSync(at('bin')).length === 1, 'the question in the bin'); fs.readdirSync(at('bin')).forEach((f) => fs.rmSync(at('bin', f))); await page.evaluate(() => W.app.open('lists-before-writing'));

  pick = dir;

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
  await page.click('#go-map'); await page.evaluate(() => { W.app.map.on.click('how-law-began'); }); await page.click('#margin >> text=Bin'); await until(() => fs.readdirSync(at('bin')).length === 1, 'the bin'); await until(() => !fs.existsSync(at('pages/how-law-began.md')), 'the page to go'); await page.click('.toast:has-text("in the bin") >> text=Undo'); await until(() => fs.existsSync(at('pages/how-law-began.md')), 'it to come back');
  await saved(); await page.waitForTimeout(600); await open(); assert.strictEqual(await page.evaluate(() => W.app.pages.size), 3); await page.evaluate(() => W.app.open('lists-before-writing')); assert.strictEqual(await page.evaluate(() => W.history.of('lists-before-writing').broken), 0);
  const log = at('history/lists-before-writing.jsonl'); fs.writeFileSync(log, fs.readFileSync(log, 'utf8').replace('always', 'never')); await open(); await page.evaluate(() => W.app.open('lists-before-writing')); assert.ok((await page.evaluate(() => W.history.of('lists-before-writing').broken)) > 0, 'a changed record shows');

  // On a Mac.
  await ctx.addInitScript(() => Object.defineProperty(navigator, 'platform', { get: () => 'MacIntel' })); await open(); await page.waitForFunction(() => W.app.page); assert.match(await page.getAttribute('#later', 'title'), /⌘J/); for (const k of ['Meta+j', 'Meta+Alt+n', 'Control+Alt+n']) { await page.keyboard.press(k); await page.waitForSelector('dialog.later'); await page.keyboard.press('Escape'); await page.waitForSelector('dialog', { state: 'detached' }); }
  assert.deepStrictEqual(errors, []); await browser.close(); fs.rmSync(dir, { recursive: true }); fs.rmSync(out, { recursive: true }); console.log('app test passed');
})().catch((e) => { console.error(e, '\n' + dir); process.exit(1); });
