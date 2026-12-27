/* Writing Interface — my thought process. Beside a passage, in the margin on the left, stands what you were thinking, with signs of logic for
   the moves you made. It is kept in thoughts/<page>.json and is never part of the text: not printed, not exported, not in a reading copy.
   One thought: { id, at (paragraph), about (words in it, or none: all of it), n (which time they occur), end, endAbout, text, t, changed }. */
(function (W) {
  const T = (W.thoughts = { page: null, items: [], open: false, on: null, dirty: false }), { h, $, editor: E, store: S } = W, path = (id) => 'thoughts/' + id + '.json', now = () => new Date().toISOString();
  /* The sign, what it says, and what to type for it. */
  const SIGNS = (T.SIGNS = [['∴', 'therefore', ':.'], ['∵', 'because', ":'"], ['→', 'leads to', '->'], ['⇒', 'implies', '=>'], ['⇔', 'exactly when', '<=>'], ['∧', 'and', '&&'], ['∨', 'or', '||'], ['¬', 'not', '!!'], ['≠', 'differs from', '!='], ['≈', 'is like', '~~'], ['∀', 'every', 'AA'], ['∃', 'some, for example', 'EE'], ['◇', 'may be', '<>'], ['□', 'must be', '[]'], ['⊥', 'contradiction', '_|_'], ['?', 'open question', '?']]);
  const typed = SIGNS.filter(([s, , k]) => s !== k).sort((a, b) => b[2].length - a[2].length);
  /* What the text before the cursor becomes when a sign has just been typed out: [how many letters go, the sign], or null. */
  T.sign = (before) => { const word = /(?:^|[\s(])(AA|EE) $/.exec(before); if (word) return [3, (word[1] === 'AA' ? '∀' : '∃') + ' ']; const s = before.replace(/[’‘]/g, "'"), hit = typed.find(([, , k]) => !/^[AE]/.test(k) && s.endsWith(k)); return hit ? [hit[2].length, hit[0]] : null; };
  /* The moves of a thought, in order. */
  const KNOWN = new Map(SIGNS.map((s) => [s[0], s])); T.moves = (text) => [...text].filter((c) => KNOWN.has(c));

  /* ---- keeping ---- */
  T.read = async (id) => { const t = await S.text(path(id)); if (!t) return []; try { const j = JSON.parse(t); if (Array.isArray(j)) return j.filter((x) => x && x.id && typeof x.text === 'string'); } catch (e) { /* damaged */ } await S.write('conflicts/thoughts-' + id + '.json', t); return []; };
  let timer = null, soon = 0, later = null;
  T.keep = () => { clearTimeout(later); follow(); clearTimeout(timer); if (!T.dirty || !T.page) return; T.dirty = false; const id = T.page, text = JSON.stringify(T.items.filter((x) => x.text.trim()), null, 1); S.turn(async () => { try { await S.write(path(id), text); } catch (e) { if (T.page === id) { T.dirty = true; timer = setTimeout(T.keep, 4000); } throw e; } }); };
  const touch = () => { T.dirty = true; clearTimeout(timer); timer = setTimeout(T.keep, 500); W.ai.changed(); };
  T.load = (id, items) => { T.page = id; T.items = items; T.on = null; T.draw(); };

  /* ---- in the text ---- */
  const mark = () => { if (E.view && T.page === E.page) E.think(T.items, T.on); };
  /* The words change as you write: what is marked says what they are now. */
  const follow = () => {
    if (!E.view || !T.page || T.page !== E.page) return; const at = E.thinking(); let any = false;
    for (const x of T.items) { const r = at.get(x.id); if (!r) continue; const a = E.anchor(r.from, r.to); if (!a || (a.at === x.at && a.about === x.about && a.end === x.end && a.endAbout === x.endAbout && a.n === x.n)) continue; for (const k of ['at', 'about', 'n', 'end', 'endAbout']) if (a[k] === undefined) delete x[k]; else x[k] = a[k]; any = true; }
    if (any) touch(); if (T.items.some((x) => !at.has(x.id) && E.reach(x))) mark(); lay();                       // cut, and pasted or put back
  };
  T.changed = () => { if (!T.items.length) return; clearTimeout(later); later = setTimeout(follow, 400); soonLay(); };

  /* ---- the margin on the left ---- */
  const box = $('#thoughts'), soonLay = () => { cancelAnimationFrame(soon); soon = requestAnimationFrame(lay); }, cards = () => [...box.querySelectorAll('.thought')], cardOf = (id) => cards().find((c) => c.dataset.thought === id);
  /* Each stands level with its passage, or below the one before it. */
  function lay() {
    if (!T.open || W.app.view !== 'page' || !E.view) return; const desk = $('#desk'), paper = $('#paper'), up = desk.scrollTop - desk.getBoundingClientRect().top, at = E.thinking(), top = box.firstChild; if (!top) return;
    box.style.left = Math.max(8, paper.offsetLeft - box.offsetWidth - 14) + 'px'; top.style.top = paper.offsetTop + 'px'; let low = paper.offsetTop + top.offsetHeight + 12;
    const list = cards().map((c) => { const r = at.get(c.dataset.thought); return { c, r, y: r ? E.view.coordsAtPos(r.from).top + up : 1e9 }; }).sort((a, b) => a.y - b.y || (a.r && b.r ? a.r.from - b.r.from : 0));
    for (const { c, r, y } of list) { c.classList.toggle('lost', !r); const t = Math.max(low, r ? y - 10 : 0); c.style.top = t + 'px'; low = t + c.offsetHeight + 10; }
    box.style.height = low + 'px';
  }
  const fit = (t) => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };
  const pointAt = (id) => { if (T.on === id) return; T.on = id; mark(); cards().forEach((c) => c.classList.toggle('on', c.dataset.thought === id)); };
  const calm = (e) => e.preventDefault();
  const card = (x) => {
    let undo = null; const t = h('textarea', { rows: 1, spellcheck: true, 'aria-label': 'What you were thinking', placeholder: 'What were you thinking?' }); t.value = x.text;
    const kept = () => { x.text = t.value; x.changed = now(); touch(); fit(t); soonLay(); }, put = (n, s) => { const c = t.selectionStart; t.setRangeText(s, c - n, t.selectionEnd, 'end'); kept(); };
    t.addEventListener('input', (e) => { const c = t.selectionStart, hit = e.inputType === 'insertText' && T.sign(t.value.slice(0, c)); undo = null; if (hit) { const was = t.value.slice(c - hit[0], c); put(...hit); undo = { at: t.selectionStart, n: hit[1].length, was }; } else kept(); });
    t.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); E.view.focus(); } else if (e.key === 'Backspace' && undo && t.selectionStart === undo.at && t.selectionEnd === undo.at) { e.preventDefault(); const u = undo; undo = null; put(u.n, u.was); } });
    t.addEventListener('focus', () => { pointAt(x.id); soonLay(); }); t.addEventListener('blur', () => { if (!t.value.trim() && document.hasFocus()) { T.items = T.items.filter((y) => y !== x); touch(); T.draw(); } else soonLay(); });
    const day = new Date(x.t), about = h('p', { class: 'gone' }, 'The passage is gone', x.about ? ': “' + W.clip(W.md.plain(x.about), 60) + '”' : '', '. ', h('button', { onmousedown: calm, onclick: () => { const a = E.anchor(); if (!a) return W.toast('Put the cursor in the paragraph it belongs to.'); for (const k of ['n', 'end', 'endAbout']) delete x[k]; Object.assign(x, a); touch(); T.draw(); } }, 'Attach it here'));
    return h('article', { class: 'thought' + (T.on === x.id ? ' on' : ''), 'data-thought': x.id }, about, t,
      h('div', { class: 'signs', role: 'group', 'aria-label': 'Signs' }, SIGNS.map(([s, name, k]) => h('button', { title: name + (s === k ? '' : ': type ' + k), 'aria-label': name, onmousedown: calm, onclick: () => { t.focus({ preventScroll: true }); undo = null; put(0, s + ' '); } }, h('b', null, s), h('i', null, s === k ? '' : k)))),
      h('footer', null, h('i', null, Number.isNaN(+day) ? '' : day.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })), h('button', { onmousedown: calm, onclick: () => { T.items = T.items.filter((y) => y !== x); touch(); T.draw(); W.toast('Thought removed.', 'Undo', () => { if (T.page !== E.page || !W.app.page) return; T.items.push(x); touch(); T.draw(); }); } }, 'Remove')));
  };
  T.draw = () => {
    box.hidden = !T.open; $('#think').setAttribute('aria-pressed', String(T.open)); mark(); if (!T.open) return box.replaceChildren();
    box.replaceChildren(h('header', null, h('h2', null, 'My thought process'), h('button', { title: 'Or select some words first (' + E.keyName(KEYS) + ')', onmousedown: calm, onclick: () => T.add() }, '+ Thought'), ' ', h('button', { onmousedown: calm, onclick: () => T.patterns() }, 'Patterns'), !T.items.length && h('p', { class: 'hint' }, 'Select a passage and press + Thought, to note how you got there. It never shows in the text.')), ...T.items.map(card));
    box.querySelectorAll('textarea').forEach(fit); lay();
  };
  const KEYS = 'Mod-Alt-t'; let outline = false;
  T.set = (open) => { if (T.open === open) return; T.open = open; const c = document.body.classList; if (open) { outline = !c.contains('no-book'); c.add('no-book'); if (innerWidth <= 1000) c.add('no-margin'); } else if (outline) c.remove('no-book'); c.toggle('thinking', open); T.draw(); };
  T.add = () => {
    if (!W.app.page || W.app.view !== 'page') return; const a = E.anchor(); if (!a) return W.toast('Write something first, or select a passage.');
    const x = { id: 't' + W.rand(6), ...a, text: '', t: now() }; T.set(true); T.items.push(x); T.on = x.id; T.draw(); cardOf(x.id).querySelector('textarea').focus({ preventScroll: true });
  };
  T.show = (id) => { const x = T.items.find((y) => y.id === id); if (!x) return W.toast('That thought is no longer there.'); T.set(true); T.on = id; T.draw(); const r = E.thinking().get(id), c = cardOf(id); if (r) W.type.hold(E.view, $('#desk'), E.view.coordsAtPos(r.from)); else c.scrollIntoView({ block: 'center' }); };
  T.point = (id) => { pointAt(id); soonLay(); };

  /* ---- patterns: which moves you make, and which you never do ---- */
  T.count = (thoughts) => {
    const n = new Map(SIGNS.map(([s]) => [s, 0])), pairs = new Map(), part = (list) => { const m = new Map(); let all = 0; for (const x of list) for (const s of new Set(T.moves(x.text))) { m.set(s, (m.get(s) || 0) + 1); all++; } return (s) => (all ? (m.get(s) || 0) / all : 0); };
    for (const x of thoughts) { const m = T.moves(x.text); m.forEach((s, i) => { n.set(s, n.get(s) + 1); if (i) { const k = m[i - 1] + ' … ' + s; pairs.set(k, (pairs.get(k) || 0) + 1); } }); }
    const old = [...thoughts].sort((a, b) => String(a.t).localeCompare(String(b.t))), half = old.length >> 1, was = part(old.slice(0, half)), is = part(old.slice(half)), shift = old.length < 12 ? [] : SIGNS.map(([s]) => [s, is(s) - was(s)]).filter(([, d]) => Math.abs(d) >= .08).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 4);
    return { used: [...n].filter(([, c]) => c).sort((a, b) => b[1] - a[1]), never: [...n].filter(([, c]) => !c).map(([s]) => s), pairs: [...pairs].filter(([, c]) => c > 1).sort((a, b) => b[1] - a[1]).slice(0, 6), shift, plain: thoughts.filter((x) => !T.moves(x.text).length).length };
  };
  T.patterns = async () => {
    T.keep(); const all = (await S.turn(async () => { const out = []; for (const [name] of await S.list('thoughts')) { const id = name.replace(/\.json$/, ''), p = W.app.pages.get(id); if (p) for (const x of await T.read(id)) if (x.text.trim()) out.push({ ...x, page: p }); } return out; })) || [];
    let whole = true, pick = null; const body = h('div'), name = (s) => KNOWN.get(s)[1], tally = (n) => ('||||| '.repeat(Math.floor(Math.min(n, 60) / 5)) + '|'.repeat(Math.min(n, 60) % 5)).trim();
    const fill = () => {
      const list = whole ? all : all.filter((x) => x.page.id === T.page), c = T.count(list), shown = !pick ? [] : list.filter((x) => (pick.length === 1 ? T.moves(x.text).includes(pick) : T.moves(x.text).join('').includes(pick.replace(' … ', '')))), key = (k, label, n) => h('button', { 'aria-pressed': String(pick === k), onclick: () => { pick = pick === k ? null : k; fill(); } }, h('b', null, k), h('span', null, label), h('i', { 'aria-hidden': 'true' }, tally(n)), h('span', { class: 'n' }, String(n)));
      body.replaceChildren(...[h('div', { class: 'units' }, h('button', { 'aria-pressed': String(whole), onclick: () => { whole = true; pick = null; fill(); } }, 'The whole book'), T.page && h('button', { 'aria-pressed': String(!whole), onclick: () => { whole = false; pick = null; fill(); } }, 'This page')), !list.length && h('p', { class: 'hint' }, 'No thoughts yet.'),
        list.length && h('p', null, W.count(list.length, 'thought') + (c.plain ? ', ' + c.plain + ' without a sign' : '') + '. Press a line to see them.'), c.used.length && h('div', { class: 'moves' }, c.used.map(([s, n]) => key(s, name(s), n))),
        c.pairs.length && [h('h3', null, 'What tends to follow what'), h('div', { class: 'moves' }, c.pairs.map(([k, n]) => key(k, k.split(' … ').map(name).join(', then '), n)))],
        c.shift.length && [h('h3', null, 'Of late'), h('p', null, c.shift.map(([s, d]) => (d > 0 ? 'more ' : 'less ') + s + ' ' + name(s)).join('; ') + '. (The newer half of your thoughts beside the older half.)')],
        list.length && c.never.length && [h('h3', null, 'Never yet'), h('p', null, c.never.map((s) => s + ' ' + name(s)).join('; ') + '.')],
        pick && [h('h3', null, 'Where you thought ' + pick), h('ul', { class: 'tasks' }, shown.map((x) => h('li', null, h('p', null, x.text), h('footer', null, h('button', { onclick: async () => { d.close(); await W.app.open(x.page.id); T.show(x.id); } }, x.page.title)))))]].flat(9).filter(Boolean));
    };
    const d = h('dialog', { class: 'ask patterns' }, h('h2', null, 'Patterns in my thinking'), body, h('div', { class: 'row' }, h('button', { onclick: () => d.close() }, 'Close'))); d.addEventListener('close', () => d.remove()); document.body.append(d); fill(); d.showModal();
  };

  $('#think').onmousedown = calm; $('#think').onclick = () => { if (!T.open && !E.view.state.selection.empty) T.add(); else T.set(!T.open); }; $('#think').title = 'My thought process: select a passage and note what you were thinking (' + E.keyName(KEYS) + ')';
  E.onLoad = mark; addEventListener('resize', soonLay); if (document.fonts) document.fonts.ready.then(soonLay);
})(window.W);
