/* Writing Interface — the history. Every change to a paragraph is one more line in history/<page>.jsonl; nothing in it is ever
   altered. Each line carries the fingerprint (SHA-256) of the line before, so a line changed or taken out later shows.
     { t: when, set: { id: text }, del: [ids], order: [ids], prev, hash }
   Because paragraphs are recorded singly, one can be put back without touching the rest. */
(function (W) {
  const H = (W.history = {}), hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
  const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const path = (id) => 'history/' + id + '.jsonl';
  const books = new Map();                       // page id -> { list, last: Map(id -> text), order, hash, broken }
  const apply = (b, e) => { for (const id in e.set || {}) b.last.set(id, e.set[id]); for (const id of e.del || []) b.last.delete(id); if (e.order) b.order = e.order; b.hash = e.hash; b.list.push(e); };
  H.open = async (id) => {
    if (books.has(id)) return books.get(id);
    const b = { list: [], last: new Map(), order: [], hash: '', broken: 0 }, text = (await W.store.text(path(id))) || '';
    for (const line of text.split('\n')) {
      if (!line.trim()) continue;
      let e; try { e = JSON.parse(line); } catch (x) { b.broken = b.broken || b.list.length + 1; continue; }
      const { hash, ...rest } = e; if (!b.broken && (rest.prev !== b.hash || hash !== (await sha(JSON.stringify(rest))))) b.broken = b.list.length + 1;
      apply(b, e);
    }
    books.set(id, b); return b;
  };
  /* Record how the blocks [{ id, text }] differ from the last record. Called inside W.store.turn. */
  H.record = async (id, blocks) => {
    const b = await H.open(id), now = new Map(blocks.map((x) => [x.id, x.text])), set = {}, order = blocks.map((x) => x.id), e = { t: new Date().toISOString() };
    for (const [k, t] of now) if (b.last.get(k) !== t) set[k] = t;
    const del = [...b.last.keys()].filter((k) => !now.has(k));
    if (Object.keys(set).length) e.set = set; if (del.length) e.del = del; if (order.join() !== b.order.join()) e.order = order;
    if (!e.set && !e.del && !e.order) return false;
    e.prev = b.hash; e.hash = await sha(JSON.stringify(e));
    await W.store.write(path(id), JSON.stringify(e) + '\n', true); apply(b, e); return true;
  };
  H.forget = () => books.clear();
  H.of = (id) => books.get(id) || null;
  /* Versions of one paragraph, newest first. */
  H.versions = (page, id) => { const b = books.get(page); return b ? b.list.filter((e) => e.set && e.set[id] != null).map((e) => ({ t: e.t, text: e.set[id] })).reverse() : []; };
  /* Paragraphs that are no longer there, newest first, each as it last was. */
  H.removed = (page) => {
    const b = books.get(page), text = new Map(), gone = new Map(); if (!b) return [];
    for (const e of b.list) { for (const id in e.set || {}) { text.set(id, e.set[id]); gone.delete(id); } for (const id of e.del || []) { gone.delete(id); gone.set(id, { id, t: e.t, text: text.get(id) || '' }); } }
    return [...gone.values()].filter((x) => x.text).reverse();
  };
})(window.W);
