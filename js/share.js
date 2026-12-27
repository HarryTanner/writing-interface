/* Writing Interface — sharing without a server. A reading copy is one web page, a file you send as you like: it opens in any browser, asks
   for no login, and sends nothing by itself. A reader's comments come back as text, and are filed in your margin. */
(function (W) {
  const H = (W.share = {}), { h, md } = W, S = md.schema, N = S.nodes, M = S.marks, x = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');

  /* ---- what the reader gets ---- */
  const CSS = `:root{--paper:#f6f0e1;--desk:#d9d0bd;--ink:#26221c;--soft:#6f6553;--red:#a3321f;--pt:1.5px;color-scheme:light}*{box-sizing:border-box}body{margin:0;background:var(--desk);color:var(--ink);font:calc(var(--size)*var(--pt))/1.7 var(--font);overflow-wrap:break-word}
main{max-width:47rem;margin:0 auto;background:var(--paper);padding:4rem clamp(1.2rem,9%,5.2rem) 9rem;min-height:100vh}article+article{margin-top:7rem}h1.t{font-size:1em;text-align:center;text-transform:uppercase;margin:0 0 3.4rem}h2,h3,h4{font-size:1em;margin:3.4em 0 1.7em}h2{text-transform:uppercase}h4{font-weight:400;text-decoration:underline;text-underline-offset:4px}
p,blockquote{margin:0 0 1.7em}p,blockquote,li{text-align:justify;hyphens:auto}blockquote{margin-left:4ch;margin-right:4ch}a{color:inherit;text-underline-offset:4px}sup{line-height:0;font-size:.75em}sup a{color:var(--red);text-decoration:none}.notes,.refs{border-top:1px solid;margin-top:3rem;padding-top:1rem;font-size:.83em;line-height:1.5}.notes{padding-left:2.4em}.refs p{padding-left:4ch;text-indent:-4ch;margin:0 0 .6rem}nav ol{padding-left:2em;margin:0 0 5rem}
.math.block{display:block;margin:1em 0;text-align:center;overflow:auto hidden}math{font-family:"Cambria Math","STIX Two Math",math}math .bad{color:var(--red)}[data-id].on{box-shadow:-1.2rem 0 var(--paper),-1.4rem 0 var(--red)}[data-id].at{background:#e9c46a33}
#bar{position:fixed;inset:auto 0 0;background:var(--ink);color:var(--paper);padding:10px 16px;display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;font-size:15px;line-height:1.4}#bar span{flex:1 1 14rem}button{font:inherit;color:inherit;background:none;border:1px solid;padding:4px 12px;cursor:pointer}button:disabled{opacity:.45;cursor:default}
dialog{background:var(--paper);color:var(--ink);border:1px solid;width:min(34rem,92vw);font-size:16px;line-height:1.5}dialog p{text-align:left;margin:0 0 .8em}dialog textarea,dialog input{width:100%;font:inherit;color:inherit;background:#fff8;border:1px solid;padding:6px;margin:0 0 .8em}dialog li{text-align:left;margin-bottom:.8em}dialog i{color:var(--soft)}
@media (max-width:30rem){p,blockquote,li{text-align:left}blockquote{margin-left:2ch;margin-right:0}}
@media print{:root{--pt:1pt}body,main{background:none;padding:0;max-width:none}#bar{display:none}[data-id].on{box-shadow:none}article+article{break-before:page;margin:0}}`;
  /* This function runs in the reading copy, by itself. */
  const reader = () => {
    const $ = (q) => document.querySelector(q), info = JSON.parse($('#info').textContent), KEY = 'writing-interface-comments-' + info.book, make = (t, text, ...kids) => { const e = document.createElement(t); if (text) e.textContent = text; e.append(...kids); return e; };
    let mine = [], name = '', spot = null; try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); mine = o.mine || []; name = o.name || ''; } catch (e) { /* only for as long as this is open */ }
    const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ mine, name })); } catch (e) { /* as above */ } }, here = () => mine.filter((c) => info.pages[c.page]);
    const draw = () => { document.querySelectorAll('.on').forEach((e) => e.classList.remove('on')); for (const c of here()) { const e = [...document.querySelectorAll('[data-id]')].find((b) => b.dataset.id === c.at && b.closest('article').dataset.page === c.page); if (e) e.classList.add('on'); } $('#mine').textContent = 'My comments: ' + here().length; $('#send').disabled = !here().length; };
    const at = (n) => { const e = n && (n.nodeType === 1 ? n : n.parentElement); return e && e.closest('article [data-id]'); };
    const look = (el, words) => { document.querySelectorAll('.at').forEach((e) => e.classList.remove('at')); spot = el ? { el, words } : null; if (el) el.classList.add('at'); $('#say').disabled = !el; $('#hint').textContent = !el ? 'Select some words, or tap a paragraph, to comment on it.' : words ? '“' + (words.length > 60 ? words.slice(0, 60) + '…' : words) + '”' : 'This paragraph'; };
    document.addEventListener('selectionchange', () => {
      const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return; const r = s.getRangeAt(0).cloneRange(), el = at(r.startContainer); if (!el) return; if (!el.contains(r.endContainer)) r.setEnd(el, el.childNodes.length);
      const f = r.cloneContents(); f.querySelectorAll('sup, .cite, .math').forEach((e) => e.remove()); f.querySelectorAll('br').forEach((e) => e.replaceWith(' ')); look(el, f.textContent.trim().slice(0, 600));
    });
    $('main').addEventListener('click', (e) => { if (e.target.closest('a') || !getSelection().isCollapsed) return; look(at(e.target), ''); });
    const box = (...kids) => { const d = make('dialog', '', ...kids); document.body.append(d); d.addEventListener('close', () => d.remove()); d.showModal(); return d; }, button = (t, fn) => { const b = make('button', t); b.type = 'button'; b.onclick = fn; return b; };
    $('#say').onclick = () => {
      const s = spot; if (!s) return; const t = make('textarea'), who = make('input'); t.rows = 5; t.placeholder = 'Your comment'; t.setAttribute('aria-label', 'Your comment'); who.placeholder = 'Your name'; who.setAttribute('aria-label', 'Your name'); who.value = name;
      const d = box(make('p', s.words ? '“' + s.words.slice(0, 200) + '”' : 'On this paragraph'), t, who, button('Keep', () => { if (!t.value.trim()) return t.focus(); if (!who.value.trim()) return who.focus(); name = who.value.trim().slice(0, 60); mine.push({ id: 'r' + Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join(''), page: s.el.closest('article').dataset.page, at: s.el.dataset.id, about: s.words, text: t.value.trim().slice(0, 5000), t: new Date().toISOString() }); keep(); d.close(); look(null); getSelection().removeAllRanges(); draw(); }), ' ', button('Cancel', () => d.close())); t.focus();
    };
    $('#mine').onclick = () => { const list = make('ol'), d = box(make('p', here().length ? '' : 'None yet.'), list, button('Close', () => d.close())); for (const c of here()) { const li = make('li', '', make('i', c.about ? '“' + c.about.slice(0, 90) + '” ' : ''), c.text, ' ', button('Remove', () => { mine = mine.filter((m) => m !== c); keep(); draw(); li.remove(); })); list.append(li); } };
    const letter = () => { const all = { book: info.book, by: name, items: here() }, b = new TextEncoder().encode(JSON.stringify(all)); let s = ''; b.forEach((v) => { s += String.fromCharCode(v); }); return 'Comments on “' + info.title + '” from ' + name + '\n\n' + here().map((c, i) => (i + 1) + '. ' + (c.about ? '“' + c.about + '”: ' : '') + c.text).join('\n\n') + '\n\nFor Writing Interface (leave this as it is):\n[writing-interface:' + btoa(s) + ']\n'; };
    $('#send').onclick = () => {
      const text = letter(), t = make('textarea'); t.rows = 7; t.readOnly = true; t.value = text; t.setAttribute('aria-label', 'Your comments');
      const say = make('p', 'Nothing has been sent yet. Send this to the author, by e-mail or however you got this page.'), d = box(say, t, button('Copy', async () => { t.select(); try { await navigator.clipboard.writeText(text); } catch (e) { document.execCommand('copy'); } say.textContent = 'Copied. Now paste it into a message to the author.'; }), ' ', button('Save as a file', () => { const a = make('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); a.download = 'Comments from ' + name.replace(/[^\p{L}\p{N} -]/gu, '') + '.txt'; a.click(); say.textContent = 'Saved in your downloads. Now send that file to the author.'; }), ' ', button('Close', () => d.close()));
    };
    look(null); draw();
  };

  /* Gives the reading copy as text. o: { book, title, pages: [{ id, title, body }], comments } */
  H.make = (o) => {
    const { sources: X } = W, inside = new Map(o.pages.map((p, i) => [p.id, i + 1])), cited = new Set(), docs = o.pages.map((p) => md.read(p.body));
    const address = (href) => { const m = /^([^:#]*)\.md(?:#\^?(.*))?$/.exec(href); if (!m) return /^(https?:|mailto:)/i.test(href) ? href : null; let id; try { id = decodeURIComponent(m[1]).replace(/^.*\//, ''); } catch (e) { return null; } const i = inside.get(id); return i ? '#p' + i + (m[2] && docs[i - 1].content.content.some((b) => b.attrs.id === m[2]) ? '-' + m[2] : '') : null; };
    const inline = (block, notes) => {
      let out = ''; block.forEach((n) => {
        let s; if (n.type === N.break) s = '<br>'; else if (n.type === N.math) s = '<span class="math' + (n.attrs.block ? ' block' : '') + '">' + W.math.html(n.attrs.tex, n.attrs.block) + '</span>';
        else if (n.type === N.cite) { (X.parts(n.attrs.text) || []).forEach((c) => cited.add(c.key)); s = '<span class="cite">' + x((notes ? '(' : '') + X.label(n.attrs.text) + (notes ? ')' : '')) + '</span>'; }
        else if (n.type === N.footnote) { if (!notes) return; const i = notes.push(md.read(n.attrs.text).content.content.map((b) => inline(b, null)).join(' ')), k = notes.page + '-' + i; s = '<sup id="r' + k + '"><a href="#n' + k + '">' + i + '</a></sup>'; } else s = x(n.text);
        for (const m of [...n.marks].reverse()) { if (m.type === M.em) s = '<em>' + s + '</em>'; else if (m.type === M.underline) s = '<u>' + s + '</u>'; else if (m.type === M.strong) s = '<strong>' + s + '</strong>'; else if (m.type === M.link) { const a = address(m.attrs.href); if (a) s = '<a href="' + x(a) + '"' + (a[0] === '#' ? '' : ' rel="noopener noreferrer" target="_blank"') + '>' + s + '</a>'; } else if (m.type === M.type) s = '<span style="' + x((m.attrs.font ? 'font-family:' + W.fontStack(m.attrs.font) + ';' : '') + (m.attrs.size ? 'font-size:calc(var(--pt)*' + m.attrs.size + ')' : '')) + '">' + s + '</span>'; }
        out += s;
      }); return out;
    };
    const body = o.pages.map((p, i) => {
      const notes = []; notes.page = i + 1; const blocks = docs[i].content.content.filter((b) => b.content.size); if (blocks[0] && W.word.helper(blocks[0])) blocks.shift();
      return '<article data-page="' + x(p.id) + '" id="p' + (i + 1) + '"><h1 class="t">' + x(p.title) + '</h1>' + blocks.map((b) => { const tag = b.type === N.heading ? 'h' + (b.attrs.level + 1) : b.type === N.quote ? 'blockquote' : 'p'; return '<' + tag + ' data-id="' + x(b.attrs.id) + '" id="p' + (i + 1) + '-' + x(b.attrs.id) + '">' + inline(b, notes) + '</' + tag + '>'; }).join('') + (notes.length ? '<ol class="notes">' + notes.map((t, k) => '<li id="n' + (i + 1) + '-' + (k + 1) + '">' + t + ' <a href="#r' + (i + 1) + '-' + (k + 1) + '" aria-label="Back">↩</a></li>').join('') + '</ol>' : '') + '</article>';
    }).join(''), refs = X.list([...cited]);
    const info = { book: o.book, title: o.title, pages: Object.fromEntries(o.pages.map((p) => [p.id, 1])) }, safe = (s) => s.replace(/</g, '\\u003c');
    return '<!doctype html>\n<html lang="' + x(document.documentElement.lang || 'en-GB') + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; form-action \'none\'; base-uri \'none\'"><title>' + x(o.title) + '</title><style>' + CSS + ':root{--font:' + W.fontStack(W.face.font).replace('"Courier Prime", ', '"Courier Prime", "Courier New", ') + ';--size:' + W.face.size + '}</style></head><body><main>'
      + (o.pages.length > 1 ? '<h1 class="t">' + x(o.title) + '</h1><nav><ol>' + o.pages.map((p, i) => '<li><a href="#p' + (i + 1) + '">' + x(p.title) + '</a></li>').join('') + '</ol></nav>' : '') + body + (refs.length ? '<section class="refs"><h2>References</h2>' + refs.map((r) => '<p>' + x(r.line) + '</p>').join('') + '</section>' : '') + '</main>'
      + (o.comments ? '<div id="bar"><span id="hint" role="status"></span><button id="say">Comment</button><button id="mine"></button><button id="send">Send…</button></div><script type="application/json" id="info">' + safe(JSON.stringify(info)) + '</script><script>(' + reader.toString().replace(/<\/script/gi, '<\\/script') + ')()</script>' : '') + '</body></html>\n';
  };

  /* ---- what comes back ---- */
  H.read = (text) => {
    const m = /\[writing-interface:([A-Za-z0-9+/=\s>]+)\]/.exec(String(text || '')); if (!m) throw new Error('No comments were found in it. Paste the whole message, down to the last line in square brackets');
    let o; try { o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/[\s>]/g, '')), (c) => c.charCodeAt(0)))); } catch (e) { throw new Error('The last part, in square brackets, is incomplete'); }
    const s = (v, n) => (typeof v === 'string' ? v.slice(0, n) : ''), by = s(o && o.by, 60).replace(/\s+/g, ' ').trim() || 'A reader';
    return { book: s(o && o.book, 40), by, items: (o && Array.isArray(o.items) ? o.items : []).slice(0, 2000).filter((c) => c && /^r[0-9a-f]{12}$/.test(c.id) && typeof c.page === 'string' && s(c.text, 1)).map((c) => ({ page: c.page, item: { id: c.id, kind: 'comment', text: s(c.text, 5000), at: s(c.at, 40) || undefined, about: s(c.about, 600).replace(/[\\*$[\]^]/g, '\\$&') || undefined, by: 'reader:' + by, t: Number.isNaN(Date.parse(c.t)) ? new Date().toISOString() : c.t, state: 'open' } })) };
  };

  /* ---- the windows ---- */
  H.ask = (pages, now, title) => new Promise((done) => {
    let out = null; const ticks = pages.map((p) => h('input', { type: 'checkbox', checked: now ? p.id === now : true })), say = h('input', { type: 'checkbox', checked: true }), all = h('button', { type: 'button', onclick: () => { const on = !ticks.every((t) => t.checked); ticks.forEach((t) => { t.checked = on; }); } }, 'All or none');
    const d = h('dialog', { class: 'ask share' }, h('h2', null, 'A reading copy'), h('p', null, 'One file, for you to send. It opens in any browser, without a login, and holds the pages you tick and the references cited in them. Your comments, thoughts, to-dos, notes and earlier versions are not in it.'), h('div', { class: 'ticks' }, pages.map((p, i) => h('label', null, ticks[i], ' ' + p.title))), pages.length > 1 && all, h('label', null, say, ' Readers can comment'),
      h('div', { class: 'row' }, h('button', { class: 'main', onclick: () => { const chosen = pages.filter((p, i) => ticks[i].checked); if (!chosen.length) return W.toast('Tick at least one page.'); out = { pages: chosen, comments: say.checked, title: chosen.length === 1 ? chosen[0].title : title }; d.close(); } }, 'Make the file'), h('button', { onclick: () => d.close() }, 'Cancel')));
    d.addEventListener('close', () => { d.remove(); done(out); }); document.body.append(d); d.showModal();
  });
  H.bring = () => new Promise((done) => {
    let out = null; const t = h('textarea', { rows: 7, placeholder: 'Paste the whole message here', 'aria-label': 'What the reader sent' }), bad = h('p', { class: 'hint bad' }), file = h('input', { type: 'file', accept: '.txt,text/plain', hidden: true, onchange: async () => { if (file.files[0]) { t.value = await file.files[0].text(); go(); } } });
    const go = () => { try { out = H.read(t.value); d.close(); } catch (e) { bad.textContent = e.message + '.'; } };
    const d = h('dialog', { class: 'ask share' }, h('h2', null, 'Comments from a reader'), t, bad, file, h('div', { class: 'row' }, h('button', { class: 'main', onclick: go }, 'File them in the margin'), h('button', { onclick: () => file.click() }, 'Choose the file…'), h('button', { onclick: () => d.close() }, 'Cancel')));
    d.addEventListener('close', () => { d.remove(); done(out); }); document.body.append(d); d.showModal(); t.focus();
  });
})(window.W);
