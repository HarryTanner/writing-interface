/* Writing Interface — is there a newer version? After Second Brain. Only the small file js/version.js is fetched from GitHub, and
   nothing of yours is sent. The new files are fetched and checked in memory first; only then is anything written, only the app's own
   files, and if one that matters cannot be written the old ones are put back. */
(function (W) {
  const U = (W.update = { seen: null }), { h, $ } = W, REPO = 'HarryTanner/writing-interface', RAW = 'https://raw.githubusercontent.com/' + REPO + '/', API = 'https://api.github.com/repos/' + REPO, APP = '<title>Writing Interface</title>', KEY = 'writing-interface-updated';
  const YOURS = /^(pages|margin|thoughts|history|bin|conflicts|ai|bibliography|sources|book\.json|later\.json|\.git)(\/|$)/i, NEEDED = /^(index\.html$|js\/|css\/|vendor\/)/;
  U.ZIP = 'https://github.com/' + REPO + '/archive/refs/heads/main.zip';
  U.parse = (text) => { const n = /^\s*number: (\d+),/m.exec(text), s = /^\s*news: '((?:[^'\\]|\\.)*)'/m.exec(text); return n ? { number: +n[1], news: s ? s[1].replace(/\\(.)/g, '$1') : '' } : null; };

  const get = async (url, accept, signal) => { const r = await fetch(url, { signal, cache: 'no-store', credentials: 'omit', headers: accept ? { Accept: accept } : {} }); if (!r.ok) throw new Error('GitHub answered ' + r.status); return r; };
  const gitSha = async (bytes) => { const head = new TextEncoder().encode('blob ' + bytes.length + '\0'), all = new Uint8Array(head.length + bytes.length); all.set(head); all.set(bytes, head.length); return [...new Uint8Array(await crypto.subtle.digest('SHA-1', all))].map((x) => x.toString(16).padStart(2, '0')).join(''); };
  /* Every file of the newest version: Map of path -> bytes, each checked against the fingerprint GitHub gives for it. */
  U.download = async (progress) => {
    const commit = (await (await get(API + '/commits/main', 'application/vnd.github.sha')).text()).trim(); if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error('GitHub gave an answer that makes no sense');
    const tree = await (await get(API + '/git/trees/' + commit + '?recursive=1')).json(); if (tree.truncated) throw new Error('the list of files is incomplete');
    const list = tree.tree.filter((f) => f.type === 'blob' && /^100/.test(f.mode)), files = new Map(), stop = new AbortController(); let n = 0;
    await Promise.all(list.map(async (f) => {
      const bytes = new Uint8Array(await (await get(RAW + commit + '/' + f.path.split('/').map(encodeURIComponent).join('/'), null, stop.signal)).arrayBuffer());
      if ((await gitSha(bytes)) !== f.sha) throw new Error(f.path + ' did not arrive whole'); files.set(f.path, bytes); progress(++n, list.length);
    })).catch((e) => { stop.abort(); throw e; });
    return files;
  };

  const text = (b) => new TextDecoder().decode(b);
  /* Are these files a whole version of this app? Gives its number and news. */
  U.inspect = (files) => {
    const page = files.has('index.html') ? text(files.get('index.html')) : '', v = files.has('js/version.js') && U.parse(text(files.get('js/version.js')));
    if (!v || !page.includes(APP)) throw new Error('that is not Writing Interface');
    for (const m of page.matchAll(/(?:src|href)="((?:js|css|vendor)\/[^"]+)"/g)) if (!files.has(m[1])) throw new Error('the new version is not complete: ' + m[1] + ' is missing');
    return v;
  };
  const inDir = async (dir, path, create) => { const p = path.split('/'); for (const n of p.slice(0, -1)) dir = await dir.getDirectoryHandle(n, { create }); return [dir, p[p.length - 1]]; };
  const read = async (dir, path) => { try { const [d, n] = await inDir(dir, path); return new Uint8Array(await (await (await d.getFileHandle(n)).getFile()).arrayBuffer()); } catch (e) { if (e.name === 'NotFoundError') return null; throw e; } };
  const write = async (dir, path, bytes) => { const [d, n] = await inDir(dir, path, true), w = await (await d.getFileHandle(n, { create: true })).createWritable(); await w.write(bytes); await w.close(); };
  const drop = async (dir, path) => { const [d, n] = await inDir(dir, path); await d.removeEntry(n); };
  const same = (a, b) => !!a && !!b && a.length === b.length && a.every((x, i) => x === b[i]);
  /* Why the app cannot be updated in this folder, or null. */
  U.unfit = async (dir) => {
    const page = await read(dir, 'index.html'), v = await read(dir, 'js/version.js');
    if (!page || !v || !text(page).includes(APP)) return 'The app is not in “' + dir.name + '”: choose the folder that holds index.html.';
    if ((U.parse(text(v)) || {}).number !== W.version.number) return 'The copy of the app in “' + dir.name + '” is not the one that is open: choose the folder this page is in.';
    try { await dir.getDirectoryHandle('.git'); return 'That folder is managed by git. Use: git pull'; } catch (e) { return null; }
  };
  /* Write them. Returns the names of lesser files that the browser would not write. */
  U.apply = async (dir, files, progress) => {
    if (U.inspect(files).number <= W.version.number) throw new Error('That version is not newer than the one you have.');
    const names = [...files.keys()].filter((n) => !YOURS.test(n) && !n.split('/').some((x) => !x || x === '.' || x === '..' || /[\\:]/.test(x))), rank = (n) => (n === 'js/version.js' ? 2 : n === 'index.html' ? 1 : 0);
    names.sort((a, b) => rank(a) - rank(b));                                // the number last: until then the update is offered again
    const old = new Map(), done = [], skipped = []; let i = 0; for (const n of names) old.set(n, await read(dir, n));
    try {
      for (const n of names) {
        progress(++i, names.length); if (same(old.get(n), files.get(n))) continue;
        try { done.push(n); await write(dir, n, files.get(n)); if (!same(await read(dir, n), files.get(n))) throw new Error(n + ' was not written whole'); }
        catch (e) { if (NEEDED.test(n)) throw e; done.pop(); skipped.push(n); if (old.get(n)) await write(dir, n, old.get(n)).catch(() => {}); }
      }
    } catch (e) {
      const lost = []; for (const n of done) try { if (old.get(n)) await write(dir, n, old.get(n)); else await drop(dir, n); } catch (x) { if (x.name !== 'NotFoundError') lost.push(n); }
      throw new Error(lost.length ? 'The update stopped, and these files could not be put back: ' + lost.join(', ') + '. Your book is safe; replace the app with the ZIP file.' : 'The update did not work, so the old version was put back (' + e.message + ').');
    }
    return skipped;
  };

  /* The folder of the app is asked for once and then remembered. It is not the folder of the book. */
  const folder = async () => {
    const kept = await W.store.kept('app');
    if (kept) try { if ((await kept.requestPermission({ mode: 'readwrite' })) === 'granted' && !(await U.unfit(kept))) return kept; } catch (e) { /* moved or gone: ask */ }
    const dir = await window.showDirectoryPicker({ id: 'writing-app', mode: 'readwrite' }), no = await U.unfit(dir); if (no) throw new Error(no);
    W.store.keep('app', dir); return dir;
  };
  U.show = async (v) => {
    const kept = await W.store.kept('app'), can = W.store.canPick(); let busy = false;
    const say = h('p', { role: 'status' }), tell = (t, bad) => { say.textContent = t; say.className = bad ? 'bad' : ''; }, many = (i, n) => i + ' of ' + n + '…';
    const go = h('button', { class: 'main', onclick: async () => {
      if (busy) return; busy = true; go.disabled = true;
      try {
        const dir = await folder(); tell('Saving your work…'); if (!(await W.app.settle())) throw new Error('Your last changes are not saved yet, so nothing was updated.');
        let files; try { files = await U.download((i, n) => tell('Downloading ' + many(i, n))); } catch (e) { throw new Error('Nothing was changed: the update could not be downloaded (' + e.message + ').'); }
        const skipped = await U.apply(dir, files, (i, n) => tell('Installing ' + many(i, n)));
        try { sessionStorage.setItem(KEY, 'You are up to date (version ' + U.inspect(files).number + ').' + (skipped.length ? ' The browser would not replace ' + skipped.join(', ') + '; the app works without that.' : '')); } catch (e) { /* no message, then */ }
        await W.app.settle(); location.reload();
      } catch (e) { busy = false; go.disabled = false; tell(e.name === 'AbortError' ? '' : e.message, true); }
    } }, kept ? 'Update now' : 'Choose the app’s folder and update');
    const zip = h('a', { href: U.ZIP }, 'Download the ZIP file');
    const d = h('dialog', { class: 'ask update' }, h('h2', null, 'Update available'), h('p', null, h('b', null, 'Version ' + v.number + '. '), v.news),
      can ? [!kept && h('p', { class: 'hint' }, 'Choose the folder that holds index.html, not the one with your book. This is asked once.'), say, h('div', { class: 'row' }, go, h('button', { onclick: () => d.close() }, 'Not now')), h('p', { class: 'hint' }, 'Only the app’s own files are replaced; your book is not touched. Or do it by hand: ', zip, ' and replace the app’s files with those in it.')]
        : [h('p', null, zip, ' and replace the app’s files with those in it. Your book is not touched.'), h('div', { class: 'row' }, h('button', { onclick: () => d.close() }, 'Close'))]);
    d.addEventListener('cancel', (e) => busy && e.preventDefault()); d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal();
  };

  /* When the page opens and every hour, also after the computer was asleep. While you write only a button appears: a window would take the keys. */
  const HOUR = 36e5; let tried = 0;
  const mark = () => { const v = U.seen; for (const b of document.querySelectorAll('.update-now')) { b.hidden = !v; if (v) { b.title = 'Version ' + v.number + ': ' + v.news; b.onclick = () => U.show(v); } } };
  U.check = async (asked) => {
    tried = Date.now(); let v;
    try { v = U.parse(await (await get(RAW + 'main/js/version.js')).text()); if (!v) throw new Error('no version found'); } catch (e) { if (asked) W.toast('Could not look for an update: you may be offline, or GitHub does not answer. You have version ' + W.version.number + '.'); return; }
    U.seen = v.number > W.version.number ? v : null; mark();
    if (asked) return U.seen ? U.show(v) : W.toast('You are up to date (version ' + W.version.number + ').');
    if (U.seen && !$('#welcome').hidden && !$('dialog')) U.show(v);
  };
  const due = () => { if (Date.now() - tried > HOUR && !document.hidden) U.check(); };
  U.start = () => {
    try { const done = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); if (done) W.toast(done); } catch (e) { /* nothing to say */ }
    $('#version').textContent = 'Version ' + W.version.number; $('#look').onclick = () => U.check(true);
    U.check(); setInterval(due, HOUR / 30); document.addEventListener('visibilitychange', due); window.addEventListener('online', due);
  };
})(window.W);
