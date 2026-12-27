/* Writing Interface — the page you write on. */
(function (W) {
  const { md } = W, S = md.schema, N = S.nodes, M = S.marks, E = (W.editor = { view: null, page: null, onChange: () => {}, onMove: () => {}, onLink: () => {} });
  const { EditorState, EditorView, Plugin, PluginKey, TextSelection, Decoration, DecorationSet, keymap } = PM, MAC = /Mac|iP(hone|ad)/.test(navigator.platform);
  E.keyName = (k) => (MAC ? k.replace('Mod-', '⌘').replace('Alt-', '⌥').replace('Shift-', '⇧') : k.replace('Mod', 'Ctrl')).replace(/-/g, MAC ? '' : '+').toUpperCase().replace('CTRL', 'Ctrl').replace('ALT', 'Alt').replace('SHIFT', 'Shift').replace('ENTER', 'Enter');

  /* Every block keeps an id of its own. When one is split or copied, the longer part, else the first, keeps the old one. */
  const ids = new Plugin({ appendTransaction: (trs, old, state) => {
    if (!trs.some((t) => t.docChanged)) return null;
    const best = new Map(); let tr = null;
    state.doc.forEach((b, pos) => { const id = b.attrs.id; if (!id) return; const p = best.get(id); if (!p || (!p.size && b.content.size)) best.set(id, { pos, size: b.content.size }); });
    state.doc.forEach((b, pos) => { if (!b.attrs.id || best.get(b.attrs.id).pos !== pos) { tr = tr || state.tr; tr.setNodeMarkup(pos, null, { ...b.attrs, id: md.newId() }); } });
    return tr;
  } });

  /* Words a comment is about are underlined, as with a pencil. */
  const pencil = new PluginKey('pencil');
  const pencils = new Plugin({ key: pencil, state: { init: () => DecorationSet.empty, apply: (tr, set) => tr.getMeta(pencil) || set.map(tr.mapping, tr.doc) }, props: { decorations: (s) => pencil.getState(s) } });
  E.underline = (list) => {
    if (!E.view) return; const d = E.view.state.doc;
    const marks = list.map((c) => { const r = E.find(c.at, c.about); return r && r.to > r.from ? Decoration.inline(r.from, r.to, { class: 'pencil' + (c.on ? ' on' : ''), 'data-comment': c.id }) : null; }).filter(Boolean);
    E.view.dispatch(E.view.state.tr.setMeta(pencil, DecorationSet.create(d, marks)).setMeta('addToHistory', false));
  };

  /* Where some words stand: first in the block they were said to be in, else anywhere. */
  E.find = (id, words) => {
    const doc = E.view.state.doc; let home = null, hit = null;
    const plain = words ? md.parseInline(words).filter((n) => n.isText).map((n) => n.text).join('') : '';
    const look = (b, pos) => {
      let text = ''; const at = [];
      b.descendants((n, p) => { if (n.isText) for (let i = 0; i < n.text.length; i++) { text += n.text[i]; at.push(pos + 1 + p + i); } else if (n.type === N.break) { text += ' '; at.push(pos + 1 + p); } });
      const i = plain ? text.indexOf(plain) : -1; return i < 0 ? null : { from: at[i], to: at[i + plain.length - 1] + 1, pos };
    };
    doc.forEach((b, pos) => { if (b.attrs.id === id) { home = { from: pos + 1, to: pos + 1, pos }; hit = look(b, pos); } });
    if (!hit && plain) doc.forEach((b, pos) => { hit = hit || look(b, pos); });
    return hit || home;
  };

  const heading = (level) => (state, dispatch) => { const b = state.selection.$from.parent; return PM.setBlockType(b.type === N.heading && b.attrs.level === level ? N.paragraph : N.heading, b.type === N.heading && b.attrs.level === level ? { id: b.attrs.id } : { id: b.attrs.id, level })(state, dispatch); };
  const quote = (state, dispatch) => { const b = state.selection.$from.parent; return PM.setBlockType(b.type === N.quote ? N.paragraph : N.quote, { id: b.attrs.id })(state, dispatch); };
  const run = (cmd) => () => { cmd(E.view.state, E.view.dispatch, E.view); E.view.focus(); };
  const hardBreak = (state, dispatch) => { if (state.selection.$from.parent.type === N.heading) return false; if (dispatch) dispatch(state.tr.replaceSelectionWith(N.break.create()).scrollIntoView()); return true; };
  /* Enter: after a heading or a quotation comes an ordinary paragraph; on an empty one it becomes ordinary. */
  const enter = (state, dispatch) => {
    const { $from, empty } = state.selection, b = $from.parent; if (b.type === N.paragraph || !empty) return false;
    if (!b.content.size) { if (dispatch) dispatch(state.tr.setBlockType($from.pos, $from.pos, N.paragraph, { id: b.attrs.id })); return true; }
    if ($from.parentOffset < b.content.size) return false;
    if (dispatch) { const at = $from.after(), tr = state.tr.insert(at, N.paragraph.create()); dispatch(tr.setSelection(TextSelection.create(tr.doc, at + 1)).scrollIntoView()); }
    return true;
  };
  const plainAtStart = (state, dispatch) => { const { $from, empty } = state.selection, b = $from.parent; if (!empty || $from.parentOffset || b.type === N.paragraph) return false; if (dispatch) dispatch(state.tr.setBlockType($from.pos, $from.pos, N.paragraph, { id: b.attrs.id })); return true; };

  E.commands = {
    heading: () => run((s, d) => heading(1)(s, d))(), sub: () => run((s, d) => heading(2)(s, d))(), quote: run(quote), em: run(PM.toggleMark(M.em)), strong: run(PM.toggleMark(M.strong)),
    footnote: () => { const s = E.view.state, at = s.selection.to; E.view.dispatch(s.tr.insert(at, N.footnote.create()).setMeta('note', true)); let n = 0; E.view.state.doc.nodesBetween(0, at, (x) => { if (x.type === N.footnote) n++; }); notes(); const box = W.$('#footnotes').querySelectorAll('textarea')[n]; if (box) box.focus(); },
    link: async () => {
      const s = E.view.state, { from, to } = s.selection, words = s.doc.textBetween(from, to, ' '), hit = await W.app.pickLink(words); if (!hit) return E.view.focus();
      const st = E.view.state, mark = M.link.create({ href: hit.href });
      if (from !== to) E.view.dispatch(st.tr.removeMark(from, to, M.link).addMark(from, to, mark)); else { const tr = st.tr.insert(from, S.text(hit.label, [mark])); E.view.dispatch(tr.setSelection(TextSelection.create(tr.doc, from + hit.label.length)).setStoredMarks([])); }
      E.view.focus();
    },
  };
  const C = E.commands, keys = {
    'Mod-z': PM.undo, 'Mod-Shift-z': PM.redo, 'Mod-y': PM.redo, 'Mod-i': PM.toggleMark(M.em), 'Mod-b': PM.toggleMark(M.strong), 'Mod-Alt-1': heading(1), 'Mod-Alt-2': heading(2), 'Mod-Alt-3': heading(3), 'Mod-Alt-0': PM.setBlockType(N.paragraph),
    'Mod-Alt-q': quote, 'Mod-Alt-f': () => { C.footnote(); return true; }, 'Mod-k': () => { C.link(); return true; }, 'Mod-Shift-Enter': () => { W.margin.newTodo(); return true; }, 'Shift-Enter': hardBreak, Enter: enter, Backspace: plainAtStart,
  };
  const rule = (re, type, attrs) => PM.textblockTypeInputRule(re, type, attrs), keep = (more) => () => ({ id: E.view.state.selection.$from.parent.attrs.id, ...more });
  const rules = PM.inputRules({ rules: [rule(/^#\s$/, N.heading, keep({ level: 1 })), rule(/^##\s$/, N.heading, keep({ level: 2 })), rule(/^###\s$/, N.heading, keep({ level: 3 })), rule(/^>\s$/, N.quote, keep())] });

  const state = (doc) => EditorState.create({ doc, plugins: [rules, keymap(keys), keymap(PM.baseKeymap), PM.history(), ids, W.type.strike(), pencils] });
  E.start = (place) => {
    const desk = W.$('#desk'); let mouse = false; document.addEventListener('pointerup', () => { mouse = false; });
    E.view = new EditorView(place, {
      state: state(N.doc.create(null, N.paragraph.create({ id: md.newId() }))), attributes: { spellcheck: 'true', 'aria-label': 'Page', role: 'textbox', 'aria-multiline': 'true' },
      dispatchTransaction(tr) {
        const was = this.state; this.updateState(was.apply(tr));
        if (tr.docChanged) { if (!tr.getMeta('note')) notes(); E.onChange(tr); }
        if (tr.docChanged || !this.state.selection.eq(was.selection)) { if (!mouse && this.hasFocus()) { W.type.hold(this, desk); if (tr.docChanged) W.type.margin(this); } E.onMove(); }
      },
      handleScrollToSelection: () => true,
      handleTextInput: (v, from, to, text) => { if (text !== '[' || from !== to || v.state.doc.textBetween(Math.max(0, from - 1), from) !== '[') return false; v.dispatch(v.state.tr.delete(from - 1, from)); C.link(); return true; },
      handleDOMEvents: {
        keydown: (v, e) => { if (!e.repeat || e.key.length === 1) W.type.heard(e); document.body.classList.add('typing'); return false; },
        pointerdown: () => { mouse = true; return false; },
        click: (v, e) => { const a = e.target.closest && e.target.closest('a'), p = e.target.closest && e.target.closest('.pencil'); if (a) { e.preventDefault(); link(a, e); return true; } if (p) W.margin.show(p.dataset.comment); return false; },
      },
      handleClickOn: (v, pos, node, at) => { if (node.type !== N.footnote) return false; let n = 0; v.state.doc.nodesBetween(0, at, (x, p) => { if (x.type === N.footnote && p < at) n++; }); const box = W.$('#footnotes').querySelectorAll('textarea')[n]; if (box) { box.focus(); W.type.hold(v, desk, box.getBoundingClientRect()); } return true; },
    });
    document.addEventListener('pointermove', () => document.body.classList.remove('typing'));
  };
  function link(a, e) {
    const href = a.getAttribute('href'), pos = E.view.posAtDOM(a, 0), edit = (fn) => () => { let from = pos, to = pos; E.view.state.doc.nodeAt(pos) && E.view.state.doc.nodesBetween(pos, pos + 1, (n, p) => { if (n.isText) { from = p; to = p + n.nodeSize; } }); fn(from, to); E.view.focus(); };
    W.menu(e.clientX, e.clientY + 14, W.app.nameOf(href), [['Open', () => E.onLink(href)], ['Point elsewhere…', edit((f, t) => { E.view.dispatch(E.view.state.tr.setSelection(TextSelection.create(E.view.state.doc, f, t))); C.link(); })], ['Remove link', edit((f, t) => E.view.dispatch(E.view.state.tr.removeMark(f, t, M.link)))]]);
  }

  /* The notes at the foot of the page. */
  const all = () => { const out = []; E.view.state.doc.descendants((n, pos) => { if (n.type === N.footnote) out.push({ pos, text: n.attrs.text }); }); return out; };
  const fit = (t) => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };
  function notes() {
    const box = W.$('#footnotes'), list = all(); box.hidden = !list.length;
    while (box.children.length > list.length) box.lastChild.remove();
    while (box.children.length < list.length) {
      const i = box.children.length, t = W.h('textarea', { rows: 1, spellcheck: true, 'aria-label': 'Footnote ' + (i + 1), placeholder: 'Footnote' });
      t.addEventListener('input', () => { const n = all()[i]; if (n) E.view.dispatch(E.view.state.tr.setNodeMarkup(n.pos, null, { text: t.value.replace(/\n/g, ' ') }).setMeta('note', true)); fit(t); });
      t.addEventListener('keydown', (e) => { W.type.heard(e); if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); const n = all()[i]; if (n) { E.view.focus(); E.view.dispatch(E.view.state.tr.setSelection(TextSelection.create(E.view.state.doc, n.pos + 1))); } } });
      box.append(W.h('li', null, t));
    }
    list.forEach((n, i) => { const t = box.children[i].firstChild; if (t.value !== n.text) t.value = n.text; fit(t); });
  }

  E.load = (p) => { E.page = p.id; E.view.updateState(state(md.read(p.body))); notes(); };
  E.doc = () => E.view.state.doc;
  E.block = () => { const $f = E.view.state.selection.$from; return $f.depth ? $f.node(1) : null; };
  E.goTo = (id, words, quiet) => {
    const r = E.find(id, words); if (!r) return false;
    if (!quiet) { E.view.focus(); E.view.dispatch(E.view.state.tr.setSelection(TextSelection.create(E.view.state.doc, r.from))); }
    W.type.hold(E.view, W.$('#desk'), E.view.coordsAtPos(r.from));
    const el = E.view.nodeDOM(r.pos); if (el && el.animate) el.animate([{ background: '#e9c46a88' }, { background: 'transparent' }], 1600);
    return true;
  };
  E.replace = (id, words, text) => {
    const r = E.find(id, words); if (!r || r.to <= r.from) return 'Those words have changed since.'; let note = false;
    E.view.state.doc.nodesBetween(r.from, r.to, (n) => { if (n.type === N.footnote) note = true; }); if (note) return 'There is a footnote inside those words. Please make this change by hand.';
    const marks = E.view.state.doc.resolve(r.from + 1).marks(), nodes = md.parseInline(text).filter((n) => n.isText).map((n) => n.mark(marks.reduce((s, m) => m.addToSet(s), n.marks)));
    E.view.dispatch(nodes.length ? E.view.state.tr.replaceWith(r.from, r.to, nodes) : E.view.state.tr.delete(r.from, r.to)); return null;
  };
  /* Put one paragraph back as it was; if it is no longer there, after the one you are in. */
  E.putBack = (id, text) => {
    const b = md.read(text).firstChild, node = b.type.create({ ...b.attrs, id }, b.content); let at = null;
    E.view.state.doc.forEach((x, pos) => { if (x.attrs.id === id) at = [pos, pos + x.nodeSize]; });
    if (!at) { const $f = E.view.state.selection.$from, p = $f.depth ? $f.after(1) : 0; at = [p, p]; }
    E.view.dispatch(E.view.state.tr.replaceWith(at[0], at[1], node)); E.goTo(id);
  };
})(window.W);
