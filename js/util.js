/* Writing Interface — shared helpers and the front matter of a page. */
window.W = window.W || {};
(function (W) {
  /* Tiny DOM builder: h('div', { class: 'x', onclick: fn }, child, 'text') */
  W.h = (tag, attrs, ...kids) => {
    const el = document.createElement(tag);
    for (const k in attrs || {}) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.className = v;
      else if (k in el) el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat(9)) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c));
    return el;
  };
  W.$ = (q) => document.querySelector(q);
  W.clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
  W.rand = (n) => Array.from({ length: n }, () => 'abcdefghijkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 32)]).join('');
  W.slug = (s) => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
  W.count = (n, one, many) => n.toLocaleString() + ' ' + (n === 1 ? one : many || one + 's');

  /* Front matter: `key: value` lines, each value a bare string or JSON (valid YAML either way). */
  const val = (v) => { if (/^["\[{]/.test(v) || /^(-?\d+(\.\d+)?|true|false|null)$/.test(v)) try { return JSON.parse(v); } catch (e) { /* a bare string */ } return v; };
  const fmt = (v) => (typeof v !== 'string' ? JSON.stringify(v) : /^[A-Za-z][^:#\n"\\]*$/.test(v) && v === v.trim() && !/^(true|false|null|yes|no|on|off)$/i.test(v) ? v : JSON.stringify(v));
  W.readFile = (text) => {
    text = String(text).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    const m = /^---\n([\s\S]*?)\n---[ \t]*(?:\n|$)([\s\S]*)$/.exec(text), meta = {};
    if (!m) return { meta, body: text.trim(), head: false };
    for (const line of m[1].split('\n')) { const i = line.indexOf(':'); if (i > 0 && !/^\s*#/.test(line)) meta[line.slice(0, i).trim()] = val(line.slice(i + 1).trim()); }
    return { meta, body: m[2].trim(), head: true };
  };
  W.writeFile = (meta, body) => '---\n' + Object.entries(meta).filter(([, v]) => v != null && v !== '' && !(Array.isArray(v) && !v.length)).map(([k, v]) => k + ': ' + fmt(v)).join('\n') + '\n---\n\n' + (body ? body.trim() + '\n' : '');

  /* Small messages at the foot of the window. */
  W.toast = (text, button, fn) => {
    const el = W.h('div', { class: 'toast', role: 'status' }, W.h('span', null, text), button && W.h('button', { onclick: () => { el.remove(); fn(); } }, button));
    const box = W.$('#toasts'); box.append(el); while (box.children.length > 2) box.firstChild.remove(); setTimeout(() => el.remove(), button ? 9000 : 6000); return el;
  };
  /* A question with one line to fill in. Resolves to the text, or null. */
  W.ask = (title, o = {}) => new Promise((done) => {
    const input = W.h('input', { type: 'text', value: o.value || '', placeholder: o.placeholder || '', 'aria-label': title }), d = W.h('dialog', { class: 'ask' },
      W.h('form', { method: 'dialog', onsubmit: () => { d.returnValue = 'ok'; } }, W.h('h2', null, title), o.text && W.h('p', null, o.text), input,
        W.h('div', { class: 'row' }, W.h('button', { type: 'submit', class: 'main' }, o.ok || 'OK'), W.h('button', { type: 'button', onclick: () => d.close('') }, 'Cancel'))));
    d.addEventListener('close', () => { d.remove(); done(d.returnValue === 'ok' && (input.value.trim() || o.empty) ? input.value.trim() : null); });
    document.body.append(d); d.showModal(); input.select();
  });
  /* A list to search and choose from. find(query) gives [{ label, sub, value }]. Resolves to a value, or null. */
  W.pick = (title, placeholder, find) => new Promise((done) => {
    let hits = [], at = 0, out = null;
    const list = W.h('ul', { class: 'hits', role: 'listbox' }), input = W.h('input', { type: 'text', placeholder, 'aria-label': title });
    const choose = (i) => { if (hits[i]) { out = hits[i].value; d.close(); } };
    const draw = () => { list.replaceChildren(...hits.map((x, i) => W.h('li', { role: 'option', class: i === at ? 'at' : '', 'aria-selected': String(i === at), onclick: () => choose(i) }, W.h('b', null, x.label), x.sub && W.h('span', null, x.sub)))); const el = list.children[at]; if (el) el.scrollIntoView({ block: 'nearest' }); };
    const look = () => { hits = find(input.value.trim()).slice(0, 60); at = 0; draw(); };
    const d = W.h('dialog', { class: 'ask pick' }, W.h('h2', null, title), input, list);
    input.addEventListener('input', look);
    input.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = Math.max(0, Math.min(hits.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1))); draw(); } else if (e.key === 'Enter') { e.preventDefault(); choose(at); } });
    d.addEventListener('close', () => { d.remove(); done(out); });
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    document.body.append(d); d.showModal(); look();
  });
  W.fileName = (name) => name.replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80).replace(/^\.+|[. ]+$/g, '') || 'Book';
  /* A file for the downloads. */
  W.save = (blob, name, ending) => { const a = W.h('a', { href: URL.createObjectURL(blob), download: W.fileName(name) + ending }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
  /* A few buttons beside the pointer. */
  W.menu = (x, y, title, items) => {
    W.closeMenu(); const el = W.h('div', { id: 'menu', role: 'menu' }, title && W.h('p', null, title), items.filter(Boolean).map((i) => (i.nodeType ? i : ((label, fn) => W.h('button', { role: 'menuitem', onclick: () => { W.closeMenu(); fn(); } }, label))(...i))));
    document.body.append(el); el.style.left = Math.max(8, Math.min(x, innerWidth - el.offsetWidth - 8)) + 'px'; el.style.top = Math.max(8, Math.min(y, innerHeight - el.offsetHeight - 8)) + 'px';
  };
  W.closeMenu = () => { const m = W.$('#menu'); if (m) m.remove(); };
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest || !e.target.closest('#menu')) W.closeMenu(); }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') W.closeMenu(); });
})(window.W);
