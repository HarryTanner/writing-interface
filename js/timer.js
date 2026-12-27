/* Writing Interface — a timer for a sitting, and a place to put what comes to mind meanwhile, so that it can wait.
   What was put there stands in later.json, for the whole book: [{ id, text, t, done }]. */
(function (W) {
  const T = (W.timer = { run: null, later: [] }), { h, $ } = W, S = W.store, KEY = 'writing-interface-timer', MAC = /Mac|iP(hone|ad)/.test(navigator.platform), KEYS = MAC ? 'Mod-j' : 'Mod-Alt-n';
  let tick = null;

  /* ---- the timer: { len, end } while it runs, { len, left } while it waits, in milliseconds ---- */
  const left = () => (T.run ? Math.max(0, T.run.end ? T.run.end - Date.now() : T.run.left) : 0), face = (ms) => { const s = Math.ceil(ms / 1000), two = (n) => String(n).padStart(2, '0'); return s >= 3600 ? Math.floor(s / 3600) + ':' + two(Math.floor(s / 60) % 60) + ':' + two(s % 60) : Math.floor(s / 60) + ':' + two(s % 60); };
  const keep = () => { try { if (T.run) localStorage.setItem(KEY, JSON.stringify({ ...T.run, book: W.book.id })); else localStorage.removeItem(KEY); } catch (e) { /* until the page is closed */ } };
  const draw = () => {
    clearTimeout(tick); const b = $('#timer'), n = T.later.filter((x) => !x.done).length; b.textContent = T.run ? face(left()) + (T.run.end ? '' : ' paused') : 'Timer'; b.classList.toggle('on', !!T.run); b.title = T.run ? 'Time left. Press to pause or stop' : 'Write for a set time'; $('#later').textContent = 'Later' + (n ? ' ' + n : '');
    if (T.run && T.run.end) { if (!left()) return over(); tick = setTimeout(draw, (left() % 1000) + 15); }
  };
  const over = () => {
    const { len, words } = T.run, n = W.app.total() - words, late = Date.now() - T.run.end > 60000, k = T.later.filter((x) => !x.done).length; T.run = null; keep(); draw(); if (!late) W.type.play('bell');
    W.toast('Time' + (late ? ' ran out while the book was closed' : '') + '. ' + (n > 0 ? W.count(n, 'word') + ' in ' + W.count(Math.round(len / 60000), 'minute') + '.' : W.count(Math.round(len / 60000), 'minute') + ' done.') + (k ? ' ' + W.count(k, 'thing') + ' kept for later.' : ''), k ? 'See' : null, () => T.show(true));
  };
  T.start = (minutes) => { T.run = { len: minutes * 60000, end: Date.now() + minutes * 60000, words: W.app.total() }; keep(); draw(); };
  const again = () => { if (T.run && !T.run.end) { T.run = { ...T.run, end: Date.now() + T.run.left }; delete T.run.left; keep(); draw(); } }, pause = () => { if (T.run && T.run.end) { T.run = { ...T.run, left: left() }; delete T.run.end; keep(); draw(); } };
  const lengths = () => (T.run
    ? [T.run.end ? ['Pause', pause] : ['Go on', again], ['Five minutes more', () => { if (!T.run) return; T.run.len += 300000; if (T.run.end) T.run.end += 300000; else T.run.left += 300000; keep(); draw(); }], ['Stop', () => { T.run = null; keep(); draw(); }]]
    : [...[15, 25, 45, 60].map((m) => [m + ' minutes', () => T.start(m)]), ['Another length…', async () => { const s = await W.ask('How many minutes?', { placeholder: '30', ok: 'Start' }); if (!s) return; const m = +s.replace(',', '.'); if (!(m >= 1 && m <= 600)) return W.toast('A number from 1 to 600.'); T.start(m); }]]);
  /* Where the cursor was, and back to it. */
  const place = () => { const f = document.activeElement, sel = f && f.matches && f.matches('textarea, #title') ? [f.selectionStart, f.selectionEnd] : null; return () => { if (W.app.view !== 'page' || !W.app.page) return; if (sel && f.isConnected) { f.focus(); f.setSelectionRange(...sel); } else W.editor.view.focus(); }; };
  /* The menu of the timer, with a line for a distraction: click, type, Enter. */
  T.menu = (x, y) => {
    const back = place(), n = T.later.filter((i) => !i.done).length, input = h('input', { type: 'text', placeholder: 'A distraction, for later…', 'aria-label': 'A distraction, for later', onkeydown: (e) => { if (e.key === 'Escape') { W.closeMenu(); back(); } } });
    W.menu(x, y, '', [h('form', { class: 'jot', onsubmit: (e) => { e.preventDefault(); const t = input.value.replace(/\s+/g, ' ').trim(); if (!t) return; T.put(t); W.closeMenu(); back(); W.toast('Kept for later.'); } }, input), n ? ['See the ' + W.count(n, 'thing') + ' kept', () => T.show(true)] : null, h('p', { class: 'cut' }, T.run ? 'The timer' : 'Write for…'), ...lengths()]); input.focus();
  };

  /* ---- for later ---- */
  const read = async () => { const t = await S.text('later.json'); try { const l = JSON.parse(t || '[]'); if (Array.isArray(l)) return l.filter((x) => x && typeof x.text === 'string'); } catch (e) { /* damaged */ } if (t) await S.write('conflicts/later-damaged.json', t); return []; };
  /* Changed on what stands in the file now: another window may have added to it. */
  const change = (fn) => { T.later = fn(T.later); draw(); return S.turn(async () => { T.later = fn(await read()); await S.write('later.json', JSON.stringify(T.later, null, 1)); draw(); }); };
  T.put = (text) => { const one = { id: W.rand(6), text, t: new Date().toISOString(), done: false }; return change((l) => (l.some((x) => x.id === one.id) ? l : [...l, one])); };
  /* The window: a line to write on. The list stays shut, or it would distract in its turn. */
  T.show = (list) => {
    if ($('dialog')) return; const back = place(), input = h('input', { type: 'text', placeholder: 'What came to mind?', 'aria-label': 'What came to mind?' }), body = h('div'), set = (x, more) => { change((l) => l.map((y) => (y.id === x.id ? { ...y, ...more } : y))); fill(); };
    const day = (t) => { const d = new Date(t); return Number.isNaN(+d) ? '' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }); };
    const fill = () => { const n = T.later.filter((x) => !x.done).length, items = [...T.later].sort((a, b) => a.done - b.done || String(b.t).localeCompare(String(a.t)));
      body.replaceChildren(list ? h('ul', { class: 'tasks' }, items.map((x) => h('li', { class: x.done ? 'done' : '' }, h('label', null, h('input', { type: 'checkbox', checked: !!x.done, onchange: (e) => set(x, { done: e.target.checked }) }), h('span', null, x.text)), h('footer', null, h('i', null, day(x.t)), W.app.page && !x.done && h('button', { type: 'button', title: 'Move it to the to-do list of the page you are on', onclick: async () => { await W.margin.add([{ id: W.rand(6), kind: 'todo', text: x.text, by: 'me', t: new Date().toISOString(), state: 'todo' }]); if (S.failed) return; change((l) => l.filter((y) => y.id !== x.id)); fill(); W.toast('On the to-do list of this page.'); } }, 'To do'), h('button', { type: 'button', onclick: () => { change((l) => l.filter((y) => y.id !== x.id)); fill(); } }, 'Remove'))))) : '', !list && T.later.length ? h('button', { type: 'button', class: 'plus', onclick: () => { list = true; fill(); } }, n ? 'See the ' + W.count(n, 'thing') + ' kept' : 'See what was kept') : '', list && !T.later.length ? h('p', { class: 'hint' }, 'Nothing is waiting.') : ''); };
    const d = h('dialog', { class: 'ask later' }, h('form', { onsubmit: (e) => { e.preventDefault(); const t = input.value.replace(/\s+/g, ' ').trim(); if (t) T.put(t); if (t && list) { input.value = ''; fill(); } else d.close(); } }, h('h2', null, 'For later'), input, body, h('div', { class: 'row' }, h('button', { type: 'submit', class: 'main' }, 'Keep it'), h('button', { type: 'button', onclick: () => d.close() }, list ? 'Close' : 'Back to writing'))));
    d.addEventListener('close', () => { d.remove(); back(); }); document.body.append(d); fill(); d.showModal(); input.focus();
  };

  T.open = async () => {
    T.later = (await S.turn(read)) || []; T.run = null; try { const r = JSON.parse(localStorage.getItem(KEY) || 'null'); if (r && r.book === W.book.id && r.len > 0 && (r.end > 0 || r.left > 0)) { T.run = r; delete r.book; } } catch (e) { /* none */ }
    draw();
  };
  const at = (e) => { const r = e.target.getBoundingClientRect(); return [r.left, r.bottom + 6]; };
  $('#timer').onclick = (e) => T.menu(...at(e)); $('#later').onclick = () => T.show(false); $('#later').title = 'Put a distraction here, and see to it later (' + W.editor.keyName(KEYS) + ')'; $('#timer').onmousedown = $('#later').onmousedown = (e) => e.preventDefault();
  /* On a Mac: Cmd+J; Alt changes the letter there, so with it the key itself is asked. */
  const jot = (e) => !e.shiftKey && (MAC ? (e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'j') || (e.altKey && (e.metaKey || e.ctrlKey) && e.code === 'KeyN') : e.ctrlKey && e.altKey && e.key.toLowerCase() === 'n');
  document.addEventListener('keydown', (e) => { if (jot(e) && !$('#app').hidden) { e.preventDefault(); W.closeMenu(); T.show(false); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && T.run) draw(); });
})(window.W);
