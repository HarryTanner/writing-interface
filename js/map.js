/* Writing Interface — the map of the book, after the star map of Second Brain: silver tube lines on black. Pages are typed cards,
   questions are stations. It knows nothing of files: it draws { nodes, edges } and reports clicks, moves and new lines. */
(function (W) {
  const GRID = 20, PAPER = '#f1ead8', INK = '#26221c', SILVER = '#cfd6e0', GOLD = '#ffd591', FONT = '"Courier Prime", Courier, monospace';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mod = (a, n) => ((a % n) + n) % n;
  const CW = 260, QW = 230;
  /* Horizontal or vertical, then 45°: the tube-map bend. */
  const octo = (a, b) => { const dx = b.x - a.x, dy = b.y - a.y, ax = Math.abs(dx), ay = Math.abs(dy), d = Math.min(ax, ay); return d < 1 || Math.abs(ax - ay) < 1 ? [a, b] : [a, ax > ay ? { x: a.x + Math.sign(dx) * (ax - d), y: a.y } : { x: a.x, y: a.y + Math.sign(dy) * (ay - d) }, b]; };
  const inside = (p, r) => p.x > r.x0 && p.x < r.x1 && p.y > r.y0 && p.y < r.y1;
  /* Cut the part of a line that runs under the box it ends in. */
  const cut = (pts, r) => { const out = [...pts]; while (out.length > 2 && inside(out[out.length - 2], r)) out.pop(); let a = out[out.length - 2], b = out[out.length - 1]; if (inside(a, r)) return null; for (let i = 0; i < 24; i++) { const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; if (inside(m, r)) b = m; else a = m; } out[out.length - 1] = a; return out; };
  const away = (p, a, b) => { const l = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1, u = clamp(((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l, 0, 1); return Math.hypot(p.x - a.x - u * (b.x - a.x), p.y - a.y - u * (b.y - a.y)); };

  class BookMap {
    constructor(canvas) {
      this.c = canvas; this.g = canvas.getContext('2d'); this.cam = { x: 0, y: 0, k: 1 }; this.nodes = []; this.edges = []; this.by = new Map(); this.sel = null; this.hot = null; this.hotEdge = null; this.line = null; this.on = {};
      let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      this.stars = Array.from({ length: 420 }, () => ({ x: rnd(), y: rnd(), s: rnd() < 0.08 ? 2 : 1, a: 0.12 + rnd() * 0.5, p: 0.02 + rnd() * 0.1 }));
      this._bind(); new ResizeObserver(() => { this.size(); this.draw(); }).observe(canvas); this.size();
    }
    size() { const d = (this.dpr = devicePixelRatio || 1); this.w = this.c.clientWidth; this.h = this.c.clientHeight; this.c.width = this.w * d; this.c.height = this.h * d; }
    wrap(text, width, font, most) { const g = this.g; g.font = font; const out = []; let line = ''; for (const w of String(text).split(/\s+/)) { const t = line ? line + ' ' + w : w; if (line && g.measureText(t).width > width) { out.push(line); line = w; } else line = t; } if (line) out.push(line); if (out.length > most) { out.length = most; out[most - 1] = out[most - 1].slice(0, -1) + '…'; } return out; }
    /* nodes: { id, kind: page | question, x, y, title, sub, foot, trouble }, edges: { a, b, faint }; a depends on b. */
    set(nodes, edges) {
      for (const n of nodes) {
        const q = n.kind === 'question', w = q ? QW : CW;
        n.t = this.wrap(q ? n.title : n.title.toUpperCase(), w - 32, 'bold 15px ' + FONT, 4); n.s = n.sub ? this.wrap(n.sub, w - 32, '13px ' + FONT, 3) : [];
        n.w = w; n.h = 28 + n.t.length * 19 + (n.s.length ? 8 + n.s.length * 17 : 0) + (q ? 0 : 26);
      }
      this.nodes = nodes; this.edges = edges; this.hot = this.hotEdge = null; this.by = new Map(nodes.map((n) => [n.id, n])); this.draw();
    }
    box(n, by = 0) { return { x0: n.x - n.w / 2 - by, x1: n.x + n.w / 2 + by, y0: n.y - n.h / 2 - by, y1: n.y + n.h / 2 + by }; }
    grip(n) { return { x: n.x, y: n.y + n.h / 2 + 13 }; }
    world(sx, sy) { return { x: (sx - this.w / 2) / this.cam.k + this.cam.x, y: (sy - this.h / 2) / this.cam.k + this.cam.y }; }
    screen(p) { return [(p.x - this.cam.x) * this.cam.k + this.w / 2, (p.y - this.cam.y) * this.cam.k + this.h / 2]; }
    at(p, by = 0) { for (let i = this.nodes.length - 1; i >= 0; i--) if (inside(p, this.box(this.nodes[i], by))) return this.nodes[i]; return null; }
    route(e) { const a = this.by.get(e.a), b = this.by.get(e.b); if (!a || !b) return null; const one = cut(e.faint ? [a, b] : octo(a, b), this.box(b, 5)); if (!one) return null; const two = cut(one.reverse(), this.box(a, 5)); return two && two.reverse(); }
    edgeAt(p) { let best = null, d0 = 9 / this.cam.k; for (const e of this.edges) { if (e.faint) continue; const r = this.route(e); if (r) for (let i = 1; i < r.length; i++) { const d = away(p, r[i - 1], r[i]); if (d < d0) { d0 = d; best = e; } } } return best; }
    /* The nearest place where a new thing covers nothing. */
    free(x, y, w = CW, h = 130) {
      const ok = (x, y) => this.nodes.every((n) => n.x == null || Math.abs(n.x - x) > (n.w + w) / 2 + 30 || Math.abs(n.y - y) > (n.h + h) / 2 + 40), snap = (v) => Math.round(v / GRID) * GRID;
      for (let r = 0; r < 60; r++) for (let i = 0; i < Math.max(1, r * 6); i++) { const t = Math.PI / 2 + (i / Math.max(1, r * 6)) * Math.PI * 2, p = [snap(x + Math.cos(t) * r * 60), snap(y + Math.sin(t) * r * 50)]; if (ok(...p)) return p; }
      return [snap(x), snap(y)];
    }
    fit() { if (!this.nodes.length) { this.cam = { x: 0, y: 0, k: 1 }; return this.draw(); } const b = this.nodes.map((n) => this.box(n)), x0 = Math.min(...b.map((r) => r.x0)), x1 = Math.max(...b.map((r) => r.x1)), y0 = Math.min(...b.map((r) => r.y0)), y1 = Math.max(...b.map((r) => r.y1)); this.cam = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, k: clamp(Math.min(this.w / (x1 - x0 + 120), this.h / (y1 - y0 + 140)), 0.08, 1.1) }; this.draw(); this.on.view && this.on.view(); }
    zoom(sx, sy, f) { const p = this.world(sx, sy); this.cam.k = clamp(this.cam.k * f, 0.08, 3); this.cam.x = p.x - (sx - this.w / 2) / this.cam.k; this.cam.y = p.y - (sy - this.h / 2) / this.cam.k; this.draw(); this.on.view && this.on.view(); }

    _bind() {
      const c = this.c; let down = null, last = null; const pos = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      const gripAt = (p) => this.nodes.find((n) => (n === this.hot || n.id === this.sel) && Math.hypot(p.x - this.grip(n).x, p.y - this.grip(n).y) < 14);
      c.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return; const [sx, sy] = pos(e), p = this.world(sx, sy), g = gripAt(p), n = g || this.at(p); c.setPointerCapture(e.pointerId);
        down = { sx, sy, n, draw: !!g || (n && e.shiftKey), off: n && { x: n.x - p.x, y: n.y - p.y }, cam: { ...this.cam }, moved: false };
      });
      c.addEventListener('pointermove', (e) => {
        const [sx, sy] = pos(e), p = this.world(sx, sy);
        if (!down) { const g = gripAt(p), n = g || this.at(p, 0) || (this.hot && inside(p, { ...this.box(this.hot, 6), y1: this.hot.y + this.hot.h / 2 + 30 }) ? this.hot : null), ed = n ? null : this.edgeAt(p); if (n !== this.hot || ed !== this.hotEdge) { this.hot = n; this.hotEdge = ed; this.draw(); } c.style.cursor = g ? 'crosshair' : n || ed ? 'pointer' : 'grab'; return; }
        if (!down.moved && Math.hypot(sx - down.sx, sy - down.sy) < 5) return; down.moved = true;
        if (down.draw) { const to = this.at(p, 8); this.line = { a: down.n, p, b: to !== down.n ? to : null }; }
        else if (down.n) { down.n.x = Math.round((p.x + down.off.x) / GRID) * GRID; down.n.y = Math.round((p.y + down.off.y) / GRID) * GRID; }
        else { c.style.cursor = 'grabbing'; this.cam.x = down.cam.x - (sx - down.sx) / this.cam.k; this.cam.y = down.cam.y - (sy - down.sy) / this.cam.k; this.on.view && this.on.view(); }
        this.draw();
      });
      const up = (e) => {
        if (!down) return; const d = down, l = this.line, [sx, sy] = pos(e), p = this.world(sx, sy); down = null; this.line = null; this.draw();
        if (e.type === 'pointercancel') return;
        if (d.draw && d.moved) return l && l.b ? this.on.connect(l.a.id, l.b.id) : this.on.dangle && this.on.dangle(d.n.id, p, e);
        if (d.moved) return d.n && this.on.move(d.n);
        const now = performance.now(), twice = d.n && last && last.id === d.n.id && now - last.t < 400; last = d.n ? { id: d.n.id, t: now } : null;
        if (twice) return this.on.open(d.n.id); const ed = !d.n && this.edgeAt(p); if (ed) return this.on.edge(ed, p, e); this.on.click(d.n ? d.n.id : null, p);
      };
      c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
      c.addEventListener('dblclick', (e) => { const p = this.world(...pos(e)); if (!this.at(p) && !this.edgeAt(p)) this.on.empty(p); });
      c.addEventListener('wheel', (e) => { e.preventDefault(); const [sx, sy] = pos(e); if (e.ctrlKey || Math.abs(e.deltaY) >= 50) this.zoom(sx, sy, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015))); else { this.cam.x += e.deltaX / this.cam.k; this.cam.y += e.deltaY / this.cam.k; this.draw(); this.on.view && this.on.view(); } }, { passive: false });
    }

    draw() { if (!this._f) this._f = requestAnimationFrame(() => { this._f = 0; this._draw(); }); }
    _path(pts) { const g = this.g; g.beginPath(); g.moveTo(pts[0].x, pts[0].y); if (pts.length === 3) { const [a, m, b] = pts; g.arcTo(m.x, m.y, b.x, b.y, Math.min(18, Math.hypot(m.x - a.x, m.y - a.y) / 2, Math.hypot(b.x - m.x, b.y - m.y) / 2)); } const z = pts[pts.length - 1]; g.lineTo(z.x, z.y); g.stroke(); }
    _arrow(pts, color) { const g = this.g, b = pts[pts.length - 1], a = pts[pts.length - 2], t = Math.atan2(b.y - a.y, b.x - a.x); g.fillStyle = color; g.beginPath(); g.moveTo(b.x, b.y); for (const s of [-0.42, 0.42]) g.lineTo(b.x - 15 * Math.cos(t + s), b.y - 15 * Math.sin(t + s)); g.closePath(); g.fill(); }
    _say(text, x, y) { const g = this.g; g.font = '13px ' + FONT; const w = g.measureText(text).width; g.fillStyle = 'rgba(4,5,10,.92)'; g.fillRect(x - w / 2 - 8, y - 12, w + 16, 24); g.fillStyle = GOLD; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y + 1); }
    _draw() {
      const g = this.g, { w, h, cam } = this, k = cam.k;
      g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.fillStyle = '#04050a'; g.fillRect(0, 0, w, h);
      for (const s of this.stars) { g.globalAlpha = s.a; g.fillStyle = '#fff'; g.fillRect(mod(s.x * w - cam.x * k * s.p, w), mod(s.y * h - cam.y * k * s.p, h), s.s, s.s); } g.globalAlpha = 1;
      g.translate(w / 2, h / 2); g.scale(k, k); g.translate(-cam.x, -cam.y); g.lineCap = 'round'; g.lineJoin = 'round';
      for (const e of this.edges) {
        const r = this.route(e); if (!r) continue;
        if (e.faint) { g.strokeStyle = 'rgba(255,213,145,.45)'; g.lineWidth = 1.2; g.setLineDash([2, 6]); this._path(r); g.setLineDash([]); continue; }
        const on = e === this.hotEdge, near = this.sel && (e.a === this.sel || e.b === this.sel), col = e.bad ? '#ff9f85' : on || near ? '#ffffff' : SILVER; g.strokeStyle = col; g.lineWidth = on ? 4.5 : 3; if (on || near) { g.shadowColor = '#8fb8ff'; g.shadowBlur = 10; } this._path(r); g.shadowBlur = 0; this._arrow(r, col);
      }
      for (const n of this.nodes) this._node(n);
      if (this.hotEdge) { const e = this.hotEdge, r = this.route(e); if (r) { const m = r.length === 3 ? r[1] : { x: (r[0].x + r[1].x) / 2, y: (r[0].y + r[1].y) / 2 }; this._say(this.words(e.a, e.b), m.x, m.y - 24); } }
      const l = this.line; if (l) { const to = l.b || l.p; g.strokeStyle = GOLD; g.lineWidth = 3; g.setLineDash([8, 7]); let r = octo(l.a, to); r = cut(r.reverse(), this.box(l.a, 5)); r = r && r.reverse(); if (r && l.b) r = cut(r, this.box(l.b, 5)); if (r) { this._path(r); g.setLineDash([]); this._arrow(r, GOLD); } g.setLineDash([]); this._say(l.b ? this.words(l.a.id, l.b.id) : '“' + W.clip(l.a.title, 28) + '” depends on…', l.b ? l.b.x : l.p.x, l.b ? this.box(l.b).y0 - 24 : l.p.y - 30); }
    }
    words(a, b) { return '“' + W.clip(this.by.get(a).title, 28) + '” depends on “' + W.clip(this.by.get(b).title, 28) + '”'; }
    _node(n) {
      const g = this.g, r = this.box(n), hot = n === this.hot, sel = n.id === this.sel, q = n.kind === 'question', x = r.x0 + (q ? 34 : 16); let y = r.y0 + 24;
      if (this.line && this.line.b === n) { g.shadowColor = GOLD; g.shadowBlur = 26; } else if (hot || sel) { g.shadowColor = '#8fb8ff'; g.shadowBlur = 20; }
      if (q) { g.fillStyle = 'rgba(4,5,10,.94)'; g.fillRect(r.x0, r.y0, n.w, n.h); g.strokeStyle = sel ? '#fff' : 'rgba(201,160,255,.7)'; g.lineWidth = sel ? 2.5 : 1.5; g.setLineDash([5, 5]); g.strokeRect(r.x0, r.y0, n.w, n.h); g.setLineDash([]); g.shadowBlur = 0; g.beginPath(); g.arc(r.x0 + 17, r.y0 + 20, 7, 0, 7); g.strokeStyle = '#eef2f7'; g.lineWidth = 2.5; g.stroke(); g.beginPath(); g.arc(r.x0 + 17, r.y0 + 20, 2.6, 0, 7); g.fillStyle = '#c9a0ff'; g.fill(); }
      else { g.fillStyle = PAPER; g.fillRect(r.x0, r.y0, n.w, n.h); g.shadowBlur = 0; if (sel) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(r.x0 - 3, r.y0 - 3, n.w + 6, n.h + 6); } }
      g.shadowBlur = 0; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillStyle = q ? '#eef2f7' : INK; g.font = 'bold 15px ' + FONT; for (const t of n.t) { g.fillText(t, x, y); y += 19; }
      if (n.s.length) { y += 6; g.font = '13px ' + FONT; g.fillStyle = q ? '#aab3c2' : '#5b5345'; for (const t of n.s) { g.fillText(t, x, y); y += 17; } }
      if (!q) { g.font = '12px ' + FONT; g.fillStyle = n.trouble ? '#a3321f' : '#857a66'; g.fillText(n.trouble ? '! ' + n.foot : n.foot, x, r.y1 - 15); if (n.no) { g.textAlign = 'right'; g.fillText(String(n.no), r.x1 - 14, r.y1 - 15); } }
      if ((hot || sel) && !this.line) { const p = this.grip(n); g.fillStyle = GOLD; g.beginPath(); g.arc(p.x, p.y, 8, 0, 7); g.fill(); g.strokeStyle = '#04050a'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(p.x, p.y - 4); g.lineTo(p.x, p.y + 4); g.moveTo(p.x - 3, p.y + 1); g.lineTo(p.x, p.y + 4); g.lineTo(p.x + 3, p.y + 1); g.stroke(); }
    }
  }
  W.BookMap = BookMap;
})(window.W);
