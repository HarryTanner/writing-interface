/* Writing Interface — the margin: comments, the to-do list and earlier versions of a paragraph.
   One item: { id, kind, text, at (paragraph), about (words), suggest, by, t, state: open | todo | done | gone }. */
(function (W) {
  const { h } = W, A = (W.margin = { page: null, items: [], tab: 'comments', on: null }), path = (id) => 'margin/' + id + '.json';
  const KIND = (A.KIND = { question: 'Question', grammar: 'Correction', reading: 'Further reading', missing: 'Not considered', check: 'To check', todo: 'To do' });
  A.read = async (id) => { const t = await W.store.text(path(id)); try { const j = JSON.parse(t || '[]'); return Array.isArray(j) ? j : []; } catch (e) { await W.store.write('conflicts/margin-' + id + '.json', t); return []; } };
  const save = () => { const id = A.page, text = JSON.stringify(A.items, null, 1); return W.store.turn(() => W.store.write(path(id), text)); };
  A.open = (id, items) => { A.page = id; A.items = items; A.on = null; A.draw(); };
  const changed = () => { save(); A.draw(); W.ai.said(); };
  A.add = (items) => { A.items.push(...items); const p = save(); A.draw(); return p; };
  const set = (c, state) => { const was = c.state; c.state = state; changed(); return () => { c.state = was; changed(); }; };

  A.show = (id) => { const c = A.items.find((x) => x.id === id); if (!c) return; A.on = id; A.go(c.state === 'todo' || c.state === 'done' ? 'todo' : 'comments'); document.body.classList.remove('no-margin'); const el = W.$('#margin [data-item="' + id + '"]'); if (el) el.scrollIntoView({ block: 'nearest' }); };
  A.go = (tab) => { A.tab = tab; A.draw(); };
  A.newTodo = () => { document.body.classList.remove('no-margin'); A.go('todo'); W.$('#new-todo').focus(); };
  const visit = (c) => { A.on = c.id; A.draw(); if (!W.editor.goTo(c.at, c.about)) W.toast('That paragraph is no longer there.'); };
  const accept = (c) => { const why = W.editor.replace(c.at, c.about, c.suggest); if (why) return W.toast(why); set(c, 'gone'); };

  const place = () => { const m = new Map(); W.editor.doc().forEach((b, pos) => m.set(b.attrs.id, pos)); return (c) => (m.has(c.at) ? m.get(c.at) : 1e9); };
  const who = (c) => (c.by && c.by !== 'me' ? c.by.replace(/^ai:/, '').replace(/^./, (x) => x.toUpperCase()) : null);
  const card = (c) => h('article', { class: 'slip ' + c.kind + (A.on === c.id ? ' on' : ''), 'data-item': c.id },
    h('header', null, KIND[c.kind] || 'Comment', who(c) && h('i', null, ' — ' + who(c))),
    c.about && h('button', { class: 'about', title: 'Show it in the text', onclick: () => visit(c) }, '“' + W.clip(c.about, 90) + '”'),
    c.suggest != null && h('p', { class: 'suggest' }, '→ ' + (c.suggest || '(leave it out)')), c.text && h('p', null, c.text),
    h('footer', null, c.suggest != null && c.about && h('button', { class: 'main', onclick: () => accept(c) }, 'Accept'), !c.about && c.at && h('button', { onclick: () => visit(c) }, 'Show'), h('button', { onclick: () => { set(c, 'todo'); W.toast('On the to-do list.'); } }, 'To do'), h('button', { onclick: () => W.toast('Dismissed.', 'Undo', set(c, 'gone')) }, 'Dismiss')));
  const task = (c) => h('li', { class: c.state + (A.on === c.id ? ' on' : ''), 'data-item': c.id }, h('label', null, h('input', { type: 'checkbox', checked: c.state === 'done', onchange: (e) => set(c, e.target.checked ? 'done' : 'todo') }), h('span', null, c.kind !== 'todo' && h('b', null, (KIND[c.kind] || 'Comment') + ': '), c.text || (c.about && c.about + (c.suggest ? ' → ' + c.suggest : '')))),
    h('footer', null, who(c) && h('i', null, who(c)), c.at && h('button', { onclick: () => visit(c) }, 'Show'), h('button', { onclick: () => W.toast('Removed.', 'Undo', set(c, 'gone')) }, 'Remove')));

  const when = (t) => { const d = new Date(t), today = new Date().toDateString() === d.toDateString(); return (today ? 'today' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })) + ', ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }); };
  const version = (id, v, now) => h('article', { class: 'slip version' }, h('header', null, when(v.t)), h('p', null, W.md.plain(v.text)), h('footer', null, now ? h('i', null, 'as it is now') : h('button', { onclick: () => { W.editor.putBack(id, v.text); W.app.keep(); } }, 'Put this back')));
  function versions() {
    const b = W.editor.block(), id = b && b.attrs.id, book = W.history.of(A.page), text = b ? W.md.block(b) : '';
    const list = id ? W.history.versions(A.page, id) : [], gone = W.history.removed(A.page);
    return [h('p', { class: 'hint' }, list.length ? W.count(list.length, 'version') + ' of the paragraph you are in. Putting one back changes nothing else.' : 'This paragraph has no earlier versions yet. Click another paragraph to see its own.'),
      list.map((v) => version(id, v, v.text === text)), gone.length ? [h('h3', null, 'Paragraphs taken out'), gone.slice(0, 40).map((g) => version(g.id, g))] : null,
      book && h('p', { class: 'hint seal' + (book.broken ? ' bad' : '') }, book.broken ? 'The history file was altered outside this app, from entry ' + book.broken + ' on.' : W.count(book.list.length, 'change') + ' recorded. The record is unbroken.')];
  }

  A.draw = () => {
    if (!A.page || W.app.view !== 'page') return; const box = W.$('#margin'), at = place(), open = A.items.filter((c) => c.state === 'open').sort((a, b) => at(a) - at(b)), tasks = A.items.filter((c) => c.state === 'todo' || c.state === 'done').sort((a, b) => (a.state === 'done') - (b.state === 'done'));
    const tab = (id, label) => h('button', { role: 'tab', 'aria-selected': String(A.tab === id), onclick: () => A.go(id) }, label), old = W.$('#new-todo'), typing = old && document.activeElement === old, draft = old ? old.value : '';
    const body = A.tab === 'versions' ? versions() : A.tab === 'todo'
      ? [h('form', { onsubmit: (e) => { e.preventDefault(); const i = W.$('#new-todo'), t = i.value.trim(), b = W.editor.block(); if (!t) return; i.value = ''; A.add([{ id: W.rand(6), kind: 'todo', text: t, at: b && b.attrs.id, by: 'me', t: new Date().toISOString(), state: 'todo' }]); W.$('#new-todo').focus(); } }, h('input', { id: 'new-todo', type: 'text', placeholder: 'Something to do…', 'aria-label': 'New to-do item', value: draft, onkeydown: (e) => { if (e.key === 'Escape') W.editor.view.focus(); } })),
        h('ul', { class: 'tasks' }, tasks.map(task)), !tasks.length && h('p', { class: 'hint' }, 'Nothing to do on this page. ' + W.editor.keyName('Mod-Shift-Enter') + ' adds something while you write.')]
      : [W.ai.panel(), open.map(card), !open.length && h('p', { class: 'hint' }, W.ai.on ? 'Comments appear here.' : 'No comments.')];
    const top = box.scrollTop, left = tasks.filter((c) => c.state === 'todo').length;
    box.replaceChildren(h('nav', { role: 'tablist' }, tab('comments', 'Comments' + (open.length ? ' ' + open.length : '')), tab('todo', 'To do' + (left ? ' ' + left : '')), tab('versions', 'Versions')), ...[body].flat(9).filter(Boolean)); box.scrollTop = top;
    if (typing) W.$('#new-todo').focus();
    W.editor.underline(open.filter((c) => c.about).map((c) => ({ ...c, on: c.id === A.on })));
  };
})(window.W);
