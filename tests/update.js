// The update notice, against a stand-in for GitHub, on a throwaway copy of the app: node tests/update.js [screenshot-dir]
const { chromium } = require('playwright'), assert = require('assert'), fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process'), disk = require('./disk.js');
const root = path.join(__dirname, '..'), git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }), shots = process.argv[2], sha = (b) => require('crypto').createHash('sha1').update('blob ' + b.length + '\0').update(b).digest('hex'), number = (t) => +/^\s*number: (\d+),/m.exec(t)[1];
// Was the number raised? Compared with what is published.
try {
  const changed = git('diff', '--name-only', 'origin/main', '--', 'index.html', 'js', 'css', 'vendor').trim(); let was = 0; try { was = number(git('show', 'origin/main:js/version.js')); } catch (e) { /* published before there was a number */ }
  if (changed) assert.ok(number(fs.readFileSync(path.join(root, 'js/version.js'), 'utf8')) > was, 'raise `number` in js/version.js: these differ from what is published:\n' + changed);
} catch (e) { if (e.code === 'ERR_ASSERTION') throw e; console.log('(not compared with what is published: no git here)'); }

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'writing-update-')), app = path.join(tmp, 'app'), mine = path.join(tmp, 'my-book'), shipped = new Map(), now = number(fs.readFileSync(path.join(root, 'js/version.js'), 'utf8')); fs.mkdirSync(mine);
  const walk = (d) => { for (const f of fs.readdirSync(path.join(root, d), { withFileTypes: true })) { const p = d ? d + '/' + f.name : f.name; if (f.isDirectory()) walk(p); else shipped.set(p, fs.readFileSync(path.join(root, p))); } }; for (const d of ['js', 'css', 'vendor']) walk(d); shipped.set('index.html', fs.readFileSync(path.join(root, 'index.html')));
  for (const [p, b] of shipped) { fs.mkdirSync(path.dirname(path.join(app, p)), { recursive: true }); fs.writeFileSync(path.join(app, p), b); } fs.writeFileSync(path.join(app, 'own.txt'), 'mine');
  const hub = new Map(shipped); hub.set('js/version.js', Buffer.from(shipped.get('js/version.js').toString().replace(/number: \d+/, 'number: ' + (now + 1)).replace(/news: '.*'/, "news: 'A test\\'s news.'"))); hub.set('js/new.js', Buffer.from('window.isNew = true;\n')); hub.set('index.html', Buffer.from(shipped.get('index.html').toString().replace('</body>', '<script src="js/new.js"></script></body>'))); hub.set('pages/evil.md', Buffer.from('not yours'));
  const COMMIT = 'c'.repeat(40), sent = []; let spoil = '';
  const browser = await chromium.launch(), ctx = await browser.newContext({ deviceScaleFactor: shots ? 2 : 1 }), page = await ctx.newPage(), errors = []; page.setDefaultTimeout(8000); page.on('pageerror', (e) => errors.push(e.message));
  await ctx.route(/^https?:/, (r) => {
    const u = new URL(r.request().url()), headers = { 'access-control-allow-origin': '*' }, ok = (body) => r.fulfill({ body, headers }); sent.push(r.request().method() + ' ' + u.host + (r.request().postData() || ''));
    if (u.pathname.endsWith('/commits/main')) return ok(COMMIT); if (u.pathname.includes('/git/trees/')) return ok(JSON.stringify({ tree: [...hub].map(([p, b]) => ({ path: p, type: 'blob', mode: '100644', sha: sha(b) })) }));
    const m = /^\/HarryTanner\/writing-interface\/(main|c{40})\/(.+)$/.exec(u.pathname), b = m && hub.get(decodeURIComponent(m[2])); return b ? ok(m[2] === spoil ? Buffer.from('half') : b) : r.fulfill({ status: 404, headers });
  });
  let pick = mine; await disk(page, () => pick); await page.addInitScript(() => { const go = () => { if (window.W && W.store && W.store.keep) { W.store.remember = async () => {}; W.store.keep = async () => {}; } }; document.addEventListener('DOMContentLoaded', go); });
  const at = (p) => fs.readFileSync(path.join(app, p)), url = 'file://' + app + '/index.html';

  // On opening it says so; "Not now" leaves a button, also while writing.
  await page.goto(url); await page.waitForSelector('dialog.update'); assert.match(await page.innerText('dialog'), new RegExp('Version ' + (now + 1) + '\\. A test’?\'?s news')); if (shots) await page.screenshot({ path: path.join(shots, 'update.png') }); await page.click('text=Not now');
  await page.click('#w-folder'); await page.waitForFunction(() => W.app.ready); await page.fill('dialog input', 'One'); await page.keyboard.press('Enter'); await page.waitForFunction(() => W.app.page); await page.keyboard.type('Words before the update.'); await page.click('#bar .update-now');
  const press = () => page.click('dialog.update .main'), says = (t) => page.waitForFunction((t) => (document.querySelector('dialog.update [role=status]') || {}).textContent.includes(t), t);
  // The wrong folder, a file that arrives damaged, a file that cannot be written: nothing changes.
  await press(); await says('choose the folder that holds index.html'); pick = app; spoil = 'js/editor.js'; await press(); await says('js/editor.js did not arrive whole'); spoil = '';
  for (const [p, b] of shipped) assert.ok(at(p).equals(b), p);
  await page.evaluate(() => { const real = window.disk; window.disk = (op, p, ...a) => (op === 'write' && p.endsWith('js/version.js') && !window.tripped ? ((window.tripped = true), Promise.reject(new Error('no room'))) : real(op, p, ...a)); }); await press(); await says('the old version was put back');
  for (const [p, b] of shipped) assert.ok(at(p).equals(b), p + ' put back'); assert.ok(!fs.existsSync(path.join(app, 'js/new.js')));
  // And then it works: the app is new, the book and everything else is as it was.
  await Promise.all([page.waitForNavigation(), press()]); await page.waitForSelector('.toast:has-text("You are up to date (version ' + (now + 1) + ')")'); assert.strictEqual(await page.evaluate(() => window.isNew), true); assert.strictEqual(await page.locator('dialog').count(), 0);
  for (const [p, b] of hub) if (p !== 'pages/evil.md') assert.ok(at(p).equals(b), p); assert.ok(!fs.existsSync(path.join(app, 'pages'))); assert.strictEqual(at('own.txt').toString(), 'mine'); assert.match(fs.readFileSync(path.join(mine, 'pages/one.md'), 'utf8'), /Words before the update\./);
  assert.ok(sent.every((s) => /^GET (raw\.githubusercontent|api\.github)\.com$/.test(s)), 'only reading from GitHub'); assert.deepStrictEqual(errors, []);
  await browser.close(); fs.rmSync(tmp, { recursive: true }); console.log('update test passed');
})().catch((e) => { console.error(e); process.exit(1); });
