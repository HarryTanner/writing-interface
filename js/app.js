/* Writing Interface — the window: opening a book, moving between pages, the map and the outline, and saving. */
(function (W) {
  const { h, $, md, store: S, book, editor: E } = W, A = (W.app = { pages: new Map(), page: null, view: 'page' }), all = () => [...A.pages.values()], now = () => new Date().toISOString();
  let map = null, used = new Set(), dirty = new Set(), timer = null, logTimer = null, bookTimer = null, sel = null;

  /* ---- saving ---- */
  const status = (t) => { $('#status').textContent = t; };
  S.onStatus = (t) => { $('#status').classList.toggle('bad', !!t); status(t || 'Saved'); };
  const fresh = () => { if (A.page && dirty.has(A.page.id)) A.page.body = md.write(E.doc()); };
  A.touch = (p) => { p.modified = now(); dirty.add(p.id); status('…'); clearTimeout(timer); timer = setTimeout(A.save, 500); };
  A.save = () => {
    clearTimeout(timer); fresh(); const list = [...dirty].map((id) => A.pages.get(id)).filter(Boolean); dirty.clear();
    return S.turn(async () => { for (const [i, p] of list.entries()) try { if (await S.savePage(p)) W.toast('“' + W.clip(p.title, 40) + '” was also changed by another program. Yours is kept; the other version is in the folder “conflicts”.'); } catch (e) { list.slice(i).forEach((x) => dirty.add(x.id)); timer = setTimeout(A.save, 4000); throw e; } if (list.length && !dirty.size) status('Saved'); });
  };
  /* A version is kept when you pause, move to another paragraph, or leave. */
  A.log = () => { clearTimeout(logTimer); logTimer = null; const p = A.page; if (!p) return; const blocks = md.blocks(E.doc()).map((b) => ({ id: b.id, text: b.text })); return S.turn(async () => { if ((await W.history.record(p.id, blocks)) && A.page === p && W.margin.tab === 'versions') W.margin.draw(); }); };
  A.keep = async () => { A.log(); W.thoughts.keep(); await A.save(); };
  const writeBook = () => { clearTimeout(bookTimer); bookTimer = null; S.turn(() => S.write('book.json', JSON.stringify({ app: 'writing-interface', format: 1, id: book.id, title: book.title, order: book.order, places: book.places, view: book.view, font: W.face.font, size: W.face.size }, null, 1))); };
  A.typed = () => { saveBook(); E.refit(); W.thoughts.changed(); };
  const saveBook = () => { clearTimeout(bookTimer); bookTimer = setTimeout(writeBook, 400); };

  /* Everything written down, before the page is loaded again. False when something could not be. */
  A.settle = async () => { if (!A.ready) return true; if (W.ai.on) await W.ai.set(null); if (bookTimer) writeBook(); await A.keep(); await S.chain; return !dirty.size && !S.failed; };

  /* ---- pages ---- */
  const newId = (title) => { const base = W.slug(title) || 'page-' + W.rand(4); let id = base, n = 2; while (used.has(id)) id = base + '-' + n++; used.add(id); return id; };
  const listed = () => book.listed(all().filter((p) => p.type === 'page'), book.order);
  A.create = (o) => { const p = { type: 'page', status: 'draft', question: '', needs: [], more: {}, body: '', created: now(), ...o }; p.id = newId(p.title); A.pages.set(p.id, p); if (p.type === 'page') book.order = [...listed()]; A.touch(p); saveBook(); return p; };
  A.newPage = async () => { const title = await W.ask('A new page', { placeholder: 'What is it called?', ok: 'Begin' }); if (title) { const p = A.create({ title }); await A.open(p.id); E.view.focus(); } };
  A.open = async (id, block) => {
    const p = A.pages.get(id); if (!p) return W.toast('That page is not in this book.');
    if (p.type === 'question') { sel = id; show('map'); map.sel = id; draw(); const n = map.by.get(id); map.cam.x = n.x; map.cam.y = n.y; return; }
    if (A.page !== p) {
      if (A.page) { if (W.ai.on) await W.ai.set(null); await A.keep(); }
      await S.turn(() => W.history.open(id)); const items = (await S.turn(() => W.margin.read(id))) || [], think = (await S.turn(() => W.thoughts.read(id))) || [];
      A.page = p; E.load(p); $('#title').value = p.title; W.margin.open(id, items); W.thoughts.load(id, think); try { localStorage.setItem('writing-interface-page', id); } catch (e) { /* no matter */ }
      A.log(); if (dirty.has(id)) A.save();                                  // what it was before the first change
    }
    show('page'); $('#desk').scrollTop = 0; chrome(); outline(); count(); E.onMove(); if (block) E.goTo(block);
  };
  A.remove = async (p) => {
    if (A.page === p) { if (W.ai.on) await W.ai.set(null); await A.keep(); A.page = null; }
    dirty.delete(p.id); A.pages.delete(p.id); const order = [...book.order]; let to = null; await S.turn(async () => { to = await S.bin(p); }); if (S.failed) { A.pages.set(p.id, p); return; }
    if (sel === p.id) sel = null; const next = listed()[0]; if (A.view === 'page' && next) await A.open(next); else show('map'); draw(); outline();
    W.toast('“' + W.clip(p.title, 40) + '” is in the bin.', 'Undo', () => { p.mark = null; A.pages.set(p.id, p); book.order = order; A.touch(p); saveBook(); S.turn(() => S.drop(to)); draw(); outline(); });
  };

  /* ---- links ---- */
  const target = (href) => { const m = /^([^:#]*)\.md(?:#\^?(.*))?$/.exec(href); if (!m) return null; try { return { id: decodeURIComponent(m[1]).replace(/^.*\//, ''), block: m[2] }; } catch (e) { return null; } };
  A.nameOf = (href) => { const t = target(href), p = t && A.pages.get(t.id); return p ? p.title : W.clip(href, 60); };
  E.onLink = (href) => { const t = target(href); if (t) A.open(t.id, t.block); else if (/^(https?:|mailto:|zotero:)/i.test(href)) window.open(href, '_blank', 'noopener'); };
  A.pickLink = async (words) => {
    const url = (p, id) => encodeURIComponent(p.id) + '.md' + (id ? '#^' + id : ''); fresh();
    const v = await W.pick('Link to…', 'A page, a heading, some words, or a web address', (q) => {
      const out = [], has = (t) => q.toLowerCase().split(/\s+/).every((w) => t.toLowerCase().includes(w));
      if (/^(https?:\/\/|www\.|mailto:|zotero:)\S+$/i.test(q)) out.push({ label: q, sub: 'web address', value: { href: q.replace(/^www\./i, 'https://www.'), label: q } });
      for (const p of all()) if (has(p.title)) out.push({ label: p.title, sub: p.type, value: { p } });
      for (const heads of [true, false]) for (const p of all()) { if (!heads && q.length < 2) continue; md.read(p.body).forEach((b, o, i) => { if ((b.type.name === 'heading') === heads && b.textContent && has(b.textContent)) out.push({ label: W.clip(b.textContent, 70), sub: (heads ? 'heading in ' : 'paragraph in ') + p.title, value: { p, i, label: heads ? b.textContent : p.title } }); }); if (out.length > 80) break; }
      return out;
    });
    if (!v) return null; if (v.href) return v; if (v.i == null) return { href: url(v.p), label: words || v.p.title };
    let doc = md.read(v.p.body), id = doc.child(v.i).attrs.id; if (!v.p.body.includes('^' + id)) { v.p.body = md.write(doc); if (v.p === A.page) E.load(v.p); A.touch(v.p); }   // its paragraphs had no ids yet
    return { href: url(v.p, id), label: words || v.label };
  };

  /* ---- sources ---- */
  A.sourced = () => { E.recite(); W.margin.draw(); draw(); W.ai.changed(); };
  A.citedInBook = () => { fresh(); return [...new Set(all().filter((p) => p.type === 'page').flatMap((p) => W.sources.keys(p.body)))]; };
  /* "goody, 81" finds the work and gives the page. Resolves to what goes between the brackets, or null. */
  A.pickSource = () => {
    if (!W.sources.by.size) { document.body.classList.remove('no-margin'); W.margin.go('sources'); W.toast('There are no sources yet: connect Zotero or Second Brain in the margin.'); return Promise.resolve(null); }
    return W.pick('Cite…', 'Author, title or year; then a comma and the page: goody, 81', (q) => { const m = /^(.*?)\s*(?:,\s*|\s(?=pp?\.\s*\d))(.*)$/.exec(q), at = m ? m[2].trim() : ''; let hits = W.sources.search(m ? m[1] : q), loc = at; if (!hits.length && m) { hits = W.sources.search(q.replace(/,/g, ' ')); loc = ''; } return hits.map(([k, s]) => ({ label: W.sources.short(s) + (loc ? ', ' + W.sources.mark(k, loc).slice(k.length + 3) : ''), sub: s.title || '', value: W.sources.mark(k, loc) })); });
  };
  A.citeMenu = (text, e, put) => {
    const cs = W.sources.parts(text) || [], one = cs.length === 1 && cs[0], s = one && W.sources.by.get(one.key), z = s && W.sources.zoteroLink(s);
    W.menu(e.clientX, e.clientY + 14, cs.map((c) => (W.sources.by.has(c.key) ? W.sources.line(W.sources.by.get(c.key)) : c.key + ' is not in your bibliography.')).join(' '), [
      one && ['Page…', async () => { const at = await W.ask('Which page?', { value: one.at.replace(/^pp?\.\s*/, ''), placeholder: '81', ok: 'Cite', empty: true }); if (at !== null) put((one.pre ? one.pre + ' ' : '') + (one.bare ? '-' : '') + W.sources.mark(one.key, at)); }],
      ['Add another work…', async () => { const t = await A.pickSource(); if (t) put(text + '; ' + t); }], ['Another work instead…', async () => { const t = await A.pickSource(); if (t) put(t); }], z && ['Show in Zotero', () => window.open(z)], ['Remove', () => put(null)]]);
  };
  A.bringQuestion = (title, body) => { const q = A.create({ title: title.replace(/\s+/g, ' ').trim(), type: 'question', body: md.write(md.read(body || '')) }); W.toast('On the map.', 'See it', () => A.open(q.id)); };

  /* ---- Word ---- */
  A.word = async (only) => {
    fresh(); const pages = only ? [only] : listed().map((id) => A.pages.get(id)), title = only ? only.title : book.title || S.name; if (!pages.length) return W.toast('There is no page in this book yet.');
    let made; try { made = await W.word.make({ title, pages, whole: !only }); } catch (e) { console.warn(e); return W.toast('The Word file could not be made: ' + e.message); }
    W.word.save(made.blob, title); const no = made.unknown;
    W.toast('“' + W.clip(title, 40) + '” is in your downloads.' + (no.length ? ' Not in your bibliography, so left as you typed it: ' + W.clip(no.join(', '), 90) + '.' : ''));
  };

  A.total = () => { fresh(); return all().filter((p) => p.type === 'page').reduce((n, p) => n + md.words(p.body), 0); };

  /* ---- sharing ---- */
  A.reading = async () => {
    fresh(); const pages = listed().map((id) => A.pages.get(id)); if (!pages.length) return W.toast('There is no page in this book yet.'); const o = await W.share.ask(pages, A.view === 'page' && A.page ? A.page.id : null, book.title || S.name); if (!o) return;
    W.save(new Blob([W.share.make({ ...o, book: book.id })], { type: 'text/html' }), o.title, '.html'); W.toast('The reading copy is in your downloads. Send that file as you would any other.');
  };
  A.bringComments = async () => {
    const got = await W.share.bring(); if (!got) return; if (got.book !== book.id) return W.toast('Those comments are on another book.');
    const by = new Map(); let lost = 0, had = 0, n = 0, first = null; for (const c of got.items) { const p = A.pages.get(c.page); if (!p) { lost++; continue; } if (!by.has(c.page)) by.set(c.page, []); by.get(c.page).push(c.item); }
    for (const [id, items] of by) { const open = A.page && A.page.id === id && W.margin.page === id, was = open ? W.margin.items : await S.turn(() => W.margin.read(id)); if (!was) return; const more = items.filter((c) => !was.some((w) => w.id === c.id)); had += items.length - more.length; if (!more.length) continue; n += more.length; first = first || id; if (open) { first = id; await W.margin.add(more); } else await S.turn(() => S.write('margin/' + id + '.json', JSON.stringify([...was, ...more], null, 1))); }
    if (S.failed) return; if (first) { await A.open(first); document.body.classList.remove('no-margin'); W.margin.go('comments'); }
    W.toast((n ? W.count(n, 'comment') + ' from ' + got.by + ' in the margin' + (by.size > 1 ? ' of ' + W.count(by.size, 'page') : '') + '.' : 'Nothing new from ' + got.by + '.') + (had && n ? ' You already had ' + had + '.' : '') + (lost ? ' ' + W.count(lost, 'comment') + ' on pages no longer in the book: left out.' : ''));
  };

  /* ---- the outline ---- */
  const heads = () => { const out = []; if (A.page) E.doc().forEach((b) => { if (b.type.name === 'heading' && b.textContent) out.push({ id: b.attrs.id, level: b.attrs.level, text: b.textContent }); }); return out; };
  function outline() {
    fresh(); const pages = all().filter((p) => p.type === 'page'), ids = listed(), bad = book.troubles(direct(), ids); let from = null;
    const put = (id, before) => { const o = listed().filter((x) => x !== id), i = before ? o.indexOf(before) : o.length; o.splice(i, 0, id); book.order = o; saveBook(); outline(); draw(); };
    const row = (id, i) => {
      const p = A.pages.get(id), here = A.view === 'page' && A.page === p;
      const li = h('li', { class: 'page ' + p.status + (here ? ' here' : ''), draggable: true, 'data-id': id }, h('button', { class: 'name', onclick: () => A.open(id), onkeydown: (e) => { if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); const o = listed(); put(id, e.key === 'ArrowUp' ? o[Math.max(0, i - 1)] : o[i + 2]); const b = $('#outline [data-id="' + CSS.escape(id) + '"] button'); if (b) b.focus(); } } }, h('span', { class: 'no' }, i + 1 + '.'), p.title), bad.has(id) && h('p', { class: 'bad' }, bad.get(id)[0]),
        here && h('ol', { class: 'heads' }, heads().map((x) => h('li', { class: 'l' + x.level }, h('button', { onclick: () => E.goTo(x.id) }, x.text)))));
      li.addEventListener('dragstart', (e) => { from = id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', p.title); li.classList.add('dragged'); }); li.addEventListener('dragend', () => { from = null; li.classList.remove('dragged'); });
      li.addEventListener('dragover', (e) => { if (!from) return; e.preventDefault(); const r = li.getBoundingClientRect(); li.classList.toggle('below', e.clientY > r.top + r.height / 2); li.classList.add('over'); }); li.addEventListener('dragleave', () => li.classList.remove('over', 'below'));
      li.addEventListener('drop', (e) => { if (!from) return; e.preventDefault(); const o = listed().filter((x) => x !== from), low = li.classList.contains('below'); if (from !== id) put(from, low ? o[o.indexOf(id) + 1] : id); });
      return li;
    };
    const words = pages.reduce((n, p) => n + md.words(p.body), 0), better = book.sorted(direct(), ids);
    $('#outline').replaceChildren(h('ol', { class: 'pages' }, ids.map(row)), h('button', { class: 'plus', onclick: A.newPage }, '+ New page'),
      ...(better.join() !== ids.join() ? [h('button', { class: 'plus', title: 'Change the order as little as possible, so that every page comes after what it depends on', onclick: () => { const was = [...ids]; book.order = better; saveBook(); outline(); draw(); W.toast('Put in the order the arrows suggest.', 'Undo', () => { book.order = was; saveBook(); outline(); draw(); }); } }, 'Order by the arrows')] : []), h('p', { class: 'hint' }, W.count(pages.length, 'page') + ', ' + W.count(words, 'word')), h('p', { class: 'hint' }, h('button', { title: 'You have version ' + W.version.number, onclick: () => W.update.check(true) }, 'Look for an update')));
  }
  /* What a page depends on, also by way of questions in between. */
  const through = (p) => { const out = new Set(), seen = new Set(), go = (q) => { for (const n of q.needs) { const x = A.pages.get(n); if (!x || seen.has(n)) continue; seen.add(n); if (x.type === 'question') go(x); else out.add(n); } }; go(p); return [...out]; };
  const direct = () => all().filter((p) => p.type === 'page').map((p) => ({ ...p, needs: through(p) }));

  /* ---- the map ---- */
  function draw() {
    if (!map || A.view !== 'map') return; const order = listed(), bad = book.troubles(direct(), order), pages = all();
    pages.filter((p) => !book.places[p.id]).forEach((p) => { const near = [...p.needs, ...pages.filter((q) => q.needs.includes(p.id)).map((q) => q.id)].map((id) => book.places[id]).filter(Boolean), n = Object.keys(book.places).filter((id) => A.pages.has(id)).length;
      map.nodes = pages.filter((q) => book.places[q.id]).map((q) => ({ x: book.places[q.id][0], y: book.places[q.id][1], w: 260, h: 150 }));
      book.places[p.id] = near.length ? map.free(near.reduce((a, c) => a + c[0], 0) / near.length, near.reduce((a, c) => a + c[1], 0) / near.length + 200) : map.free((n % 4) * 320 - 480, Math.floor(n / 4) * 240); saveBook(); });
    const node = (p) => { const [x, y] = book.places[p.id], n = md.words(p.body); return { id: p.id, kind: p.type, x, y, title: p.title, sub: W.clip(W.sources.show(md.plain(p.body.split(/\n\n/).find((b) => !/^(#|>|Builds on |Leads to )/.test(b)) || ''), true), 110), foot: p.status + ' · ' + W.count(n, 'word'), trouble: bad.has(p.id), no: p.type === 'page' ? order.indexOf(p.id) + 1 : 0 }; };
    const edges = []; for (const p of pages) { for (const n of p.needs) if (A.pages.has(n) && n !== p.id) edges.push({ a: p.id, b: n, bad: book.circular(pages, p.id, n) }); for (const n of md.links(p.body)) if (A.pages.has(n) && n !== p.id && !p.needs.includes(n) && !A.pages.get(n).needs.includes(p.id)) edges.push({ a: p.id, b: n, faint: true }); }
    map.sel = sel; map.set(pages.map(node), edges); side();
  }
  const needs = (a, list) => { a.needs = [...new Set(list)].filter((n) => n !== a.id); A.touch(a); };
  const connect = (a, b) => {
    const p = A.pages.get(a), q = A.pages.get(b); if (p.needs.includes(b)) return; if (q.needs.includes(a)) return W.toast('“' + W.clip(q.title, 30) + '” already depends on “' + W.clip(p.title, 30) + '”. Click the line to turn it around.');
    const was = [...p.needs]; needs(p, [...p.needs, b]); draw(); outline(); W.toast('“' + W.clip(p.title, 30) + '” depends on “' + W.clip(q.title, 30) + '”.' + (book.circular(all(), a, b) ? ' They now depend on each other, in a circle.' : ''), 'Undo', () => { needs(p, was); draw(); outline(); });
  };
  /* A question on the line: a depends on it, and it depends on b. */
  const between = async (e, p) => {
    const a = A.pages.get(e.a), b = A.pages.get(e.b), title = await W.ask('What has to be answered in between?', { text: '“' + a.title + '” depends on “' + b.title + '”.', placeholder: 'A question', ok: 'Add' }); if (!title) return;
    const q = A.create({ title, type: 'question', needs: [b.id] }); needs(a, a.needs.map((n) => (n === b.id ? q.id : n)));
    book.places[q.id] = map.free(p.x, p.y, 230, 70); sel = q.id; saveBook(); draw(); outline();
  };
  const question = async (p, from) => { const title = await W.ask('A question', { placeholder: 'What do you need to find out?', ok: 'Add' }); if (!title) return; const q = A.create({ title, type: 'question' }); if (from) needs(A.pages.get(from), [...A.pages.get(from).needs, q.id]); book.places[q.id] = map.free(p.x, p.y, 230, 70); sel = q.id; saveBook(); draw(); outline(); };
  const newAt = async (p, from) => { const title = await W.ask('A new page', { placeholder: 'What is it called?', ok: 'Add' }); if (!title) return; const q = A.create({ title, status: 'idea' }); if (from) needs(A.pages.get(from), [...A.pages.get(from).needs, q.id]); book.places[q.id] = map.free(p.x, p.y); sel = q.id; saveBook(); draw(); outline(); };
  /* The question becomes a page, in the same place, with the question as its title. */
  A.write = async (q) => {
    const link = (p) => '[' + p.title.replace(/[\\*\[\]]/g, '\\$&') + '](' + encodeURIComponent(p.id) + '.md)', after = q.needs.map((n) => A.pages.get(n)).filter(Boolean), before = all().filter((p) => p.needs.includes(q.id)), order = listed();
    q.type = 'page'; q.status = 'draft'; q.question = q.title;
    const around = [after.length && 'Builds on ' + after.map(link).join(', ') + '.', before.length && 'Leads to ' + before.map(link).join(', ') + '.'].filter(Boolean).join(' ');
    q.body = md.write(md.read([around, q.body].filter(Boolean).join('\n\n')));
    const at = Math.min(...before.map((p) => order.indexOf(p.id)).filter((i) => i >= 0), order.length); order.splice(at, 0, q.id); book.order = order; saveBook(); A.touch(q); await A.open(q.id);
    const end = E.view.state.tr.insert(E.doc().content.size, md.schema.nodes.paragraph.create()); E.view.focus(); E.view.dispatch(end.setSelection(PM.TextSelection.atEnd(end.doc)));
  };
  function side() {
    const box = $('#margin'), p = sel && A.pages.get(sel); if (A.view !== 'map') return;
    if (!p) return box.replaceChildren(h('h2', null, 'The book'), h('p', { class: 'hint' }, 'Drag the ', h('b', null, 'gold dot'), ' under a card onto another card: the first then depends on the second.'), h('p', { class: 'hint' }, 'Click a line to put a question in between. Double-click a card to open it, or an empty place to add something.'), h('p', { class: 'hint' }, 'Dotted lines are links in your text.'),
      h('div', { class: 'row' }, h('button', { onclick: () => newAt(map.cam) }, '+ Page'), h('button', { onclick: () => question(map.cam) }, '+ Question'), h('button', { onclick: () => map.fit() }, 'See everything')));
    const q = p.type === 'question', title = h('textarea', { rows: 2, value: p.title, 'aria-label': q ? 'Question' : 'Title', onchange: (e) => { const t = e.target.value.replace(/\s+/g, ' ').trim(); if (t) { p.title = t; A.touch(p); if (A.page === p) $('#title').value = t; draw(); outline(); } } });
    const link = (id, drop) => h('li', null, h('button', { onclick: () => { sel = id; draw(); } }, A.pages.get(id).title), h('button', { title: 'Remove this line', 'aria-label': 'Remove this line', onclick: drop }, '×')), dep = p.needs.filter((n) => A.pages.has(n)), by = all().filter((x) => x.needs.includes(p.id));
    box.replaceChildren(h('h2', null, q ? 'Question' : 'Page'), title,
      q ? h('textarea', { rows: 6, class: 'thinking', placeholder: 'Your thinking so far…', value: md.plain(p.body), 'aria-label': 'Thinking so far', onchange: (e) => { const d = md.schema, ps = e.target.value.split(/\n\s*\n/).filter((t) => t.trim()).map((t) => d.nodes.paragraph.create({ id: md.newId() }, d.text(t.trim().replace(/\s*\n\s*/g, ' ')))); p.body = ps.length ? md.write(d.nodes.doc.create(null, ps)) : ''; A.touch(p); draw(); } })
        : h('label', { class: 'pickone' }, 'It is ', h('select', { onchange: (e) => { p.status = e.target.value; A.touch(p); draw(); outline(); } }, [['idea', 'an idea'], ['draft', 'a draft'], ['done', 'done']].map(([v, t]) => h('option', { value: v, selected: p.status === v }, t)))),
      h('div', { class: 'row' }, h('button', { class: 'main', onclick: () => (q ? A.write(p) : A.open(p.id)) }, q ? 'Write this' : 'Open'), h('button', { onclick: () => A.remove(p) }, 'Bin')),
      h('h3', null, 'Depends on'), h('ul', { class: 'links' }, dep.map((n) => link(n, () => { needs(p, p.needs.filter((x) => x !== n)); draw(); outline(); }))),
      h('button', { class: 'plus', onclick: async () => { const id = await W.pick('“' + W.clip(p.title, 40) + '” depends on…', 'Find a page or question', (t) => all().filter((x) => x !== p && !p.needs.includes(x.id) && x.title.toLowerCase().includes(t.toLowerCase())).map((x) => ({ label: x.title, sub: x.type, value: x.id }))); if (id) connect(p.id, id); } }, '+ Something else'),
      ...(by.length ? [h('h3', null, 'Needed by'), h('ul', { class: 'links' }, by.map((x) => link(x.id, () => { needs(x, x.needs.filter((n) => n !== p.id)); draw(); outline(); })))] : []));
  }
  const startMap = () => {
    map = A.map = new W.BookMap($('#map'));
    map.on = {
      view: () => { book.view = { x: Math.round(map.cam.x), y: Math.round(map.cam.y), k: +map.cam.k.toFixed(3) }; saveBook(); }, move: (n) => { book.places[n.id] = [n.x, n.y]; saveBook(); }, open: (id) => { const p = A.pages.get(id); if (p.type === 'page') A.open(id); }, connect,
      click: (id) => { sel = id; draw(); }, empty: (p) => { const [x, y] = map.screen(p), r = $('#map').getBoundingClientRect(); W.menu(r.left + x, r.top + y, null, [['New page here', () => newAt(p)], ['New question here', () => question(p)]]); },
      dangle: (id, p, e) => W.menu(e.clientX, e.clientY, '“' + W.clip(A.pages.get(id).title, 30) + '” depends on…', [['a new question', () => question(p, id)], ['a new page', () => newAt(p, id)]]),
      edge: (e, p, ev) => W.menu(ev.clientX, ev.clientY, map.words(e.a, e.b), [['Put a question in between…', () => between(e, p)], ['Turn it around', () => { const a = A.pages.get(e.a), b = A.pages.get(e.b); needs(a, a.needs.filter((n) => n !== e.b)); needs(b, [...b.needs, e.a]); draw(); outline(); }], ['Remove the line', () => { const a = A.pages.get(e.a), was = [...a.needs]; needs(a, a.needs.filter((n) => n !== e.b)); draw(); outline(); W.toast('Line removed.', 'Undo', () => { needs(a, was); draw(); outline(); }); }]]),
    };
  };

  /* ---- the window ---- */
  const count = () => { let n = 0; if (A.page) E.doc().forEach((b) => { n += (b.textBetween(0, b.content.size, ' ', (l) => (l.type.name === 'break' ? ' ' : '')).match(/[\p{L}\p{N}][\p{L}\p{N}’'-]*/gu) || []).length; }); $('#words').textContent = A.view === 'page' && A.page ? W.count(n, 'word') : ''; };
  function show(view) {
    const first = !map && view === 'map'; A.view = view; document.body.dataset.view = view; fresh();
    if (first) startMap(); if (view === 'map') { map.size(); draw(); if (first) { if (book.view) { map.cam = { ...book.view }; map.draw(); } else map.fit(); } } else { W.margin.draw(); W.thoughts.draw(); } chrome(); outline(); count();
  }
  const chrome = (A.chrome = () => {
    for (const v of ['page', 'map']) $('#go-' + v).setAttribute('aria-pressed', String(A.view === v)); $('#go-page').disabled = !A.page;
    const s = W.ai.state(), b = $('#ai'); b.textContent = 'AI: ' + s; b.setAttribute('aria-pressed', String(s !== 'off')); b.title = s === 'off' ? 'Let an AI in another window read this page, and only this page' : 'Stop sharing this page'; b.disabled = !A.page || A.view !== 'page';
    $('#sound').textContent = 'Sound: ' + (W.type.sound ? 'on' : 'off'); $('#book-name').textContent = book.title || S.name; document.title = (A.view === 'page' && A.page ? A.page.title + ' — ' : '') + (book.title || S.name || 'Writing Interface');
  });
  A.toggleAI = () => W.ai.set(W.ai.on || !A.page ? null : A.page.id);
  const side0 = (c) => document.body.classList.toggle(c);

  let block = null, nth = -1;
  E.onChange = () => { if (!A.page) return; A.touch(A.page); clearTimeout(logTimer); logTimer = setTimeout(A.log, 3000); W.ai.changed(); W.thoughts.changed(); clearTimeout(E.t); E.t = setTimeout(() => { outline(); count(); }, 400); };
  E.onMove = () => { const b = E.block(), id = b && b.attrs.id; if (id === block) { if (W.margin.tab !== 'versions' || W.margin.unit !== 'sentence') return; const s = E.sentence(), k = s ? s.i : -1; if (k !== nth) { nth = k; W.margin.draw(); } return; } nth = -1; block = id; if (logTimer) A.log(); if (W.margin.tab === 'versions') W.margin.draw(); };

  /* Other programs may change the pages too. A page you are in the middle of changing is not touched. */
  async function follow() {
    if (!document.hidden && S.root && !S.failed) await S.turn(async () => {
      let any = false;
      for (const x of await S.outside(all())) {
        const p = A.pages.get(x.id); if (dirty.has(x.id)) continue;
        if (p) { Object.assign(p, x); if (A.page === p) { $('#title').value = p.title; if (md.write(E.doc()) !== p.body) E.load(p); } } else { A.pages.set(x.id, x); used.add(x.id); } any = true;
      }
      if (any) { draw(); outline(); chrome(); }
      if (await W.sources.look()) A.sourced();
    });
    setTimeout(follow, 2500);
  }

  async function begin(root, kind) {
    S.open(root, kind); let got; try { got = await S.load(); } catch (e) { return W.toast('This folder cannot be opened: ' + e.message); }
    if (kind === 'folder') S.remember(root); A.pages = new Map(got.pages.map((p) => [p.id, p])); used = got.used; const b = got.book || {};
    book.id = typeof b.id === 'string' ? b.id : W.rand(8); if (!b.id) saveBook(); book.title = typeof b.title === 'string' ? b.title : ''; book.order = Array.isArray(b.order) ? b.order : []; book.places = b.places && typeof b.places === 'object' ? b.places : {}; book.view = b.view && Number.isFinite(b.view.k) ? b.view : null;
    W.face.use(b); $('#welcome').hidden = true; $('#app').hidden = false; W.ai.wipe();                    // a copy left when the window was closed
    await W.sources.open();
    let last = null; try { last = localStorage.getItem('writing-interface-page'); } catch (e) { /* none */ }
    const open = A.pages.has(last) && A.pages.get(last).type === 'page' ? last : listed()[0];
    if (open) await A.open(open); else { show('map'); if (!A.pages.size) A.newPage(); } if (kind === 'browser' && navigator.storage.persist) navigator.storage.persist();
    await W.timer.open(); A.ready = true; setTimeout(follow, 2500);
  }

  E.start($('#text')); W.update.start();
  $('#go-page').onclick = () => A.page && show('page'); $('#go-map').onclick = () => { if (logTimer) A.log(); show('map'); };
  $('#ai').onclick = A.toggleAI; $('#sound').onclick = () => { W.type.setSound(!W.type.sound); chrome(); if (W.type.sound) W.type.play('key'); }; $('#show-book').onclick = () => side0('no-book'); $('#show-margin').onclick = () => side0('no-margin'); $('#export').onclick = (e) => { const r = e.target.getBoundingClientRect(), page = A.view === 'page' && A.page; W.menu(r.left, r.bottom + 6, '', [['The whole book, for Word', () => A.word()], page && ['This page, for Word', () => A.word(page)], page && ['Print this page, or save as PDF', () => print()]]); };
  $('#type').onmousedown = (e) => e.preventDefault(); $('#type').onclick = (e) => { const r = e.target.getBoundingClientRect(); W.face.menu(r.left, r.bottom + 6); };
  $('#share').onclick = (e) => { const r = e.target.getBoundingClientRect(); W.menu(r.left, r.bottom + 6, '', [['A reading copy to send…', A.reading], ['Bring in a reader’s comments…', A.bringComments]]); };
  $('#book-name').onclick = async () => { const t = await W.ask('What is the book called?', { value: book.title || S.name }); if (t) { book.title = t; saveBook(); chrome(); } };
  for (const b of document.querySelectorAll('[data-do]')) { b.onmousedown = (e) => e.preventDefault(); b.onclick = () => E.commands[b.dataset.do](); if (b.dataset.key) b.title += ' (' + E.keyName(b.dataset.key) + ')'; }
  const title = $('#title'); title.oninput = () => { if (!A.page) return; A.page.title = title.value.trim() || 'Untitled'; A.touch(A.page); outline(); chrome(); W.ai.changed(); };
  title.onkeydown = (e) => { W.type.heard(e); if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); E.view.focus(); E.view.dispatch(E.view.state.tr.setSelection(PM.TextSelection.atStart(E.doc()))); } };
  $('#desk').addEventListener('pointerdown', (e) => { if (e.target.id === 'desk' || e.target.id === 'paper') { e.preventDefault(); E.view.focus(); const tr = E.view.state.tr; E.view.dispatch(tr.setSelection(PM.TextSelection.atEnd(tr.doc))); } });
  document.addEventListener('keydown', (e) => { if (!e.defaultPrevented && A.view === 'page' && A.page && e.key === 'Enter' && e.shiftKey && (e.ctrlKey || e.metaKey)) { e.preventDefault(); W.margin.newTodo(); } });
  addEventListener('beforeunload', (e) => { if (dirty.size || W.thoughts.dirty) { A.keep(); e.preventDefault(); } }); document.addEventListener('visibilitychange', () => { if (document.hidden && A.page) { W.thoughts.keep(); if (logTimer) A.log(); if (dirty.size) A.save(); } });
  if (innerWidth < 1000) document.body.classList.add('no-book', 'no-margin');

  (async () => {
    const last = S.canPick() && (await S.recall()), again = $('#w-again');
    if (last) { again.hidden = false; again.textContent = 'Go on with “' + last.name + '”'; again.onclick = async () => { if ((await last.requestPermission({ mode: 'readwrite' })) === 'granted') begin(last, 'folder'); }; again.classList.add('main'); $('#w-folder').classList.remove('main'); }
    $('#w-folder').disabled = !S.canPick(); $('#w-browser').hidden = location.protocol === 'file:';   // browsers give a page opened as a file no storage of its own
    $('#w-note').hidden = S.canPick();
    $('#w-folder').onclick = async () => { let d; try { d = await S.pick(); } catch (e) { if (e.name !== 'AbortError') W.toast(e.message); return; } begin(d, 'folder'); };
    $('#w-browser').onclick = async () => { try { begin(await S.browser(), 'browser'); } catch (e) { W.toast('This browser cannot store a book for a page opened this way: ' + e.message); } };
  })();
})(window.W);
