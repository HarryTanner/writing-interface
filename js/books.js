/* Writing Interface — your books. The browser remembers which folders are books; the books themselves stay where they are.
   Deleting takes two steps: a deleted book leaves the list and can be put back, for its files are not touched. Only "Delete for good",
   with its name typed out, removes files, and then only those this app makes; anything else in the folder stays. */
(function (W) {
  const B = (W.books = {}), { h, $, store: S, book } = W, A = () => W.app; let box = null, line = null, again = null;
  const say = (t) => { if (line && box && box.isConnected) line.textContent = t; else W.toast(t); }, allowed = async (d) => (await d.requestPermission({ mode: 'readwrite' })) === 'granted', kindOf = (e) => (e.browser ? 'browser' : 'folder');
  const text = async (d, name) => { try { return await (await (await d.getFileHandle(name)).getFile()).text(); } catch (e) { if (e.name === 'NotFoundError' || e.name === 'TypeMismatchError') return null; throw e; } };
  const info = async (d) => { const t = await text(d, 'book.json'); if (!t) return null; try { const b = JSON.parse(t); return b && typeof b.id === 'string' ? b : null; } catch (e) { return null; } };
  const entries = async (d) => { const out = []; for await (const [n, x] of d.entries()) out.push([n, x]); return out; };

  /* What the list says of the book that is open. */
  B.note = () => { const all = A().pages, n = [...all.values()].filter((p) => p.type === 'page').length; return S.shelve((l) => [{ id: book.id, h: S.root, browser: S.kind === 'browser', title: book.title || S.name, pages: n, words: A().total(), opened: new Date().toISOString() }, ...l.filter((e) => e.id !== book.id)]); };
  B.rename = async () => { const t = await W.ask('What is the book called?', { value: book.title || S.name }); if (!t) return; book.title = t; A().typed(); A().chrome(); await B.note(); if (again) again(); };

  /* From one book to another the page is loaded afresh, so that nothing of the one is left in the other. */
  const leave = async (next) => { if (!(await A().settle())) { say('This book could not be saved, so it stays open.'); return; } await B.note(); if (next.gone) { await S.shelve((l) => l.map((e) => (e.id === next.gone ? { ...e, gone: true } : e))); await S.remember(null); } await S.keep('next', next); location.reload(); };
  B.go = async (d, kind) => { if (A().ready) return leave({ h: d, kind }); if (box) box.close(); return A().begin(d, kind); };
  const open = async (e) => {
    if (A().ready && e.id === book.id) return box.close(); if (!(await allowed(e.h))) return say('The browser was not allowed into that folder.');
    try { for await (const x of e.h.entries()) { void x; break; } } catch (err) { return say('“' + e.h.name + '” is not where it was. If you moved it, press “Open a book from a folder” and choose it there.'); }
    return B.go(e.h, kindOf(e));
  };
  /* A new book gets a folder of its own, in the folder that you choose. */
  B.build = async () => {
    const title = await W.ask('Build a book', { placeholder: 'What is it called?', ok: 'Choose where to keep it', text: 'Next, choose a folder for your books, such as “Books” in Documents. (The browser does not allow Documents itself.) This book gets its own folder in there.' }); if (!title) return;
    try {
      let at = await S.pick(); if (await info(at)) return say('“' + at.name + '” is a book itself. Choose the folder around it, or another one.');
      const name = W.fileName(title); if (at.name.toLowerCase() !== name.toLowerCase() || (await entries(at)).length) for (let n = 1, up = at; ; n++) {
        const s = n === 1 ? name : name + ' ' + n; let there = null; try { there = await up.getDirectoryHandle(s); } catch (e) { if (e.name === 'TypeMismatchError') continue; if (e.name !== 'NotFoundError') throw e; }
        if (there && (await entries(there)).length) continue; at = there || (await up.getDirectoryHandle(s, { create: true })); break;
      }
      const w = await (await at.getFileHandle('book.json', { create: true })).createWritable(); await w.write(JSON.stringify({ app: 'writing-interface', format: 1, id: W.rand(8), title, order: [], places: {} }, null, 1)); await w.close(); await B.go(at, 'folder');
    } catch (e) { if (e.name !== 'AbortError') say('The book could not be made: ' + e.message); }
  };
  /* A folder that is a book, or one with books in it. */
  B.choose = async () => {
    let d; try { d = await S.pick(); } catch (e) { if (e.name !== 'AbortError') say(e.message); return; }
    try {
      if (!(await info(d))) { const inside = await entries(d), found = []; if (!inside.some(([n]) => n === 'pages')) for (const [, x] of inside.filter(([, y]) => y.kind === 'directory').slice(0, 300)) { const b = await info(x); if (b) found.push({ id: b.id, h: x, title: b.title || x.name }); }
        if (found.length) { await S.shelve((l) => [...l.map((e) => { const f = found.find((x) => x.id === e.id); return f ? { ...e, h: f.h, gone: false } : e; }), ...found.filter((f) => !l.some((e) => e.id === f.id))]); await B.show(); return say(W.count(found.length, 'book') + ' found in “' + d.name + '”.'); } }
    } catch (e) { return say('This folder cannot be opened: ' + e.message); }
    return B.go(d, 'folder');
  };

  /* ---- deleting ---- */
  const remove = async (e) => { if (A().ready && e.id === book.id) return leave({ gone: e.id }); await S.shelve((l) => l.map((x) => (x.id === e.id ? { ...x, gone: true } : x))); const last = await S.recall(); if (last && (await last.isSameEntry(e.h))) await S.remember(null); await again(); say('“' + e.title + '” is deleted. You can put it back.'); };
  const back = async (e) => { await S.shelve((l) => l.map((x) => (x.id === e.id ? { ...x, gone: false } : x))); await again(); say('“' + e.title + '” is back.'); };
  const OURS = [['pages', /\.md$/i], ['margin', /\.json$/], ['thoughts', /\.json$/], ['history', /\.jsonl$/], ['bin', /\.md$/], ['conflicts', /\.(md|json)$/], ['sources', /^second-brain\.json$/], ['bibliography', /^zotero\.(json|bib)$/], ['ai/comments', /./], ['ai/.claude', /^settings(\.local)?\.json$/], ['ai/.codex', /^config\.toml$/], ['ai', /^((CLAUDE|AGENTS|page)\.md|wait\.(sh|ps1)|here\.txt)$/]], DUST = /^(\.DS_Store|Thumbs\.db|desktop\.ini)$/;
  /* Takes the app's own files out of a book's folder. Returns how many things of someone else's stayed. book.json goes last, so that it can be tried again. */
  B.wipe = async (root) => {
    for (const [path, ours] of OURS) {
      const parts = path.split('/'), last = parts.pop(); let up = root, d; try { for (const p of parts) up = await up.getDirectoryHandle(p); d = await up.getDirectoryHandle(last); } catch (e) { if (e.name === 'NotFoundError' || e.name === 'TypeMismatchError') continue; throw e; }
      for (const [n, x] of await entries(d)) if (x.kind === 'file' && (ours.test(n) || DUST.test(n))) await d.removeEntry(n);
      if (!(await entries(d)).length) await up.removeEntry(last);
    }
    for (const n of ['later.json', 'book.json']) if ((await text(root, n)) !== null) await root.removeEntry(n);
    const rest = (await entries(root)).filter(([n]) => !DUST.test(n)).length; if (!rest && root.remove) try { for (const [n] of await entries(root)) await root.removeEntry(n); await root.remove(); } catch (e) { /* an empty folder is left */ } return rest;
  };
  const forget = async (e) => { await S.shelve((l) => l.filter((x) => x.id !== e.id)); for (const k of ['brain:', 'zotero:']) await S.keep(k + e.id, null); try { localStorage.removeItem('writing-interface-page-' + e.id); } catch (x) { /* no matter */ } await again(); };
  const erase = async (e) => {
    if (!(await allowed(e.h))) return say('The browser was not allowed into that folder.'); let b = null; try { b = await info(e.h); } catch (x) { /* not there */ }
    if (!b || b.id !== e.id) return say('That book is no longer in “' + e.h.name + '”, so nothing was deleted. “Take off the list” only forgets it here.');
    const t = await W.ask('Delete “' + e.title + '” for good?', { ok: 'Delete for good', placeholder: e.title, text: 'Its pages, history, comments, thoughts and bin are deleted from the folder “' + e.h.name + '” on this computer. This cannot be undone. Type the name of the book to go on.' }); if (t === null) return;
    if (t.toLowerCase() !== e.title.trim().toLowerCase()) return say('That is not its name. Nothing was deleted.');
    try { const rest = await B.wipe(e.h); await forget(e); say('“' + e.title + '” is deleted for good.' + (rest ? ' The folder “' + e.h.name + '” holds other files, which are still there.' : '')); } catch (x) { say('Not everything could be deleted: ' + x.message + ' Try again.'); }
  };

  /* ---- the window ---- */
  B.show = async () => {
    if (A().ready) await B.note(); if (box) { await again(); return; }
    const live = h('ul', { class: 'shelf' }), gone = h('details'); line = h('p', { class: 'hint', role: 'status' });
    const row = (e, ...buttons) => { const day = new Date(e.opened); return h('li', { 'data-book': e.id }, h('b', null, e.title), h('p', { class: 'hint' }, [(e.browser ? 'in this browser' : 'in “' + e.h.name + '”'), e.pages !== undefined && W.count(e.pages, 'page') + ', ' + W.count(e.words || 0, 'word'), !e.gone && !Number.isNaN(+day) && 'opened ' + day.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })].filter(Boolean).join(' · ')), h('footer', null, buttons)); }, button = (t, fn) => h('button', { onclick: fn }, t);
    again = async () => {
      const l = await S.shelf(), here = (e) => A().ready && e.id === book.id, on = l.filter((e) => !e.gone), off = l.filter((e) => e.gone);
      live.replaceChildren(...(on.length ? on.map((e) => row(e, here(e) ? [h('i', null, 'Open now'), button('Rename…', B.rename)] : button('Open', () => open(e)), button('Delete', () => remove(e)))) : [h('li', { class: 'hint' }, 'No books here yet.')]));
      gone.hidden = !off.length; gone.replaceChildren(h('summary', null, 'Deleted (' + off.length + ')'), h('ul', { class: 'shelf' }, off.map((e) => row(e, button('Put back', () => back(e)), button('Take off the list', async () => { await forget(e); say('“' + e.title + '” is off the list. Its files are still in the folder “' + e.h.name + '”.'); }), button('Delete for good…', () => erase(e))))));
    };
    box = h('dialog', { class: 'ask books' }, h('h2', null, 'Your books'), live, gone, line, h('div', { class: 'row' }, h('button', { class: 'main', disabled: !S.canPick(), onclick: B.build }, '+ Build a book'), h('button', { disabled: !S.canPick(), onclick: B.choose }, 'Open a book from a folder…'), h('button', { onclick: () => box.close() }, 'Close')));
    box.addEventListener('close', () => { box.remove(); box = line = again = null; if (!A().ready) B.start(); }); await again(); document.body.append(box); box.showModal();
  };

  /* ---- the first window ---- */
  B.start = async (arrive) => {
    const next = arrive ? await S.kept('next') : null; if (next) await S.keep('next', null);
    if (next && next.h && (await next.h.queryPermission({ mode: 'readwrite' })) === 'granted') return A().begin(next.h, next.kind);
    const shelf = await S.shelf(), on = shelf.filter((e) => !e.gone), last = S.canPick() ? (next && next.h) || (await S.recall()) || (on[0] && on[0].h) : null, go = $('#w-again'); let known = null; if (last) for (const e of shelf) if (await last.isSameEntry(e.h)) known = e;
    go.hidden = !last; if (last) { go.textContent = 'Go on with “' + (known ? known.title : last.name) + '”'; go.onclick = () => open(known || { h: last, id: '' }); } go.classList.toggle('main', !!last); $('#w-build').classList.toggle('main', !last);
    $('#w-build').disabled = $('#w-folder').disabled = !S.canPick(); $('#w-note').hidden = S.canPick(); $('#w-books').hidden = !shelf.length; $('#w-browser').hidden = location.protocol === 'file:';   // browsers give a page opened as a file no storage of its own
    if (next && next.gone) { await B.show(); const e = shelf.find((x) => x.id === next.gone); if (box && e) { box.querySelector('details').open = true; say('“' + e.title + '” is deleted. You can put it back.'); } }
  };
  $('#w-build').onclick = B.build; $('#w-folder').onclick = B.choose; $('#w-books').onclick = $('#books').onclick = () => B.show(); $('#book-name').onclick = B.rename;
  $('#w-browser').onclick = async () => { try { await A().begin(await S.browser(), 'browser'); } catch (e) { W.toast('This browser cannot store a book for a page opened this way: ' + e.message); } };
})(window.W);
