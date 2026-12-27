/* Writing Interface — the book: its order, and whether the order agrees with what depends on what.
   page.needs lists the pages it depends on. The order is the writer's own; the arrows only advise. */
(function (W) {
  const book = (W.book = { title: '', order: [], places: {}, view: null });
  const live = (pages) => new Map(pages.map((p) => [p.id, p]));
  /* The writer's order, with pages it does not mention at the end. */
  book.listed = (pages, order) => { const by = live(pages), out = (order || []).filter((id, i, a) => by.has(id) && a.indexOf(id) === i); return [...out, ...pages.map((p) => p.id).filter((id) => !out.includes(id))]; };
  /* The same order changed as little as possible so that everything comes after what it depends on. */
  book.sorted = (pages, order) => {
    const by = live(pages), left = book.listed(pages, order), out = [];
    while (left.length) { let i = left.findIndex((id) => (by.get(id).needs || []).every((n) => !by.has(n) || n === id || out.includes(n))); if (i < 0) i = 0; out.push(left.splice(i, 1)[0]); }   // a circle: as it was
    return out;
  };
  const reaches = (by, from, to) => { const seen = new Set(), todo = [from]; while (todo.length) { const id = todo.pop(); if (seen.has(id) || !by.has(id)) continue; seen.add(id); for (const n of by.get(id).needs || []) { if (n === to) return true; todo.push(n); } } return false; };
  book.circular = (pages, a, b) => reaches(live(pages), b, a);
  /* id -> what is wrong with where it stands, in words. */
  book.troubles = (pages, order) => {
    const by = live(pages), at = new Map(book.listed(pages, order).map((id, i) => [id, i])), out = new Map();
    for (const p of pages) for (const n of p.needs || []) {
      if (!by.has(n) || n === p.id) continue;
      const t = '“' + W.clip(by.get(n).title, 40) + '”', why = reaches(by, n, p.id) ? 'This and ' + t + ' depend on each other.' : at.get(n) > at.get(p.id) ? 'Comes before ' + t + ', which it depends on.' : null;
      if (why) out.set(p.id, [...(out.get(p.id) || []), why]);
    }
    return out;
  };
})(window.W);
