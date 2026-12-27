/* Writing Interface — the margin: comments, the to-do list and earlier versions of a sentence or paragraph.
   One item: { id, kind, text, at (paragraph), about (words), suggest, by, t, state: open | todo | done | gone }. */
(function (W) {
  const { h } = W, A = (W.margin = { page: null, items: [], tab: 'comments', on: null, q: '', kind: '', near: null }), path = (id) => 'margin/' + id + '.json';
  const KIND = (A.KIND = { question: 'Question', grammar: 'Correction', reading: 'Further reading', missing: 'Not considered', check: 'To check', todo: 'To do', thinking: 'On your thinking' });
  A.read = async (id) => { const t = await W.store.text(path(id)); try { const j = JSON.parse(t || '[]'); return Array.isArray(j) ? j : []; } catch (e) { await W.store.write('conflicts/margin-' + id + '.json', t); return []; } };
  const save = () => { const id = A.page, text = JSON.stringify(A.items, null, 1); return W.store.turn(() => W.store.write(path(id), text)); };
  A.open = (id, items) => { A.page = id; A.items = items; A.on = null; A.draw(); };
  const changed = () => { save(); A.draw(); W.ai.said(); };
  A.add = (items) => { A.items.push(...items); const p = save(); A.draw(); return p; };
  const set = (c, state) => { const was = c.state; c.state = state; changed(); return () => { c.state = was; changed(); }; };

  A.show = (id) => { const c = A.items.find((x) => x.id === id); if (!c) return; A.on = id; A.go(c.state === 'todo' || c.state === 'done' ? 'todo' : 'comments'); document.body.classList.remove('no-margin'); const el = W.$('#margin [data-item="' + id + '"]'); if (el) el.scrollIntoView({ block: 'nearest' }); };
  A.go = (tab) => { if (A.tab !== tab) { A.q = ''; A.near = null; } A.tab = tab; A.draw(); };
  A.newTodo = () => { document.body.classList.remove('no-margin'); A.go('todo'); W.$('#new-todo').focus(); };
  const visit = (c) => { A.on = c.id; A.draw(); if (!W.editor.goTo(c.at, c.about)) W.toast('That paragraph is no longer there.'); };
  const accept = (c) => { const why = W.editor.replace(c.at, c.about, c.suggest); if (why) return W.toast(why); set(c, 'gone'); };

  const place = () => { const m = new Map(); W.editor.doc().forEach((b, pos) => m.set(b.attrs.id, pos)); return (c) => (m.has(c.at) ? m.get(c.at) : 1e9); };
  const who = (c) => (c.by && c.by !== 'me' ? c.by.replace(/^(ai|reader):/, '').replace(/^./, (x) => x.toUpperCase()) : null);
  const card = (c) => h('article', { class: 'slip ' + c.kind + (A.on === c.id ? ' on' : ''), 'data-item': c.id },
    h('header', null, KIND[c.kind] || 'Comment', who(c) && h('i', null, ' — ' + who(c))),
    c.thought && h('button', { class: 'about', title: 'Show the thought', onclick: () => W.thoughts.show(c.thought) }, W.clip((W.thoughts.items.find((x) => x.id === c.thought) || { text: 'a thought since removed' }).text, 90)),
    c.about && h('button', { class: 'about', title: 'Show it in the text', onclick: () => visit(c) }, '“' + W.clip(c.about, 90) + '”'),
    c.suggest != null && h('p', { class: 'suggest' }, '→ ' + (c.suggest || '(leave it out)')), c.text && h('p', null, c.text),
    h('footer', null, c.suggest != null && c.about && h('button', { class: 'main', onclick: () => accept(c) }, 'Accept'), !c.about && !c.thought && c.at && h('button', { onclick: () => visit(c) }, 'Show'), h('button', { onclick: () => { set(c, 'todo'); W.toast('On the to-do list.'); } }, 'To do'), h('button', { onclick: () => W.toast('Dismissed.', 'Undo', set(c, 'gone')) }, 'Dismiss')));
  const task = (c) => h('li', { class: c.state + (A.on === c.id ? ' on' : ''), 'data-item': c.id }, h('label', null, h('input', { type: 'checkbox', checked: c.state === 'done', onchange: (e) => set(c, e.target.checked ? 'done' : 'todo') }), h('span', null, c.kind !== 'todo' && h('b', null, (KIND[c.kind] || 'Comment') + ': '), c.text || (c.about && c.about + (c.suggest ? ' → ' + c.suggest : '')))),
    h('footer', null, who(c) && h('i', null, who(c)), c.at && h('button', { onclick: () => visit(c) }, 'Show'), h('button', { onclick: () => W.toast('Removed.', 'Undo', set(c, 'gone')) }, 'Remove')));

  const when = (t) => { const d = new Date(t), today = new Date().toDateString() === d.toDateString(); return (today ? 'today' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })) + ', ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }); };
  /* An earlier version; the words that are not in it now are marked. */
  const version = (v, live, back) => { const read = (t) => W.sources.show(W.md.plain(t), true); return h('article', { class: 'slip version' }, h('header', null, when(v.t)), h('p', null, live && v.text !== live ? W.sentences.diff(read(v.text), read(live)).map(([t, d]) => (d ? h('mark', null, t) : t)) : read(v.text)), h('footer', null, back ? h('button', { onmousedown: (e) => e.preventDefault(), onclick: () => { const why = back(); if (why) return W.toast(why); W.app.keep(); } }, 'Put this back') : h('i', null, 'as it is now'))); };
  try { A.unit = localStorage.getItem('writing-interface-versions') === 'paragraph' ? 'paragraph' : 'sentence'; } catch (e) { A.unit = 'sentence'; }
  const unit = (u) => { A.unit = u; try { localStorage.setItem('writing-interface-versions', u); } catch (e) { /* for this time only, then */ } A.draw(); };
  function versions() {
    const E = W.editor, book = W.history.of(A.page), choose = h('div', { class: 'units', role: 'group', 'aria-label': 'Versions of' }, ['sentence', 'paragraph'].map((u) => h('button', { 'aria-pressed': String(A.unit === u), onmousedown: (e) => e.preventDefault(), onclick: () => unit(u) }, u === 'sentence' ? 'Sentence' : 'Paragraph')));
    const seal = book && h('p', { class: 'hint seal' + (book.broken ? ' bad' : '') }, book.broken ? 'The history file was altered outside this app, from entry ' + book.broken + ' on.' : W.count(book.list.length, 'change') + ' recorded. The record is unbroken.');
    if (A.unit === 'sentence') {
      const at = E.sentence(), blocks = W.md.blocks(E.doc()).map((b) => ({ id: b.id, text: b.text })), list = at ? W.sentences.versions(A.page, blocks, at.id, at.i) : [], gone = at ? W.sentences.removed(A.page, blocks, at.id) : [];
      return [choose, h('p', { class: 'hint' }, list.length > 1 ? W.count(list.length, 'version') + ' of the sentence you are in. Putting one back changes nothing else.' : at ? 'This sentence has no earlier versions yet. Click another to see its own.' : 'Click a sentence to see what it was before.'),
        list.map((v, k) => version(v, at.text, k ? () => E.putSentence(at, v.text) : null)), gone.length ? [h('h3', null, 'Sentences taken out here'), gone.slice(0, 40).map((g) => version(g, null, () => E.putSentence(at, g.text, g)))] : null, seal];
    }
    const b = E.block(), id = b && b.attrs.id, text = b ? W.md.block(b) : '', list = id ? W.history.versions(A.page, id) : [], gone = W.history.removed(A.page), back = (k, t) => () => { E.putBack(k, t); };
    return [choose, h('p', { class: 'hint' }, list.length ? W.count(list.length, 'version') + ' of the paragraph you are in. Putting one back changes nothing else.' : 'This paragraph has no earlier versions yet. Click another paragraph to see its own.'),
      list.map((v) => version(v, text, v.text === text ? null : back(id, v.text))), gone.length ? [h('h3', null, 'Paragraphs taken out'), gone.slice(0, 40).map((g) => version(g, null, back(g.id, g.text)))] : null, seal];
  }

  /* ---- notes and sources ---- */
  const X = W.sources, calm = (e) => e.preventDefault();                      // so that the cursor stays where it is
  const find = (id, hint) => h('input', { id, type: 'text', placeholder: hint, 'aria-label': hint, value: A.q, oninput: (e) => { A.q = e.target.value; A.near = null; A.draw(); } });
  const linkState = (what, words) => { const l = X.links[what], on = l && l.on; return h('p', { class: 'hint' }, on ? words + ' is followed: changes there appear here. ' : l ? 'The browser asks again after a restart before ' + words + ' may be read. ' : words + ' was read once. ', !on && h('button', { onclick: () => X.again(what) }, l ? 'Follow it again' : 'Choose it again'), on ? '' : ' ', h('button', { onclick: () => X.forget(what) }, 'Disconnect')); };
  const LABEL = { quote: 'Quote', fact: 'Fact', observation: 'Observation', note: 'Note', question: 'Question', connection: 'Connection', hub: 'Hub' }, kindOf = (e) => (e.type === 'note' ? e.kind || 'note' : e.type), words = (e) => (e.type === 'note' ? e.body : [e.title, e.body].filter(Boolean).join('\n\n')) || (e.members || []).map((m) => X.entity(m)).filter(Boolean).map((m) => W.clip(m.title || m.body, 40)).join(' + ');
  const noteCard = (e) => { const keys = X.keys(words(e)); return h('article', { class: 'slip note', 'data-note': e.id }, h('header', null, LABEL[kindOf(e)] || 'Note', /^ai/.test(e.author || '') && h('i', null, ' — by an AI')), h('p', null, W.clip(X.show(words(e), true), 420)),
    h('footer', null, h('button', { class: 'main', title: 'Put it in your page, after this paragraph', onmousedown: calm, onclick: () => W.editor.insert(words(e), e.kind === 'quote') }, 'Insert'), keys.length ? h('button', { title: 'Cite its source where the cursor is', onmousedown: calm, onclick: () => W.editor.cite(((/\[([^\[\]]*@[^\[\]]+)\]/.exec(words(e)) || [])[1] || X.mark(keys[0])).trim()) }, 'Cite') : null, e.type === 'question' && h('button', { title: 'Put this question on the map of the book', onclick: () => W.app.bringQuestion(e.title || W.clip(e.body, 90), e.title ? e.body : '') }, 'To map'), X.around(e.id).length ? h('button', { onclick: () => { A.near = e.id; A.draw(); } }, 'Connected') : null)); };
  function notes() {
    if (!X.brain) return [h('p', { class: 'hint' }, 'Your notes, quotes and questions from Second Brain can stand here while you write.'), h('div', { class: 'row' }, h('button', { class: 'main', onclick: () => X.connect('brain') }, 'Connect Second Brain…')), h('p', { class: 'hint' }, 'Choose the file ', h('b', null, 'backup.json'), ' in its folder. It is only read, never changed. A copy is kept in this book.')];
    const all = X.brain.entities.filter((e) => e.type !== 'source' && e.type !== 'project'), groups = X.brain.entities.filter((e) => (e.type === 'hub' || e.type === 'project') && e.title), near = A.near && X.entity(A.near), cited = new Set(W.editor.cited());
    let list = near ? X.around(A.near) : all; const g = A.kind.startsWith('in:') && X.entity(A.kind.slice(3));
    if (!near) { if (g) list = list.filter((e) => (g.members || []).includes(e.id)); else if (A.kind) list = list.filter((e) => kindOf(e) === A.kind); const q = A.q.toLowerCase().split(/\s+/).filter(Boolean); if (q.length) list = list.filter((e) => { const t = (words(e) + ' ' + X.show(words(e)) + ' ' + X.keys(words(e)).join(' ')).toLowerCase(); return q.every((w) => t.includes(w)); }); }
    const mine = new Set(list.filter((e) => X.keys(words(e)).some((k) => cited.has(k))).map((e) => e.id)); list = [...list].sort((a, b) => mine.has(b.id) - mine.has(a.id) || String(b.modified || '').localeCompare(String(a.modified || '')));
    return [near ? [h('button', { class: 'plus', onclick: () => { A.near = null; A.draw(); } }, '← All notes'), noteCard(near), h('h3', null, 'Connected to it')]
      : [find('find-note', 'Search your notes'), h('select', { id: 'note-kind', 'aria-label': 'Which notes', onchange: (e) => { A.kind = e.target.value; A.draw(); } }, h('option', { value: '' }, 'Everything'), ['quote', 'fact', 'observation', 'question', 'connection', 'hub'].map((k) => h('option', { value: k, selected: A.kind === k }, LABEL[k] + 's')), groups.length ? h('optgroup', { label: 'Hubs and projects' }, groups.map((x) => h('option', { value: 'in:' + x.id, selected: A.kind === 'in:' + x.id }, W.clip(x.title, 30)))) : null), mine.size && !A.q ? h('p', { class: 'hint' }, 'First, what cites the same works as this page.') : null],
      list.slice(0, 50).map(noteCard), !list.length && h('p', { class: 'hint' }, 'Nothing found.'), list.length > 50 && h('p', { class: 'hint' }, W.count(list.length - 50, 'more', 'more') + '. Search to narrow it down.'), linkState('brain', 'Second Brain')];
  }
  const copy = (keys) => async () => { const t = X.list(keys).map((r) => r.line).join('\n'); try { await navigator.clipboard.writeText(t); W.toast('Copied.'); } catch (e) { W.toast('The browser did not allow copying.'); } };
  function sources() {
    const cited = W.editor.cited(), missing = cited.filter((k) => !X.by.has(k)), found = X.search(A.q), book = W.app.citedInBook(), here = new Set(cited), list = [...found].sort((a, b) => here.has(b[0]) - here.has(a[0]));
    const link = (k, s) => { const u = X.zoteroLink(s); return u && h('a', { href: u, title: 'Show it in Zotero' }, 'Zotero'); };
    const guide = h('details', { class: 'hint', open: !X.by.size }, h('summary', null, 'Connect Zotero'), h('ol', null, h('li', null, 'In Zotero, install the free plug-in Better BibTeX. (Without it, export again by hand when something changes.)'), h('li', null, 'Right-click your library, Export Library…, format ', h('b', null, 'Better CSL JSON'), ', tick ', h('b', null, 'Keep updated'), '. Save it anywhere.'), h('li', null, 'Choose that file here.')), h('div', { class: 'row' }, h('button', { class: 'main', onclick: () => X.connect('zotero') }, 'Choose the file…')));
    return [missing.length ? h('p', { class: 'bad hint' }, 'Cited here, but not in your bibliography: ' + missing.join(', ') + '.') : null, X.by.size ? find('find-source', 'Search ' + W.count(X.by.size, 'source')) : h('p', { class: 'hint' }, 'No sources yet. They come from Zotero' + (X.brain ? '.' : ', or with your Second Brain (see Notes).')),
      list.slice(0, 50).map(([k, s]) => h('article', { class: 'slip source' }, h('header', null, X.short(s), here.has(k) && h('i', null, ' — cited here')), h('p', null, X.line(s)), h('footer', null, h('button', { class: 'main', onmousedown: calm, onclick: async () => { const box = W.editor.inNote(), at = await W.ask('Cite ' + X.short(s), { placeholder: 'Page, if any: 81', ok: 'Cite', empty: true }); if (at !== null) W.editor.cite(X.mark(k, at), box); } }, 'Cite'), link(k, s)))),
      list.length > 50 && h('p', { class: 'hint' }, W.count(list.length - 50, 'more', 'more') + '. Search to narrow it down.'), book.length ? h('p', { class: 'hint' }, 'References: ', h('button', { onclick: copy(cited) }, 'copy this page’s'), ' or ', h('button', { onclick: copy(book) }, 'the whole book’s'), '.') : null, X.has('zotero') ? linkState('zotero', 'Zotero') : null, guide];
  }

  A.draw = () => {
    if (!A.page || W.app.view !== 'page') return; const box = W.$('#margin'), at = place(), open = A.items.filter((c) => c.state === 'open').sort((a, b) => at(a) - at(b)), tasks = A.items.filter((c) => c.state === 'todo' || c.state === 'done').sort((a, b) => (a.state === 'done') - (b.state === 'done'));
    const tab = (id, label) => h('button', { role: 'tab', 'aria-selected': String(A.tab === id), onclick: () => A.go(id) }, label), old = W.$('#new-todo'), act = document.activeElement, focus = act && act.id && box.contains(act) ? { id: act.id, a: act.selectionStart, b: act.selectionEnd } : null, draft = old ? old.value : '';
    const body = A.tab === 'notes' ? notes() : A.tab === 'sources' ? sources() : A.tab === 'versions' ? versions() : A.tab === 'todo'
      ? [h('form', { onsubmit: (e) => { e.preventDefault(); const i = W.$('#new-todo'), t = i.value.trim(), b = W.editor.block(); if (!t) return; i.value = ''; A.add([{ id: W.rand(6), kind: 'todo', text: t, at: b && b.attrs.id, by: 'me', t: new Date().toISOString(), state: 'todo' }]); W.$('#new-todo').focus(); } }, h('input', { id: 'new-todo', type: 'text', placeholder: 'Something to do…', 'aria-label': 'New to-do item', value: draft, onkeydown: (e) => { if (e.key === 'Escape') W.editor.view.focus(); } })),
        h('ul', { class: 'tasks' }, tasks.map(task)), !tasks.length && h('p', { class: 'hint' }, 'Nothing to do on this page. ' + W.editor.keyName('Mod-Shift-Enter') + ' adds something while you write.')]
      : [W.ai.panel(), open.map(card), !open.length && h('p', { class: 'hint' }, W.ai.on ? 'Comments appear here.' : 'No comments.')];
    const top = box.scrollTop, left = tasks.filter((c) => c.state === 'todo').length;
    box.replaceChildren(h('nav', { role: 'tablist' }, tab('comments', 'Comments' + (open.length ? ' ' + open.length : '')), tab('todo', 'To do' + (left ? ' ' + left : '')), tab('versions', 'Versions'), tab('notes', 'Notes'), tab('sources', 'Sources')), ...[body].flat(9).filter(Boolean)); box.scrollTop = top;
    if (focus) { const el = document.getElementById(focus.id); if (el) { el.focus(); if (focus.a != null && el.setSelectionRange) el.setSelectionRange(focus.a, focus.b); } }
    W.editor.point(A.tab === 'versions' && A.unit === 'sentence' ? W.editor.sentence() : null);
    W.editor.underline(open.filter((c) => c.about).map((c) => ({ ...c, on: c.id === A.on })));
  };
})(window.W);
