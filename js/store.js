/* Writing Interface — storage. A folder you choose (File System Access API), or the browser's own storage (same API).
     pages/<id>.md      one page or question each; the file name is its id
     book.json          title, order, and where things stand on the map
     margin/<id>.json   comments and to-do items of a page
     history/<id>.jsonl every change to it, in order
     bibliography/      references: Zotero's export, or any other file
     sources/           a copy of what was read from Second Brain
     bin/, conflicts/   pages thrown away; versions set aside
   Cloud: replace this one file. */
(function (W) {
  const APP = 'writing-interface', S = (W.store = { root: null, kind: null, name: '', chain: Promise.resolve(), failed: false, onStatus: () => {} });
  const missing = (e) => e.name === 'NotFoundError', mark = (f) => f.lastModified + ':' + f.size;
  S.canPick = () => typeof window.showDirectoryPicker === 'function';
  S.pick = () => window.showDirectoryPicker({ id: APP, mode: 'readwrite' });
  S.browser = async () => (await navigator.storage.getDirectory()).getDirectoryHandle(APP, { create: true });
  S.open = (root, kind) => { S.root = root; S.kind = kind; S.name = kind === 'browser' ? 'this browser' : root.name; };

  const dir = async (path, create) => { let d = S.root; for (const p of path) d = await d.getDirectoryHandle(p, { create: !!create }); return d; };
  const split = (path) => { const p = path.split('/'); return [p, p.pop()]; };
  S.file = async (path) => { const [p, n] = split(path); try { return await (await (await dir(p)).getFileHandle(n)).getFile(); } catch (e) { if (missing(e)) return null; throw e; } };
  S.text = async (path) => { const f = await S.file(path); return f ? f.text() : null; };
  S.write = async (path, text, add) => {
    const [p, n] = split(path), fh = await (await dir(p, true)).getFileHandle(n, { create: true });
    const w = await fh.createWritable({ keepExistingData: !!add });
    if (add) await w.seek((await fh.getFile()).size);
    await w.write(text); await w.close(); return mark(await fh.getFile());
  };
  S.drop = async (path) => { const [p, n] = split(path); try { await (await dir(p)).removeEntry(n); } catch (e) { if (!missing(e)) throw e; } };
  S.list = async (path) => { const out = []; let d; try { d = await dir(path ? path.split('/') : []); } catch (e) { if (missing(e)) return out; throw e; } for await (const [n, h] of d.entries()) if (h.kind === 'file') out.push([n, h]); return out; };
  S.mark = mark;
  /* One thing after another, so that no two writes meet. */
  S.turn = (fn) => (S.chain = S.chain.then(fn).then((x) => { if (S.failed) { S.failed = false; S.onStatus(''); } return x; }).catch((e) => {
    console.warn(e); S.failed = true;
    S.onStatus(e.name === 'NotAllowedError' ? 'The browser no longer lets this page into “' + S.name + '”. Reload to open it again.' : 'Not saved: ' + e.message);
  }));

  /* ---- pages ---- */
  const KNOWN = ['title', 'type', 'status', 'question', 'needs', 'created', 'modified'];
  const STATUS = ['idea', 'draft', 'done'], strings = (a) => (Array.isArray(a) ? a : a ? [a] : []).filter((x) => typeof x === 'string' && x);
  S.parse = (id, text) => {
    const { meta, body } = W.readFile(text), head = /^#\s+(.+?)(?:\s\^[\w-]+)?\s*$/m.exec(body), more = {};
    for (const k in meta) if (!KNOWN.includes(k)) more[k] = meta[k];
    return { id, title: String(meta.title || (head && W.md.plain(head[1])) || id), type: meta.type === 'question' ? 'question' : 'page', status: STATUS.includes(meta.status) ? meta.status : 'draft', question: meta.question ? String(meta.question) : '', needs: strings(meta.needs), created: meta.created, modified: meta.modified, more, body };
  };
  S.format = (p) => W.writeFile({ title: p.title, type: p.type, status: p.type === 'question' ? null : p.status, question: p.question, needs: p.needs, created: p.created, modified: p.modified, ...p.more }, p.body);
  const read = async (name, fh) => { const f = await fh.getFile(), p = S.parse(name.slice(0, -3), await f.text()); p.mark = mark(f); return p; };
  S.load = async () => {
    const pages = await Promise.all((await S.list('pages')).filter(([n]) => /\.md$/i.test(n)).map(([n, h]) => read(n, h)));
    const used = new Set([...pages.map((p) => p.id), ...(await S.list('history')).map(([n]) => n.replace(/\.jsonl$/, ''))]);
    let book = {}; const t = await S.text('book.json');
    if (t && t.trim()) try { book = JSON.parse(t); } catch (e) { await S.write('conflicts/book-damaged.json', t); }
    return { pages: pages.sort((a, b) => String(a.created || '').localeCompare(String(b.created || '')) || a.id.localeCompare(b.id)), used, book };
  };
  /* If someone else changed the file since we read it, theirs is set aside, never lost. Returns true when that happened. */
  S.savePage = async (p) => {
    const path = 'pages/' + p.id + '.md', f = await S.file(path); let aside = false;
    if (f && p.mark && mark(f) !== p.mark) { const theirs = await f.text(); if (theirs !== S.format(p)) { await S.write('conflicts/' + p.id + '-' + stamp() + '.md', theirs); aside = true; } }
    p.mark = await S.write(path, S.format(p)); return aside;
  };
  const stamp = () => new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  S.bin = async (p) => { const to = 'bin/' + p.id + '-' + stamp() + '.md'; await S.write(to, S.format(p)); await S.drop('pages/' + p.id + '.md'); return to; };
  /* Pages that another program made or changed since we last read or wrote them. */
  S.outside = async (pages) => {
    const by = new Map(pages.map((p) => [p.id, p])), out = [];
    for (const [n, h] of await S.list('pages')) {
      if (!/\.md$/i.test(n)) continue; const f = await h.getFile(), p = by.get(n.slice(0, -3));
      if ((!p || p.mark !== mark(f)) && f.size) out.push(await read(n, h));
    }
    return out;
  };

  /* The last folder, remembered between visits. */
  const idb = (mode, fn) => new Promise((res, rej) => {
    const r = indexedDB.open(APP, 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onerror = () => rej(r.error);
    r.onsuccess = () => { try { const tx = r.result.transaction('kv', mode), q = fn(tx.objectStore('kv')); tx.oncomplete = () => res(q.result); tx.onerror = () => rej(tx.error); } catch (e) { rej(e); } };
  });
  S.remember = (v) => idb('readwrite', (s) => s.put(v, 'last')).catch(() => {});
  S.recall = () => idb('readonly', (s) => s.get('last')).catch(() => null);
  S.keep = (key, v) => idb('readwrite', (s) => (v ? s.put(v, key) : s.delete(key))).catch(() => {});
  /* The books you have opened, newest first: [{ id, h (the folder), browser, title, pages, words, opened, gone }]. */
  S.shelf = async () => (await S.kept('books')) || [];
  S.shelve = (fn) => idb('readwrite', (s) => { const q = s.get('books'); q.onsuccess = () => { try { s.put(fn(q.result || []), 'books'); } catch (e) { console.info('books', e.message); } }; return q; }).catch(() => {});
  S.kept = (key) => idb('readonly', (s) => s.get(key)).catch(() => null);
})(window.W);
