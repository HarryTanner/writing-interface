/* Writing Interface — what makes it a typewriter: the line you type on stays where it is and the paper moves; each letter
   strikes the page; keys, carriage and margin bell can be heard. Sounds are made here, there are no recordings. */
(function (W) {
  const T = (W.type = { sound: true }), KEY = 'writing-interface-sound', { Plugin, PluginKey, Decoration, DecorationSet } = PM;
  try { T.sound = localStorage.getItem(KEY) !== 'off'; } catch (e) { /* on */ }
  T.setSound = (on) => { T.sound = on; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) { /* for now */ } };

  /* ---- sound ---- */
  let ac = null, noise = null;
  const audio = () => {
    if (!T.sound) return null;
    if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ac = new A(); noise = ac.createBuffer(1, ac.sampleRate * 0.2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  };
  const env = (at, peak, len) => { const g = ac.createGain(); g.gain.setValueAtTime(peak, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len); g.connect(ac.destination); return g; };
  const click = (at, freq, peak, len, q = 1.2) => { const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; s.connect(f); f.connect(env(at, peak, len)); s.start(at, Math.random() * 0.1, len); };
  const tone = (at, freq, peak, len, type = 'sine') => { const o = ac.createOscillator(); o.type = type; o.frequency.value = freq; o.connect(env(at, peak, len)); o.start(at); o.stop(at + len); };
  const near = (x, by) => x * (1 + (Math.random() - 0.5) * by);
  T.play = (what) => {
    if (!audio()) return; const t = ac.currentTime + 0.001;
    if (what === 'key') { click(t, near(2600, 0.3), near(0.32, 0.4), 0.03); tone(t, near(170, 0.2), 0.09, 0.04, 'triangle'); click(t + 0.045, near(1500, 0.3), 0.05, 0.02); }
    else if (what === 'space') { click(t, near(900, 0.2), 0.22, 0.04); tone(t, near(110, 0.1), 0.1, 0.05, 'triangle'); }
    else if (what === 'back') click(t, near(1300, 0.2), 0.12, 0.03);
    else if (what === 'return') { for (let i = 0; i < 7; i++) click(t + i * 0.022, 3200 - i * 90, 0.07, 0.012, 3); click(t + 0.17, 700, 0.3, 0.06); tone(t + 0.17, 90, 0.16, 0.08, 'triangle'); }
    else if (what === 'bell') { tone(t, 2093, 0.07, 0.9); tone(t, 5274, 0.025, 0.5); }
  };

  /* ---- the letter striking the page ---- */
  const key = new PluginKey('strike'), calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const typed = (tr) => { if (!tr.docChanged || tr.getMeta('history$') || tr.getMeta('paste') || tr.steps.length !== 1) return null; const s = tr.steps[0]; return s instanceof PM.ReplaceStep && s.from === s.to && s.slice.size === 1 && s.slice.content.firstChild.isText ? s : null; };
  T.strike = () => new Plugin({
    key,
    state: {
      init: () => DecorationSet.empty,
      apply: (tr, set) => { if (tr.getMeta(key)) return DecorationSet.empty; set = set.map(tr.mapping, tr.doc); const s = typed(tr); return s ? set.add(tr.doc, [Decoration.inline(s.from, s.from + 1, { class: 'struck' }, { inclusiveStart: false, inclusiveEnd: false })]) : set; },
    },
    props: { decorations(s) { return calm() ? null : key.getState(s); } },
    view: () => { let t = null; return { update: (v) => { if (key.getState(v.state) === DecorationSet.empty) return; clearTimeout(t); t = setTimeout(() => { if (!v.isDestroyed && !v.composing) v.dispatch(v.state.tr.setMeta(key, true).setMeta('addToHistory', false)); }, 350); }, destroy: () => clearTimeout(t) }; },
  });

  /* ---- the line that stays where it is ---- */
  const LINE = 0.52; let anim = 0, goal = null, rang = null;
  T.hold = (view, desk, at) => {
    const rect = at || view.coordsAtPos(view.state.selection.head), box = desk.getBoundingClientRect(), to = Math.round(desk.scrollTop + rect.top - box.top - box.height * LINE);
    if (goal !== null && Math.abs(goal - to) < 2 && anim) return;
    if (Math.abs(to - desk.scrollTop) < 2) return;
    cancelAnimationFrame(anim); goal = to; const from = desk.scrollTop, t0 = performance.now(), len = calm() ? 0 : 110;
    const step = (t) => { const u = len ? Math.min(1, Math.max(0, (t - t0) / len)) : 1; desk.scrollTop = from + (to - from) * u; if (u < 1) anim = requestAnimationFrame(step); else { anim = 0; goal = null; } };
    anim = requestAnimationFrame(step);
  };
  /* The bell, once a line, a few letters before the margin. */
  T.margin = (view) => {
    const c = view.coordsAtPos(view.state.selection.head), box = view.dom.getBoundingClientRect(), left = box.right - c.left, line = Math.round(c.top + (goal === null ? 0 : 0));
    if (left > box.width * 0.5) rang = null; else if (left < box.width * 0.12 && !rang) { rang = line || 1; T.play('bell'); }
  };
  T.heard = (e) => { if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return; if (e.key === 'Enter') T.play('return'); else if (e.key === ' ') T.play('space'); else if (e.key === 'Backspace' || e.key === 'Delete') T.play('back'); else if (e.key.length === 1) T.play('key'); };
})(window.W);
