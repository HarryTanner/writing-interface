/* Writing Interface — the page you write on. */
(function (W) {
  const { md } = W, S = md.schema, N = S.nodes, M = S.marks, E = (W.editor = { view: null, page: null, onChange: () => {}, onMove: () => {}, onLink: () => {}, onLoad: () => {} });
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
  /* The sentence whose versions are shown is marked too. */
  const here = new PluginKey('here'), pointer = new Plugin({ key: here, state: { init: () => DecorationSet.empty, apply: (tr, set) => tr.getMeta(here) || set.map(tr.mapping, tr.doc) }, props: { decorations: (s) => here.getState(s) } });
  E.point = (s) => { if (!E.view) return; const now = here.getState(E.view.state).find(); if (!s && !now.length) return; E.view.dispatch(E.view.state.tr.setMeta(here, s ? DecorationSet.create(E.doc(), [Decoration.inline(s.from, s.to, { class: 'this-one' })]) : DecorationSet.empty).setMeta('addToHistory', false)); };
  E.underline = (list) => {
    if (!E.view) return; const d = E.view.state.doc;
    const marks = list.map((c) => { const r = E.find(c.at, c.about); return r && r.to > r.from ? Decoration.inline(r.from, r.to, { class: 'pencil' + (c.on ? ' on' : ''), 'data-comment': c.id }) : null; }).filter(Boolean);
    E.view.dispatch(E.view.state.tr.setMeta(pencil, DecorationSet.create(d, marks)).setMeta('addToHistory', false));
  };

  /* The passages with a thought beside them. They move, grow and shrink with the text. */
  const mind = new PluginKey('mind'), minds = new Plugin({ key: mind, state: { init: () => DecorationSet.empty, apply: (tr, set) => tr.getMeta(mind) || set.map(tr.mapping, tr.doc) }, props: { decorations: (s) => mind.getState(s) } });
  E.reach = (x) => { const r = E.find(x.at, x.about, x.n); if (!r) return null; if (!x.about) r.to = r.from + E.doc().nodeAt(r.pos).content.size; if (x.end) { const z = E.find(x.end, x.endAbout); if (z && z.to > r.from) r.to = x.endAbout ? z.to : z.from + E.doc().nodeAt(z.pos).content.size; } return r.to > r.from ? r : null; };
  E.think = (list, on) => { if (!E.view || (!list.length && !mind.getState(E.view.state).find().length)) return; const live = E.thinking(), marks = list.map((x) => { const r = live.get(x.id) || E.reach(x); return r && Decoration.inline(r.from, r.to, { class: 'mind' + (x.id === on ? ' on' : ''), 'data-thought': x.id }, { id: x.id, inclusiveStart: false, inclusiveEnd: false }); }).filter(Boolean); E.view.dispatch(E.view.state.tr.setMeta(mind, DecorationSet.create(E.doc(), marks)).setMeta('addToHistory', false)); };
  E.thinking = () => { const m = new Map(); for (const d of mind.getState(E.view.state).find()) { const w = m.get(d.spec.id); m.set(d.spec.id, w ? { from: Math.min(w.from, d.from), to: Math.max(w.to, d.to) } : { from: d.from, to: d.to }); } return m; };
  /* How to find a passage again: the selected words, or else the paragraph you are in. */
  E.anchor = (from, to) => {
    const s = E.view.state.selection; if (from == null) { from = s.from; to = s.to; } const parts = [];
    E.doc().forEach((b, pos) => { const a = Math.max(from, pos + 1), z = Math.min(to, pos + 1 + b.content.size); if (b.content.size && (from === to ? from >= pos && from <= pos + b.nodeSize && !parts.length : a < z)) parts.push(from === to ? { b, pos, a: pos + 1, z: pos + 1 + b.content.size } : { b, pos, a, z }); }); if (!parts.length) return null;
    const words = ({ b, pos, a, z }) => { if (a === pos + 1 && z === pos + 1 + b.content.size) return ''; let t = ''; b.nodesBetween(a - pos - 1, z - pos - 1, (n, p) => { if (n.isText) t += n.text.slice(Math.max(0, a - pos - 1 - p), z - pos - 1 - p); else if (n.type === N.break) t += ' '; }); return t.trim().replace(/[\\*$[\]^{]/g, '\\$&'); };
    const [first] = parts, end = parts.length > 1 ? parts[parts.length - 1] : null, about = words(first), out = { at: first.b.attrs.id, about }; let n = 0; while (about && n < 50) { const r = E.find(out.at, about, n); if (!r || r.pos !== first.pos || r.from + 1 >= first.a) break; n++; } if (n) out.n = n; return end ? { ...out, end: end.b.attrs.id, endAbout: words(end) } : out;
  };

  /* Where some words stand: first in the block they were said to be in, else anywhere. */
  E.find = (id, words, nth = 0) => {
    const doc = E.view.state.doc; let home = null, hit = null;
    const plain = words ? md.parseInline(words).filter((n) => n.isText).map((n) => n.text).join('') : '';
    const look = (b, pos) => {
      let text = ''; const at = [];
      b.descendants((n, p) => { if (n.isText) for (let i = 0; i < n.text.length; i++) { text += n.text[i]; at.push(pos + 1 + p + i); } else if (n.type === N.break) { text += ' '; at.push(pos + 1 + p); } });
      let i = plain ? text.indexOf(plain) : -1; for (let k = 0; k < nth && i >= 0; k++) { const j = text.indexOf(plain, i + 1); if (j < 0) break; i = j; } return i < 0 ? null : { from: at[i], to: at[i + plain.length - 1] + 1, pos };
    };
    doc.forEach((b, pos) => { if (b.attrs.id === id) { home = { from: pos + 1, to: pos + 1, pos }; hit = look(b, pos); } });
    if (!hit && plain) doc.forEach((b, pos) => { hit = hit || look(b, pos); });
    return hit || home;
  };

  /* The typeface and size of the selected words, null for the book's own; or null when nothing is selected. */
  E.chosen = () => {
    const { from, to, empty } = E.view.state.selection; if (empty) return null; let font, size, mixed = false;
    E.doc().nodesBetween(from, to, (n) => { if (!n.isInline || n.type === N.break) return; const m = M.type.isInSet(n.marks), a = m ? m.attrs : { font: null, size: null }; if (font === undefined) { font = a.font; size = a.size; } else { if (font !== a.font) { font = ''; mixed = true; } if (size !== a.size) { size = 0; mixed = true; } } });
    return { ...(font != null && { font }), ...(size != null && { size }), mixed };
  };
  E.setType = (o) => {
    const { from, to } = E.view.state.selection, tr = E.view.state.tr;
    E.doc().nodesBetween(from, to, (n, pos) => { if (!n.isInline) return; const a = Math.max(from, pos), b = Math.min(to, pos + n.nodeSize), m = M.type.isInSet(n.marks), t = { ...(m ? m.attrs : { font: null, size: null }), ...o }; tr.removeMark(a, b, M.type); if (t.font || t.size) tr.addMark(a, b, M.type.create(t)); });
    E.view.dispatch(tr);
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
    heading: () => run((s, d) => heading(1)(s, d))(), sub: () => run((s, d) => heading(2)(s, d))(), quote: run(quote), em: run(PM.toggleMark(M.em)), strong: run(PM.toggleMark(M.strong)), underline: run(PM.toggleMark(M.underline)),
    math: async () => { const s = E.view.state.selection, words = s.empty ? '' : E.doc().textBetween(s.from, s.to, ' '); const e = await W.math.ask({ tex: words }); if (e && e !== 'remove') E.view.dispatch(E.view.state.tr.replaceSelectionWith(N.math.create(e), true)); E.view.focus(); },
    footnote: () => { const s = E.view.state, at = s.selection.to; E.view.dispatch(s.tr.insert(at, N.footnote.create()).setMeta('note', true)); let n = 0; E.view.state.doc.nodesBetween(0, at, (x) => { if (x.type === N.footnote) n++; }); notes(); const box = W.$('#footnotes').querySelectorAll('textarea')[n]; if (box) box.focus(); },
    cite: async () => { const box = E.inNote(), text = await W.app.pickSource(); if (text) E.cite(text, box); else if (!box) E.view.focus(); },
    link: async () => {
      const s = E.view.state, { from, to } = s.selection, words = s.doc.textBetween(from, to, ' '), hit = await W.app.pickLink(words); if (!hit) return E.view.focus();
      const st = E.view.state, mark = M.link.create({ href: hit.href });
      if (from !== to) E.view.dispatch(st.tr.removeMark(from, to, M.link).addMark(from, to, mark)); else { const tr = st.tr.insert(from, S.text(hit.label, [mark])); E.view.dispatch(tr.setSelection(TextSelection.create(tr.doc, from + hit.label.length)).setStoredMarks([])); }
      E.view.focus();
    },
  };
  const C = E.commands, keys = {
    'Mod-z': PM.undo, 'Mod-Shift-z': PM.redo, 'Mod-y': PM.redo, 'Mod-i': PM.toggleMark(M.em), 'Mod-b': PM.toggleMark(M.strong), 'Mod-u': PM.toggleMark(M.underline), 'Mod-Alt-1': heading(1), 'Mod-Alt-2': heading(2), 'Mod-Alt-3': heading(3), 'Mod-Alt-0': PM.setBlockType(N.paragraph),
    'Mod-Alt-q': quote, 'Mod-Alt-f': () => { C.footnote(); return true; }, 'Mod-Alt-t': () => { W.thoughts.add(); return true; }, 'Mod-Alt-m': () => { C.math(); return true; }, 'Mod-Alt-c': () => { C.cite(); return true; }, 'Mod-k': () => { C.link(); return true; }, 'Mod-Shift-Enter': () => { W.margin.newTodo(); return true; }, 'Shift-Enter': hardBreak, Enter: enter, Backspace: plainAtStart,
  };
  const rule = (re, type, attrs) => PM.textblockTypeInputRule(re, type, attrs), keep = (more) => () => ({ id: E.view.state.selection.$from.parent.attrs.id, ...more });
  const rules = PM.inputRules({ rules: [rule(/^#\s$/, N.heading, keep({ level: 1 })), rule(/^##\s$/, N.heading, keep({ level: 2 })), rule(/^###\s$/, N.heading, keep({ level: 3 })), rule(/^>\s$/, N.quote, keep())] });

  const state = (doc) => EditorState.create({ doc, plugins: [rules, keymap(keys), keymap(PM.baseKeymap), PM.history(), ids, W.type.strike(), minds, pencils, pointer] });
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
      handleTextInput: (v, from, to, text) => {
        const $f = v.state.doc.resolve(from), before = $f.parent.textBetween(0, $f.parentOffset, null, '\ufffc');
        if (text === '@' && from === to && before.endsWith('[')) { cited(from); return true; }
        const m = text === ']' && from === to && /\[([^\[\]\\*\ufffc]{2,400})$/.exec(before);
        if (m && md.isCite(m[1])) { v.dispatch(v.state.tr.replaceWith(from - m[0].length, from, N.cite.create({ text: m[1].trim() }))); return true; }
        /* $x^2$ becomes an equation as the second dollar is typed; $$ opens the window for one. A sum of money stays as it is. */
        if (text === '$' && from === to) {
          if (/(^|[^\\$])\$$/.test(before)) { v.dispatch(v.state.tr.delete(from - 1, from)); W.math.ask({ block: true }).then((e) => { if (e && e !== 'remove') v.dispatch(v.state.tr.replaceSelectionWith(N.math.create(e), true)); v.focus(); }); return true; }
          const e = /\$([^\s$\ufffc](?:[^$\ufffc]*[^\s$\ufffc])?)$/.exec(before); if (e && (/[\\^_=+<>]/.test(e[1]) || /^[a-z]$/i.test(e[1]) || /^[a-z][\w\s]*[-*\/]/i.test(e[1]))) { v.dispatch(v.state.tr.replaceWith(from - e[0].length, from, N.math.create({ tex: W.math.clean(e[1]) }))); return true; }
        }
        if (text !== '[' || from !== to || v.state.doc.textBetween(Math.max(0, from - 1), from) !== '[') return false; v.dispatch(v.state.tr.delete(from - 1, from)); C.link(); return true;
      },
      nodeViews: { cite: (node) => { const dom = W.h('span', { class: 'cite', contentEditable: 'false' }); dom.dataset.cite = node.attrs.text; name(dom); return { dom, ignoreMutation: () => true }; }, math: (node) => ({ dom: W.h('span', { class: 'math' + (node.attrs.block ? ' block' : ''), contentEditable: 'false', title: node.attrs.tex, innerHTML: W.math.html(node.attrs.tex, node.attrs.block) }), ignoreMutation: () => true }) },
      handleDOMEvents: {
        keydown: (v, e) => { if (!e.repeat || e.key.length === 1) W.type.heard(e); document.body.classList.add('typing'); return false; },
        pointerdown: () => { mouse = true; return false; },
        click: (v, e) => { const a = e.target.closest && e.target.closest('a'), p = e.target.closest && e.target.closest('.pencil'); if (a) { e.preventDefault(); link(a, e); return true; } if (p) W.margin.show(p.dataset.comment); const t = e.target.closest && e.target.closest('.mind'); if (t && W.thoughts.open) W.thoughts.point(t.dataset.thought); return false; },
      },
      handleClickOn: (v, pos, node, at, e) => {
        if (node.type === N.math) { W.math.ask(node.attrs).then((o) => { const n = v.state.doc.nodeAt(at); if (o && n && n.type === N.math) v.dispatch(o === 'remove' ? v.state.tr.delete(at, at + 1) : v.state.tr.setNodeMarkup(at, null, o, n.marks)); v.focus(); }); return true; }
        if (node.type === N.cite) { W.app.citeMenu(node.attrs.text, e, (t) => { const n = v.state.doc.nodeAt(at); if (n && n.type === N.cite) v.dispatch(t ? v.state.tr.setNodeMarkup(at, null, { text: t }) : v.state.tr.delete(at, at + 1)); v.focus(); }); return true; } if (node.type !== N.footnote) return false; let n = 0; v.state.doc.nodesBetween(0, at, (x, p) => { if (x.type === N.footnote && p < at) n++; }); const box = W.$('#footnotes').querySelectorAll('textarea')[n]; if (box) { box.focus(); W.type.hold(v, desk, box.getBoundingClientRect()); } return true; },
    });
    document.addEventListener('pointermove', () => document.body.classList.remove('typing'));
  };
  /* A citation is shown as its author and year; the file keeps the key. */
  const name = (dom) => { const t = dom.dataset.cite, no = W.sources.unknown(t); dom.textContent = '(' + W.sources.label(t) + ')'; dom.classList.toggle('unknown', no); dom.title = no ? 'Not in your bibliography: ' + t : (W.sources.parts(t) || []).map((c) => W.sources.line(W.sources.by.get(c.key))).join('\n'); };
  E.recite = () => { E.view.dom.querySelectorAll('.cite').forEach(name); notes(); };
  /* The footnote being typed in, and where in it. */
  /* Bold, italic and underlined in a footnote, which is typed as plain Markdown: the same keys put the marks round the words, or take them away. */
  const dress = (e) => {
    const k = e.key.toLowerCase(); if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || !['b', 'i', 'u'].includes(k)) return; e.preventDefault();
    const t = e.target, v = t.value; let a = t.selectionStart, b = t.selectionEnd; while (a < b && /\s/.test(v[a])) a++; while (b > a && /\s/.test(v[b - 1])) b--;
    const before = v.slice(0, a), after = v.slice(b), stars = Math.min(/\**$/.exec(before)[0].length, /^\**/.exec(after)[0].length), [open, close] = k === 'u' ? ['[', ']{.underline}'] : k === 'b' ? ['**', '**'] : ['*', '*'];
    const on = k === 'u' ? before.endsWith(open) && after.startsWith(close) : k === 'b' ? stars > 1 : stars % 2 === 1, words = v.slice(a, b), from = on ? a - open.length : a;
    t.setSelectionRange(from, on ? b + close.length : b); const put = on ? words : open + words + close; document.execCommand(put ? 'insertText' : 'delete', false, put); const s = on ? from : a + open.length; t.setSelectionRange(s, s + words.length);
  };
  E.inNote = () => { const t = document.activeElement; return t && t.matches && t.matches('#footnotes textarea') ? { t, a: t.selectionStart, b: t.selectionEnd } : null; };
  const splice = (o, text) => { o.t.focus(); o.t.setRangeText(text, o.a, o.b, 'end'); o.t.dispatchEvent(new Event('input')); };
  E.cite = (text, box = E.inNote()) => { if (box) return splice(box, '[' + text + ']'); const s = E.view.state; E.view.dispatch(s.tr.replaceWith(s.selection.to, s.selection.to, N.cite.create({ text }))); E.view.focus(); };
  /* [@ was typed: choose a source, or else go on typing the key. */
  async function cited(from) { const text = await W.app.pickSource(), v = E.view; v.focus(); v.dispatch(text ? v.state.tr.replaceWith(from - 1, from, N.cite.create({ text })) : v.state.tr.insertText('@', from)); }
  /* Something from the margin, as paragraphs of its own after the one you are in. */
  E.insert = (text, quote) => {
    const blocks = []; md.read(text).forEach((b) => { if (b.content.size) blocks.push((quote && b.type === N.paragraph ? N.quote : b.type).create({ ...b.attrs, id: md.newId() }, b.content)); }); if (!blocks.length) return;
    const $f = E.view.state.selection.$from, here = $f.depth ? $f.node(1) : null, blank = here && !here.content.size, from = blank ? $f.before(1) : $f.depth ? $f.after(1) : E.doc().content.size, tr = E.view.state.tr.replaceWith(from, blank ? $f.after(1) : from, blocks), end = from + blocks.reduce((n, b) => n + b.nodeSize, 0) - 1;
    E.view.focus(); E.view.dispatch(tr.setSelection(TextSelection.create(tr.doc, end)));
  };
  function link(a, e) {
    const href = a.getAttribute('href'), pos = E.view.posAtDOM(a, 0), edit = (fn) => () => { let from = pos, to = pos; E.view.state.doc.nodeAt(pos) && E.view.state.doc.nodesBetween(pos, pos + 1, (n, p) => { if (n.isText) { from = p; to = p + n.nodeSize; } }); fn(from, to); E.view.focus(); };
    W.menu(e.clientX, e.clientY + 14, W.app.nameOf(href), [['Open', () => E.onLink(href)], ['Point elsewhere…', edit((f, t) => { E.view.dispatch(E.view.state.tr.setSelection(TextSelection.create(E.view.state.doc, f, t))); C.link(); })], ['Remove link', edit((f, t) => E.view.dispatch(E.view.state.tr.removeMark(f, t, M.link)))]]);
  }

  /* The notes at the foot of the page. */
  const all = () => { const out = []; E.view.state.doc.descendants((n, pos) => { if (n.type === N.footnote) out.push({ pos, text: n.attrs.text }); }); return out; };
  /* The note as it will read, with its citations in words. */
  const shown = (t) => { const p = t.nextSibling, s = W.sources.show(t.value); W.math.fill(p, s); p.classList.toggle('differs', s !== t.value || !!p.querySelector('math')); };
  /* The works cited on this page, in the text and in the notes. */
  E.cited = () => { const out = new Set(), add = (t) => (W.sources.parts(t) || []).forEach((c) => out.add(c.key)); E.doc().descendants((n) => { if (n.type === N.cite) add(n.attrs.text); else if (n.type === N.footnote) W.sources.keys(n.attrs.text).forEach((k) => out.add(k)); }); return [...out]; };
  let had = null;
  const refs = () => { const box = W.$('#references'), list = W.sources.list(E.cited()), sig = JSON.stringify(list); if (sig === had) return; had = sig; box.hidden = !list.length; box.replaceChildren(W.h('h2', null, 'References'), ...list.map((r) => W.h('p', null, r.line))); };
  const fit = (t) => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };
  function notes() {
    const box = W.$('#footnotes'), list = all(); box.hidden = !list.length;
    while (box.children.length > list.length) box.lastChild.remove();
    while (box.children.length < list.length) {
      const i = box.children.length, t = W.h('textarea', { rows: 1, spellcheck: true, 'aria-label': 'Footnote ' + (i + 1), placeholder: 'Footnote' }); t.addEventListener('keydown', dress);
      t.addEventListener('input', async (e) => { if (e.data === '@' && t.value[t.selectionStart - 2] === '[') { const b = t.selectionStart, text = await W.app.pickSource(); if (text) splice({ t, a: b - 2, b }, '[' + text + ']'); else t.focus(); } });
      t.addEventListener('input', () => { const n = all()[i]; if (n) E.view.dispatch(E.view.state.tr.setNodeMarkup(n.pos, null, { text: t.value.replace(/\n/g, ' ') }).setMeta('note', true)); fit(t); shown(t); refs(); });
      t.addEventListener('keydown', (e) => { W.type.heard(e); if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); const n = all()[i]; if (n) { E.view.focus(); E.view.dispatch(E.view.state.tr.setSelection(TextSelection.create(E.view.state.doc, n.pos + 1))); } } });
      box.append(W.h('li', null, t, W.h('p', { class: 'shown' })));
    }
    list.forEach((n, i) => { const t = box.children[i].firstChild; if (t.value !== n.text) t.value = n.text; fit(t); shown(t); }); refs();
  }

  E.refit = () => W.$('#footnotes').querySelectorAll('textarea').forEach(fit);
  E.load = (p) => { E.page = p.id; E.view.updateState(state(md.read(p.body))); notes(); E.onLoad(); };
  E.doc = () => E.view.state.doc;
  E.block = () => { const $f = E.view.state.selection.$from; return $f.depth ? $f.node(1) : null; };
  /* The sentence the cursor is in: { id, i, from, to, text }, or null. */
  E.sentence = () => {
    const $f = E.view.state.selection.$from; if (!$f.depth) return null; const b = $f.node(1), list = W.sentences.cut(b); if (!list.length) return null;
    let i = 0; while (i + 1 < list.length && list[i + 1].from <= $f.parentOffset) i++; return { id: b.attrs.id, i, from: $f.start(1) + list[i].from, to: $f.start(1) + list[i].to, text: list[i].text };
  };
  /* Put other words in place of that sentence. gone: a sentence that was taken out, to stand after the one it followed, or first. */
  E.putSentence = (at, text, gone) => {
    let hit = null; E.doc().forEach((b, pos) => { if (b.attrs.id === at.id) hit = { b, pos: pos + 1 }; }); const list = hit ? W.sentences.cut(hit.b) : [], old = list[at.i]; if (!old || old.text !== at.text) return 'That sentence has changed since. Click it again.';
    const nodes = md.parseInline(text), size = nodes.reduce((n, x) => n + x.nodeSize, 0); let tr = E.view.state.tr, end;
    if (!gone) { tr = tr.replaceWith(hit.pos + old.from, hit.pos + old.to, nodes); end = hit.pos + old.from + size; }
    else if (!gone.after) { tr = tr.insert(hit.pos, [...nodes, S.text(' ')]); end = hit.pos + size; }
    else { const k = list.findIndex((x) => x.text === gone.after), a = hit.pos + (k < 0 ? old : list[k]).to; tr = tr.insert(a, [S.text(' '), ...nodes]); end = a + 1 + size; }
    E.view.focus(); E.view.dispatch(tr.setSelection(TextSelection.create(tr.doc, end))); return null;
  };
  E.goTo = (id, words, quiet) => {
    const r = E.find(id, words); if (!r) return false;
    if (!quiet) { E.view.focus(); E.view.dispatch(E.view.state.tr.setSelection(TextSelection.create(E.view.state.doc, r.from))); }
    W.type.hold(E.view, W.$('#desk'), E.view.coordsAtPos(r.from));
    const el = E.view.nodeDOM(r.pos); if (el && el.animate) el.animate([{ background: '#e9c46a88' }, { background: 'transparent' }], 1600);
    return true;
  };
  E.replace = (id, words, text) => {
    const r = E.find(id, words); if (!r || r.to <= r.from) return 'Those words have changed since.'; let note = false;
    E.view.state.doc.nodesBetween(r.from, r.to, (n) => { if (n.isAtom && !n.isText && n.type !== N.break) note = true; }); if (note) return 'There is a footnote, a citation or an equation inside those words. Please make this change by hand.';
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
