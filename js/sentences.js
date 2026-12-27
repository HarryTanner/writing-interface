/* Writing Interface — sentences. The history records paragraphs; what became of one sentence is worked out from that, by following it
   back from record to record: through changes to its words, to another place, and to another paragraph. Nothing more is written down. */
(function (W) {
  const T = (W.sentences = {}), { md } = W, H = W.history, GLUE = '\ufffc';     // stands for a footnote or a citation, which are one character long
  const TITLE = /(?:^|[\s("'“‘])(?:e\.g|i\.e|cf|viz|vs|dr|mr|mrs|ms|prof|st|eds?|trans|[A-HJ-Z]|(?:[A-Z]\.)+[A-Z])$/i, NUMBER = /(?:^|[\s("'“‘])(?:pp?|vols?|ch|nos?|figs?|nn?|ll?|secs?|arts?|ca?|bk|pt)$/i;
  /* Where the sentences of a block stand: [{ from, to, text }], the text as Markdown. */
  T.cut = (block) => {
    const s = block.textBetween(0, block.content.size, null, (n) => (n.type.name === 'break' ? '\n' : GLUE)), out = [], re = /[.!?…]+["'”’»)\]\ufffc]*(?=\s)|[。！？]+|\n/g; let from = 0, m;
    const add = (to) => { let a = from, z = to; while (a < z && /\s/.test(s[a])) a++; while (z > a && /\s/.test(s[z - 1])) z--; if (z > a) out.push({ from: a, to: z, text: md.inline(block.cut(a, z)) }); from = to; };
    while ((m = re.exec(s))) {
      const end = m.index + m[0].length, next = /^\s*["'“‘(«]*(.?)/.exec(s.slice(end, end + 20))[1], before = s.slice(Math.max(0, m.index - 14), m.index);
      if (m[0] !== '\n' && next && ((next !== next.toUpperCase()) || (m[0][0] === '.' && m[0][1] !== '.' && (/^[A-Z]$/.test(before.slice(-1)) ? /(?:^|[\s(."'“‘])[A-HJ-Z]$/.test(before) : TITLE.test(before)) || (m[0][0] === '.' && NUMBER.test(before) && /[\divxlc]/.test(next))))) continue;
      add(end);
    }
    add(s.length); return out;
  };
  const known = new Map(), of = (text) => { let x = known.get(text); if (!x) { if (known.size > 4000) known.clear(); x = text ? T.cut(md.read(text).firstChild).map((c) => c.text) : []; known.set(text, x); } return x; };
  T.of = of;

  const words = (s) => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  /* How alike two sentences are, from 0 to 1. */
  const alike = T.alike = (a, b) => {
    if (a === b) return 1; const x = words(a), y = words(b), n = new Map(); if (!x.length || !y.length) return 0; const [s, l] = a.length < b.length ? [a, b] : [b, a]; if (s.length > 2 && l.startsWith(s)) return .9;
    for (const w of x) n.set(w, (n.get(w) || 0) + 1); let both = 0; for (const w of y) if (n.get(w)) { both++; n.set(w, n.get(w) - 1); } return (2 * both) / (x.length + y.length);
  };
  /* The longest run of things two lists have in common, in order: [[i, j]]. */
  const common = (a, b) => {
    const out = []; let s = 0, x = a.length, y = b.length; while (s < x && s < y && a[s] === b[s]) out.push([s, s++]); const tail = []; while (x > s && y > s && a[x - 1] === b[y - 1]) tail.unshift([--x, --y]);
    const w = y - s + 1, t = new Uint16Array((x - s + 1) * w); for (let i = x - 1; i >= s; i--) for (let j = y - 1; j >= s; j--) t[(i - s) * w + j - s] = a[i] === b[j] ? t[(i - s + 1) * w + j - s + 1] + 1 : Math.max(t[(i - s + 1) * w + j - s], t[(i - s) * w + j - s + 1]);
    for (let i = s, j = s; i < x && j < y;) if (a[i] === b[j]) out.push([i++, j++]); else if (t[(i - s + 1) * w + j - s] >= t[(i - s) * w + j - s + 1]) i++; else j++;
    return [...out, ...tail];
  };
  /* For each sentence of the new text, which of the old it was, or -1. */
  const align = T.align = (old, now) => {
    const to = now.map(() => -1), used = new Set(), pair = (i, j) => { to[j] = i; used.add(i); }, fixed = common(old, now); fixed.forEach(([i, j]) => pair(i, j));
    now.forEach((t, j) => { if (to[j] < 0) { const i = old.findIndex((o, k) => o === t && !used.has(k)); if (i >= 0) pair(i, j); } });          // moved
    let a = 0, b = 0; for (const [i, j] of [...fixed, [old.length, now.length]]) {
      const left = [], right = []; for (let k = a; k < i; k++) if (!used.has(k)) left.push(k); for (let k = b; k < j; k++) if (to[k] < 0) right.push(k); a = i + 1; b = j + 1;
      if (left.length === 1 && right.length === 1) { pair(left[0], right[0]); continue; }                                                     // one gone, one come, in the same place
      const best = []; for (const x of left) for (const y of right) { const s = alike(old[x], now[y]); if (s >= .35) best.push([s, x, y]); }
      for (const [, x, y] of best.sort((p, q) => q[0] - p[0])) if (!used.has(x) && to[y] < 0) pair(x, y);
    }
    return to;
  };

  /* Each record with what the paragraphs it touched were before. */
  const steps = (page) => {
    const b = H.of(page), last = new Map(); if (!b) return [];
    return b.list.map((e) => { const was = new Map(), now = new Map(); for (const id in e.set || {}) { was.set(id, last.get(id) || ''); now.set(id, e.set[id]); last.set(id, e.set[id]); } for (const id of e.del || []) { was.set(id, last.get(id) || ''); now.set(id, ''); last.delete(id); } return { t: e.t, was, now }; });
  };
  const ended = (s) => /[.!?…。！？]["'”’»)\]*]*(?:\^\[.*\]|\[@[^\]]*\])*$/.test(s);
  /* Sentences a record took out of any paragraph and that did not stay there: [{ id, i, text }]. */
  const lost = (s) => { const out = []; for (const [id, was] of s.was) { if (s.now.get(id) === was) continue; const old = of(was), kept = new Set(align(old, of(s.now.get(id)))); old.forEach((text, i) => { if (!kept.has(i)) out.push({ id, i, text }); }); } return out; };

  /* What the sentence `at` of a block was before, newest first: [{ t, text }]. blocks: the page as it is, [{ id, text }]. The first is as it is now. */
  T.versions = (page, blocks, id, at) => {
    const live = new Map(blocks.map((b) => [b.id, b.text])), text = of(live.get(id) || '')[at]; if (text == null) return [];
    const list = steps(page), last = H.of(page) ? H.of(page).last : new Map(), was = new Map(), now = new Map(); for (const k of new Set([...live.keys(), ...last.keys()])) if (live.get(k) !== last.get(k)) { was.set(k, last.get(k) || ''); now.set(k, live.get(k) || ''); }
    if (now.size) list.push({ t: new Date().toISOString(), was, now });
    const out = []; let cur = { id, i: at, text }, gone = false, t = list.length ? list[list.length - 1].t : null;
    for (let n = list.length - 1; n >= 0; n--) {
      const s = list[n]; let from = null;
      if (gone) { from = lost(s).find((x) => x.text === cur.text) || null; if (!from) continue; gone = false; cur = from; continue; }
      if (!s.now.has(cur.id)) continue;
      const old = of(s.was.get(cur.id)), i = align(old, of(s.now.get(cur.id)))[cur.i]; if (i >= 0) from = { id: cur.id, i, text: old[i] };
      else { const others = lost(s).map((x) => [alike(x.text, cur.text), x]).filter(([k]) => k >= .5).sort((a, b) => b[0] - a[0]); if (others.length) from = others[0][1]; }
      if (!from) { t = s.t; gone = true; out.push({ t, text: cur.text }); continue; }
      if (from.text !== cur.text) out.push({ t: s.t, text: cur.text }); cur = from;
    }
    if (!gone) out.push({ t: list.length ? list[0].t : t, text: cur.text });
    /* Not each stage of typing it, nor the same words twice. */
    const seen = new Set(); return out.filter((v, k) => { if (seen.has(v.text)) return false; seen.add(v.text); return !k || ended(v.text) || !out.slice(0, k).some((n) => n.text.startsWith(v.text)); });
  };
  /* Sentences taken out of a block, newest first: [{ t, text, after: the sentence before it }]. */
  T.removed = (page, blocks, id) => {
    const here = new Set(blocks.flatMap((b) => of(b.text))), mine = of((blocks.find((b) => b.id === id) || {}).text || ''), out = new Map();
    for (const s of steps(page)) { if (!s.now.has(id) || !s.now.get(id)) continue; const old = of(s.was.get(id)); for (const x of lost(s)) if (x.id === id && words(x.text).length > 1) { out.delete(x.text); out.set(x.text, { t: s.t, text: x.text, after: old[x.i - 1] || null }); } }
    return [...out.values()].filter((x) => !here.has(x.text) && !mine.some((m) => alike(m, x.text) >= .8)).reverse();
  };
  /* The words of `a`, each run with whether it is missing from `b`: [[text, differs]]. */
  T.diff = (a, b) => {
    const x = a.match(/\s+|[^\s]+/g) || [], y = b.match(/\s+|[^\s]+/g) || [], out = []; if (x.length * y.length > 4e6) return [[a, false]]; const same = new Set(common(x, y).map(([i]) => i));
    x.forEach((w, i) => { const d = !same.has(i) && /\S/.test(w), p = out[out.length - 1]; if (p && (p[1] === d || !/\S/.test(w))) p[0] += w; else out.push([w, d]); }); return out;
  };
})(window.W);
