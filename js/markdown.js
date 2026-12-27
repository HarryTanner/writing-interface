/* Writing Interface — what a page is made of, and how it is written down as Markdown.
   A page is a flat row of blocks: paragraphs, headings and quotations. Each has an id that never changes, written at its end
   as ^id (as Obsidian does), so links, comments and the history can point at one paragraph. Footnotes stand in the text: ^[like this]. */
(function (W) {
  const id = { id: { default: null } }, dom = (el) => ({ id: el.getAttribute('data-id') || null });
  const schema = new PM.Schema({
    nodes: {
      doc: { content: 'block+' },
      paragraph: { group: 'block', content: 'inline*', attrs: id, parseDOM: [{ tag: 'p', getAttrs: dom }], toDOM: (n) => ['p', { 'data-id': n.attrs.id }, 0] },
      heading: { group: 'block', content: 'inline*', defining: true, attrs: { ...id, level: { default: 1 } }, parseDOM: [1, 2, 3, 4, 5, 6].map((l) => ({ tag: 'h' + l, getAttrs: (el) => ({ ...dom(el), level: Math.min(l, 3) }) })), toDOM: (n) => ['h' + n.attrs.level, { 'data-id': n.attrs.id }, 0] },
      quote: { group: 'block', content: 'inline*', defining: true, attrs: id, parseDOM: [{ tag: 'blockquote', getAttrs: dom }], toDOM: (n) => ['blockquote', { 'data-id': n.attrs.id }, 0] },
      text: { group: 'inline' },
      break: { group: 'inline', inline: true, selectable: false, parseDOM: [{ tag: 'br' }], toDOM: () => ['br'] },
      footnote: { group: 'inline', inline: true, atom: true, attrs: { text: { default: '' } }, parseDOM: [{ tag: 'sup[data-note]', getAttrs: (el) => ({ text: el.getAttribute('data-note') }) }], toDOM: (n) => ['sup', { class: 'fn', 'data-note': n.attrs.text, title: n.attrs.text }] },
      cite: { group: 'inline', inline: true, atom: true, attrs: { text: {} }, parseDOM: [{ tag: 'span[data-cite]', getAttrs: (el) => ({ text: el.getAttribute('data-cite') }) }], toDOM: (n) => ['span', { class: 'cite', 'data-cite': n.attrs.text }, '[' + n.attrs.text + ']'] },
    },
    marks: {
      link: { attrs: { href: {} }, inclusive: false, parseDOM: [{ tag: 'a[href]', getAttrs: (el) => ({ href: el.getAttribute('href') }) }], toDOM: (m) => ['a', { href: m.attrs.href, title: m.attrs.href }, 0] },
      strong: { parseDOM: [{ tag: 'strong' }, { tag: 'b' }, { style: 'font-weight=bold' }], toDOM: () => ['strong', 0] },
      em: { parseDOM: [{ tag: 'em' }, { tag: 'i' }, { style: 'font-style=italic' }], toDOM: () => ['em', 0] },
    },
  });
  const md = (W.md = { schema }), N = schema.nodes, M = schema.marks;

  /* ---- writing ---- */
  const balanced = (s) => { let d = 0; for (const c of s) { if (c === '[') d++; else if (c === ']' && --d < 0) return false; } return d === 0; };
  const note = (s) => { s = s.replace(/\s*\n\s*/g, ' ').replace(/\\/g, '\\\\'); return '^[' + (balanced(s) ? s : s.replace(/[\[\]]/g, '\\$&')) + ']'; };
  const esc = (s, linked) => { s = s.replace(/\n/g, ' ').replace(/[\\*]/g, '\\$&').replace(/\^(?=\[|\s*$)/g, '\\^'); return linked ? s.replace(/[\[\]]|(?<!\\)\^/g, '\\$&') : s.replace(/\[(?=\^)|\](?=\()/g, '\\$&'); };
  md.inline = (block) => {
    const items = [], add = (t, em, strong, link) => { if (!t) return; const p = items[items.length - 1]; if (p && !p.raw && p.em === em && p.strong === strong && p.link === link) p.t += t; else items.push({ t, em, strong, link }); };
    block.forEach((n) => {
      if (n.type === N.break) return items.push({ raw: '\\\n' });
      if (n.type === N.footnote) return items.push({ raw: note(n.attrs.text) });
      if (n.type === N.cite) return items.push({ raw: '[' + n.attrs.text + ']', cite: true });
      const em = !!M.em.isInSet(n.marks), strong = !!M.strong.isInSet(n.marks), l = M.link.isInSet(n.marks), link = l ? l.attrs.href : null, [, a, t, z] = /^(\s*)([\s\S]*?)(\s*)$/.exec(n.text);
      add(a, false, false, link); add(t, em, strong, link); add(z, false, false, link);
    });
    while (items.length && !(items[items.length - 1].raw || items[items.length - 1].t).replace('\\\n', '').trim()) items.pop();
    let out = '', em = false, strong = false, link = null;
    const marks = (e, s) => { if (strong !== s) { out += '**'; strong = s; } if (em !== e) { out += '*'; em = e; } };
    const href = (u) => u.replace(/[()\s]/g, (c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'));
    for (const [at, i] of items.entries()) {
      const to = i.raw ? null : i.link;
      if (to !== link) { marks(false, false); if (link !== null) out += '](' + href(link) + ')'; if (to !== null) out += '['; link = to; }
      marks(!!i.em, !!i.strong); out += i.raw || (at && items[at - 1].cite && i.t[0] === '(' && !out.endsWith('*') && !out.endsWith('](') ? '\\' : '') + esc(i.t, link !== null);
    }
    marks(false, false); if (link !== null) out += '](' + href(link) + ')';
    return out.trim().split('\n').map((l) => l.replace(/^(\s*)(#{1,6}(?=\s)|>|```|\^(?!\[)|---\s*$)/, '$1\\$2')).join('\n');
  };
  /* One block, without its id. */
  md.block = (b) => { const t = md.inline(b); return !t ? '' : b.type === N.heading ? '#'.repeat(b.attrs.level) + ' ' + t.replace(/\\\n/g, ' ') : b.type === N.quote ? '> ' + t.replace(/\n/g, '\n> ') : t; };
  md.blocks = (doc) => { const out = []; doc.forEach((b) => { const text = md.block(b); if (text) out.push({ id: b.attrs.id, text, node: b }); }); return out; };
  md.write = (doc) => md.blocks(doc).map((b) => b.text + (b.id ? ' ^' + b.id : '')).join('\n\n');

  /* What stands between the brackets of a citation, as Zotero and pandoc write it: @key, p. 42; see also @other */
  md.isCite = (t) => t.split(';').every((p) => /^\s*(?:[^@]*?\s)?-?@[\w:.#$%&+?<>~\/-]*\w\s*(?:,.*)?$/s.test(p));
  const CITES = /\[([^\[\]\\*]{2,400})\]/g;

  /* ---- reading ---- */
  const LIST = /^\s*([-+*]|\d+[.)])\s/;
  function inline(src, notes, outer = [], literal = false) {
    const out = []; let buf = '', em = false, strong = false, i = 0;
    const marks = () => { let m = outer; if (em) m = M.em.create().addToSet(m); if (strong) m = M.strong.create().addToSet(m); return m; };
    const flush = () => { if (buf) out.push(schema.text(buf, marks())); buf = ''; };
    while (i < src.length) {
      const c = src[i], rest = src.slice(i);
      if (c === '\\' && src[i + 1] === '\n') { flush(); out.push(N.break.create()); i += 2; continue; }
      if (c === '\\' && /[!-/:-@[-`{-~]/.test(src[i + 1] || '')) { buf += src[i + 1]; i += 2; continue; }
      if (c === '\n') { const line = rest.slice(1); if (LIST.test(line) || line[0] === '|') { flush(); out.push(N.break.create()); } else buf += ' '; i++; continue; }
      if (c === '^' && src[i + 1] === '[') {
        let d = 0, j = i + 1, t = '';
        for (; j < src.length; j++) { if (src[j] === '\\' && j + 1 < src.length) { t += src[++j]; continue; } if (src[j] === '[') { if (d++) t += '['; } else if (src[j] === ']') { if (!--d) break; t += ']'; } else t += src[j]; }
        if (!d && j < src.length) { flush(); out.push(N.footnote.create({ text: t.replace(/\n/g, ' ') })); i = j + 1; continue; }
      }
      let m;
      if (c === '[' && (m = /^\[([^\[\]\\*]{2,400})\](?!\()/.exec(rest)) && md.isCite(m[1])) { flush(); out.push(N.cite.create({ text: m[1].replace(/\s+/g, ' ').trim() })); i += m[0].length; continue; }
      if (c === '[' && (m = /^\[\^([^\]\s]+)\]/.exec(rest)) && notes.has(m[1])) { flush(); out.push(N.footnote.create({ text: notes.get(m[1]) })); i += m[0].length; continue; }
      if (c === '[' && (m = /^\[((?:\\[\s\S]|[^\[\]\\])*)\]\(([^()\s]+)\)/.exec(rest)) && m[1]) { flush(); out.push(...inline(m[1], notes, M.link.create({ href: m[2] }).addToSet(marks()))); i += m[0].length; continue; }
      if (c === '*' && !literal) {
        const n = /^\*+/.exec(rest)[0].length, blank = (x) => !x || /\s/.test(x);
        if (blank(src[i - 1]) && blank(src[i + n])) buf += '*'.repeat(n); else { flush(); if (n % 2) em = !em; if (Math.floor(n / 2) % 2) strong = !strong; }
        i += n; continue;
      }
      buf += c; i++;
    }
    if ((em || strong) && !literal) return inline(src, notes, outer, true);      // a stray asterisk, not emphasis
    flush(); return out;
  }
  md.read = (text) => {
    const notes = new Map(), chunks = []; let cur = [], fence = false;
    const end = () => { if (cur.length) chunks.push(cur.join('\n')); cur = []; };
    for (const line of String(text || '').replace(/\r\n?/g, '\n').split('\n')) {
      const f = /^\[\^([^\]\s]+)\]:\s*(.*)$/.exec(line), joined = cur.length && /(^|[^\\])(\\\\)*\\$/.test(cur[cur.length - 1]);
      if (/^\s*```/.test(line) && !(joined && !fence)) { if (!fence) end(); fence = !fence; cur.push(line + (fence ? '\\' : '')); if (!fence) end(); continue; }
      if (fence) { cur.push(line.replace(/[\\*]/g, '\\$&') + '\\'); continue; }
      if (!line.trim()) { end(); continue; }
      if (f && !joined) { end(); notes.set(f[1], f[2]); continue; }
      if (/^#{1,6}\s/.test(line) && !joined) { end(); chunks.push(line); continue; }
      if (cur.length && !joined && /^>/.test(line) !== /^>/.test(cur[0])) end();
      cur.push(line);
    }
    end();
    const blocks = chunks.map((c) => {
      let id = null, m = /(?:^|\s)\^([\w-]+)\s*$/.exec(c); if (m) { id = m[1]; c = c.slice(0, m.index); }
      const head = /^(#{1,6})\s+([\s\S]*)$/.exec(c);
      if (head) return N.heading.create({ id, level: Math.min(3, head[1].length) }, inline(head[2].trim(), notes));
      if (/^>/.test(c)) return N.quote.create({ id }, inline(c.replace(/^>[ \t]?/gm, '').trim(), notes));
      return N.paragraph.create({ id }, inline(c.trim(), notes));
    });
    return N.doc.create(null, md.number(blocks.length ? blocks : [N.paragraph.create()]));
  };
  /* Every block gets an id, and no two the same. */
  md.newId = () => W.rand(5);
  md.number = (blocks) => { const seen = new Set(); return blocks.map((b) => { let id = b.attrs.id; if (!id || seen.has(id)) id = md.newId(); seen.add(id); return id === b.attrs.id ? b : b.type.create({ ...b.attrs, id }, b.content, b.marks); }); };
  md.parseInline = (text) => inline(text, new Map());

  /* Plain words, for counting, searching and labels. */
  md.plain = (text) => String(text || '').replace(/(^|\s)\^[\w-]+[ \t]*$/gm, '').replace(/\^\[(?:\\.|[^\[\]\\]|\[[^\[\]]*\])*\]/g, '').replace(/^\s*(#{1,6}|>)\s+/gm, '').replace(/(^|[^\\])\[((?:\\.|[^\[\]\\])*)\]\([^()\s]+\)/g, '$1$2').replace(/(^|[^\\])\*+/g, '$1').replace(/\\\n/g, ' ').replace(/\\([!-/:-@[-`{-~])/g, '$1');
  md.words = (text) => (md.plain(text).replace(CITES, (m, t) => (md.isCite(t) ? ' ' : m)).match(/[\p{L}\p{N}][\p{L}\p{N}’'-]*/gu) || []).length;
  /* The pages a text links to. */
  md.links = (text) => [...new Set([...String(text || '').matchAll(/\]\(([^()\s:#]+)\.md(?:#[^()\s]*)?\)/g)].map((m) => { try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; } }))];
})(window.W);
