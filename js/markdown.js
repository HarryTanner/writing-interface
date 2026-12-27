/* Writing Interface — what a page is made of, and how it is written down as Markdown.
   A page is a flat row of blocks: paragraphs, headings and quotations. Each has an id that never changes, written at its end
   as ^id (as Obsidian does), so links, comments and the history can point at one paragraph. Footnotes stand in the text: ^[like this],
   equations as $TeX$ or $$TeX$$, and words in another typeface or size as [words]{font="Georgia" size=14}, as pandoc has them. */
(function (W) {
  const id = { id: { default: null } }, dom = (el) => ({ id: el.getAttribute('data-id') || null });
  /* Another typeface or size, or a line under it: .underline font="Georgia" size=14, or null if it says nothing we know. */
  const okFont = (f) => (/^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,60}$/u.test(f || '') ? f.trim() : null), okSize = (n) => (+n >= 6 && +n <= 96 ? Math.round(+n * 2) / 2 : null);
  const face = (s) => { const font = okFont((/(?:^|\s)font="([^"]*)"/.exec(s || '') || [])[1]), size = okSize((/(?:^|\s)size="?([\d.]+)/.exec(s || '') || [])[1]); const line = /(?:^|\s)\.(?:underline|ul)(?=\s|$)/.test(s || ''); return font || size || line ? { font, size, line } : null; };
  const faced = (a, line) => [line && '.underline', a && a.font && 'font="' + a.font + '"', a && a.size && 'size=' + a.size].filter(Boolean).join(' ');
  W.fontStack = (f) => (f && f !== 'Courier Prime' ? '"' + f + '", ' : '') + '"Courier Prime", Courier, monospace';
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
      math: { group: 'inline', inline: true, atom: true, attrs: { tex: {}, block: { default: false } }, parseDOM: [{ tag: 'span[data-math]', getAttrs: (el) => ({ tex: el.getAttribute('data-math'), block: el.hasAttribute('data-block') }) }], toDOM: (n) => ['span', { class: 'math', 'data-math': n.attrs.tex, ...(n.attrs.block && { 'data-block': '' }) }, '$' + n.attrs.tex + '$'] },
    },
    marks: {
      type: { attrs: { font: { default: null }, size: { default: null } }, parseDOM: [{ tag: 'span[data-type]', getAttrs: (el) => face(el.getAttribute('data-type')) || false }], toDOM: (m) => ['span', { 'data-type': faced(m.attrs), style: (m.attrs.font ? 'font-family:' + W.fontStack(m.attrs.font) + ';' : '') + (m.attrs.size ? 'font-size:calc(var(--pt)*' + m.attrs.size + ');' : '') }, 0] },
      link: { attrs: { href: {} }, inclusive: false, parseDOM: [{ tag: 'a[href]', getAttrs: (el) => ({ href: el.getAttribute('href') }) }], toDOM: (m) => ['a', { href: m.attrs.href, title: m.attrs.href }, 0] },
      underline: { parseDOM: [{ tag: 'u' }], toDOM: () => ['u', 0] },
      strong: { parseDOM: [{ tag: 'strong' }, { tag: 'b' }, { style: 'font-weight=bold' }], toDOM: () => ['strong', 0] },
      em: { parseDOM: [{ tag: 'em' }, { tag: 'i' }, { style: 'font-style=italic' }], toDOM: () => ['em', 0] },
    },
  });
  const md = (W.md = { schema, okFont, okSize }), N = schema.nodes, M = schema.marks;

  /* ---- writing ---- */
  const balanced = (s) => { let d = 0; for (const c of s) { if (c === '[') d++; else if (c === ']' && --d < 0) return false; } return d === 0; };
  const note = (s) => { s = s.replace(/\s*\n\s*/g, ' ').replace(/\\/g, '\\\\'); return '^[' + (balanced(s) ? s : s.replace(/[\[\]]/g, '\\$&')) + ']'; };
  const esc = (s, linked, money) => { s = s.replace(/\n/g, ' ').replace(/[\\*]/g, '\\$&').replace(/\^(?=\[|\s*$)/g, '\\^'); if (money) s = s.replace(/\$/g, '\\$'); return linked ? s.replace(/[\[\]]|(?<!\\)\^/g, '\\$&') : s.replace(/\[(?=\^)|\](?=[({])/g, '\\$&'); };
  md.inline = (block) => {
    const items = [], add = (t, em, strong, link, type) => { if (!t) return; const p = items[items.length - 1]; if (p && !p.raw && p.em === em && p.strong === strong && p.link === link && p.type === type) p.t += t; else items.push({ t, em, strong, link, type }); };
    block.forEach((n) => {
      if (n.type === N.break) return items.push({ raw: '\\\n' });
      const f = M.type.isInSet(n.marks), type = faced(f && f.attrs, M.underline.isInSet(n.marks)) || null;
      if (n.type === N.footnote) return items.push({ raw: note(n.attrs.text), type });
      if (n.type === N.cite) return items.push({ raw: '[' + n.attrs.text + ']', cite: true, type });
      if (n.type === N.math) return items.push({ raw: (n.attrs.block ? '$$' : '$') + n.attrs.tex + (n.attrs.block ? '$$' : '$'), math: !n.attrs.block, type });
      const em = !!M.em.isInSet(n.marks), strong = !!M.strong.isInSet(n.marks), l = M.link.isInSet(n.marks), link = l ? l.attrs.href : null, [, a, t, z] = /^(\s*)([\s\S]*?)(\s*)$/.exec(n.text);
      add(a, false, false, link, type); add(t, em, strong, link, type); add(z, false, false, link, type);
    });
    while (items.length && !(items[items.length - 1].raw || items[items.length - 1].t).replace('\\\n', '').trim()) items.pop();
    let out = '', em = false, strong = false, link = null, type = null; const money = items.map((i) => (i.raw || i.t) + (i.link || '')).join('').split('$').length > 2;   // one dollar is no equation
    const marks = (e, s) => { if (strong !== s) { out += '**'; strong = s; } if (em !== e) { out += '*'; em = e; } };
    const href = (u) => u.replace(/[()\s]/g, (c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'));
    for (const [at, i] of items.entries()) {
      const to = i.raw ? null : i.link, face = i.type || null;
      if (face !== type) { marks(false, false); if (link !== null) { out += '](' + href(link) + ')'; link = null; } if (type) out += ']{' + type + '}'; if (face) out += '['; type = face; }
      if (to !== link) { marks(false, false); if (link !== null) out += '](' + href(link) + ')'; if (to !== null) out += '['; link = to; }
      marks(!!i.em, !!i.strong); const then = items[at + 1]; if (i.math && then && !then.raw && !then.em && !then.strong && then.link == null && (then.type || null) === type && /^\d/.test(then.t)) { out += '[' + i.raw + ']{}'; continue; }
      out += i.raw || (at && items[at - 1].cite && /^[({]/.test(i.t) && /\]$/.test(out) ? '\\' : '') + esc(i.t, link !== null || type !== null, money);
    }
    marks(false, false); if (link !== null) out += '](' + href(link) + ')'; if (type) out += ']{' + type + '}';
    return out.trim().split('\n').map((l) => l.replace(/^(\s*)(#{1,6}(?=\s)|>|```|\^(?!\[)|---\s*$)/, '$1\\$2')).join('\n');
  };
  /* One block, without its id. */
  md.block = (b) => { const t = md.inline(b); return !t ? '' : b.type === N.heading ? '#'.repeat(b.attrs.level) + ' ' + t.replace(/\\\n/g, ' ') : b.type === N.quote ? '> ' + t.replace(/\n/g, '\n> ') : t; };
  md.blocks = (doc) => { const out = []; doc.forEach((b) => { const text = md.block(b); if (text) out.push({ id: b.attrs.id, text, node: b }); }); return out; };
  md.write = (doc) => md.blocks(doc).map((b) => b.text + (b.id ? ' ^' + b.id : '')).join('\n\n');

  /* What stands between the brackets of a citation, as Zotero and pandoc write it: @key, p. 42; see also @other */
  md.isCite = (t) => t.split(';').every((p) => /^\s*(?:[^@]*?\s)?-?@[\w:.#$%&+?<>~\/-]*\w\s*(?:,.*)?$/s.test(p));
  const CITES = /\[([^\[\]\\*]{2,400})\]/g;

  /* Equations: $$on a line of its own$$, or $in the line$, as pandoc tells them from sums of money. */
  md.MATH = /\$\$((?:\\[\s\S]|[^\\$])+)\$\$|\$(?=[^\s$])((?:\\[\s\S]|[^\\$])*(?:\\[\s\S]|[^\\$\s]))\$(?!\d)/g; const mathAt = new RegExp(md.MATH.source, 'y');
  const equation = (src, i) => { mathAt.lastIndex = i; const m = mathAt.exec(src), tex = m && W.math.clean(m[1] || m[2]); return tex ? { tex, block: !!m[1], end: i + m[0].length } : null; };
  /* [words]{font="Georgia" size=14}: the words, what is said of them, and where it ends. */
  const span = (src, i) => { let d = 0, j = i; for (; j < src.length; j++) { if (src[j] === '\\') j++; else if (src[j] === '$') { const e = equation(src, j); if (e) j = e.end - 1; } else if (src[j] === '[') d++; else if (src[j] === ']' && !--d) break; } const m = j < src.length && src[j + 1] === '{' ? /^\{([^{}\n]*)\}/.exec(src.slice(j + 1, j + 140)) : null, f = m && face(m[1]); return m && (f || !m[1].trim()) ? { inner: src.slice(i + 1, j), face: f, end: j + 1 + m[0].length } : null; };

  /* ---- reading ---- */
  const LIST = /^\s*([-+*]|\d+[.)])\s/;
  const typed = (marks) => marks.filter((k) => k.type === M.type || k.type === M.underline), dressed = (f, m) => { if (f && (f.font || f.size)) m = M.type.create({ font: f.font, size: f.size }).addToSet(m); return f && f.line ? M.underline.create().addToSet(m) : m; };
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
        if (!d && j < src.length) { flush(); out.push(N.footnote.create({ text: t.replace(/\n/g, ' ') }, null, typed(outer))); i = j + 1; continue; }
      }
      let m;
      if (c === '$' && (m = equation(src, i))) { flush(); out.push(N.math.create({ tex: m.tex, block: m.block }, null, typed(outer))); i = m.end; continue; }
      if (c === '[' && src.includes(']{', i) && (m = span(src, i))) { flush(); out.push(...inline(m.inner, notes, dressed(m.face, marks()))); i = m.end; continue; }
      if (c === '[' && (m = /^\[([^\[\]\\*]{2,400})\](?!\()/.exec(rest)) && md.isCite(m[1])) { flush(); out.push(N.cite.create({ text: m[1].replace(/\s+/g, ' ').trim() }, null, typed(outer))); i += m[0].length; continue; }
      if (c === '[' && (m = /^\[\^([^\]\s]+)\]/.exec(rest)) && notes.has(m[1])) { flush(); out.push(N.footnote.create({ text: notes.get(m[1]) }, null, typed(outer))); i += m[0].length; continue; }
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
  md.plain = (text) => String(text || '').replace(/(^|\s)\^[\w-]+[ \t]*$/gm, '').replace(/\^\[(?:\\.|[^\[\]\\]|\[[^\[\]]*\])*\]/g, '').replace(/^\s*(#{1,6}|>)\s+/gm, '').replace(/(^|[^\\])\[((?:\\.|[^\[\]\\]|\[[^\[\]]*\])*)\]\{(?:(?:font=|size=|\.underline|\.ul)[^{}]*)?\}/g, '$1$2').replace(md.MATH, (m, a, b) => a || b).replace(/(^|[^\\])\[((?:\\.|[^\[\]\\])*)\]\([^()\s]+\)/g, '$1$2').replace(/(^|[^\\])\*+/g, '$1').replace(/\\\n/g, ' ').replace(/\\([!-/:-@[-`{-~])/g, '$1');
  md.words = (text) => (md.plain(String(text || '').replace(md.MATH, ' ')).replace(CITES, (m, t) => (md.isCite(t) ? ' ' : m)).match(/[\p{L}\p{N}][\p{L}\p{N}’'-]*/gu) || []).length;
  /* The pages a text links to. */
  md.links = (text) => [...new Set([...String(text || '').matchAll(/\]\(([^()\s:#]+)\.md(?:#[^()\s]*)?\)/g)].map((m) => { try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; } }))];
})(window.W);
