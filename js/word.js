/* Writing Interface — Word. Makes a .docx of a page or of the whole book, in the browser, with nothing sent anywhere: real headings,
   a table of contents, footnotes, links between pages, and citations as Zotero's own fields, so its plug-in for Word
   can go on from there: another style, another page number, one more work. */
(function (W) {
  const D = (W.word = {}), { md, sources: X } = W, N = md.schema.nodes, M = md.schema.marks;
  const x = (s) => String(s == null ? '' : s).replace(/[^\t\n\r\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '').replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/', PKG = 'http://schemas.openxmlformats.org/package/2006/';

  const run = (t, props = '') => '<w:r>' + (props && '<w:rPr>' + props + '</w:rPr>') + '<w:t xml:space="preserve">' + x(t) + '</w:t></w:r>';
  const p = (style, inner, more = '') => '<w:p><w:pPr>' + (style ? '<w:pStyle w:val="' + style + '"/>' : '') + more + '</w:pPr>' + inner + '</w:p>';
  const char = (type) => '<w:r><w:fldChar w:fldCharType="' + type + '"/></w:r>', begin = (code) => char('begin') + '<w:r><w:instrText xml:space="preserve"> ' + x(code) + ' </w:instrText></w:r>' + char('separate');

  /* ---- citations, as Zotero writes them ---- */
  const PLACES = [['page', /^pp?\.?\s*(?=\d|[ivxlc]+\b)/i], ['chapter', /^ch(?:ap)?s?\.\s*|^chapters?\s+/i], ['volume', /^vols?\.\s*|^volumes?\s+/i], ['section', /^secs?\.\s*|^sections?\s+|^§+\s*/i], ['paragraph', /^paras?\.\s*|^¶+\s*/i], ['figure', /^figs?\.\s*|^figures?\s+/i], ['note', /^nn?\.\s*(?=\d)|^notes?\s+(?=\d)/i], ['line', /^ll?\.\s*(?=\d)|^lines?\s+(?=\d)/i], ['part', /^pts?\.\s*|^parts?\s+/i], ['verse', /^vv?\.\s*(?=\d)|^verses?\s+(?=\d)/i], ['page', /^(?=\d)/]];
  /* "p. 81, my emphasis" -> what is meant, where, and what else is said. */
  D.place = (at) => {
    for (const [label, re] of PLACES) { const m = re.exec(at); if (!m) continue; const v = /^([\divxlc]+(?:ff?\b\.?|[a-z]\b)?(?:\s*[-–,]\s*[\divxlc]+(?:ff?\b\.?|[a-z])?\b)*)([\s\S]*)$/i.exec(at.slice(m[0].length)); if (v) return { label, locator: v[1], ...(v[2].trim() && { suffix: v[2] }) }; }
    return at ? { suffix: ', ' + at } : {};
  };
  const item = (s) => { const o = {}; for (const k in s) if (k[0] !== '_' && k !== 'custom' && k !== 'uri') o[k] = s[k]; return o; };
  const field = (text, shown, id, noteIndex) => 'ADDIN ZOTERO_ITEM CSL_CITATION ' + JSON.stringify({ citationID: id, properties: { formattedCitation: shown, plainCitation: shown, noteIndex }, citationItems: X.parts(text).map((c) => {
    const s = X.by.get(c.key); return { id: c.key, uris: [X.uri(s) || 'urn:writing-interface:' + encodeURIComponent(c.key)], itemData: { ...item(s), id: c.key }, ...D.place(c.at), ...(c.pre && { prefix: c.pre + ' ' }), ...(c.bare && { 'suppress-author': true }) };
  }), schema: 'https://github.com/citation-style-language/schema/raw/master/csl-citation.json' });

  /* ---- the zip that a .docx is ---- */
  const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = (b) => { let c = ~0; for (const v of b) c = CRC[(c ^ v) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const zip = async (files) => {
    const out = [], index = [], enc = new TextEncoder(), now = new Date(), date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate(), time = (now.getHours() << 11) | (now.getMinutes() << 5); let at = 0;
    for (const [name, text] of files) {
      const n = enc.encode(name), raw = enc.encode(text), data = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
      const both = [20, 0x800, 8, time, date].flatMap((v) => [v & 255, v >> 8]).concat([crc(raw), data.length, raw.length].flatMap((v) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, v >>> 24]), [n.length & 255, n.length >> 8, 0, 0]);
      out.push(new Uint8Array([0x50, 0x4b, 3, 4, ...both]), n, data); index.push(new Uint8Array([0x50, 0x4b, 1, 2, 20, 0, ...both, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, at & 255, (at >>> 8) & 255, (at >>> 16) & 255, at >>> 24]), n); at += 30 + n.length + data.length;
    }
    const size = index.reduce((a, b) => a + b.length, 0), four = (v) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, v >>> 24];
    return new Blob([...out, ...index, new Uint8Array([0x50, 0x4b, 5, 6, 0, 0, 0, 0, files.length, 0, files.length, 0, ...four(size), ...four(at), 0, 0])], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  };

  /* ---- how it looks: a typescript, in a face every computer has. Change a style in Word and the whole book follows. ---- */
  const style = (id, name, o = {}) => '<w:style w:type="' + (o.type || 'paragraph') + '" ' + (o.base === null ? 'w:default="1" ' : '') + 'w:styleId="' + id + '"><w:name w:val="' + name + '"/>' + (o.base ? '<w:basedOn w:val="' + o.base + '"/>' : '') + (o.next ? '<w:next w:val="' + o.next + '"/>' : '') + '<w:qFormat/>' + (o.p ? '<w:pPr>' + o.p + '</w:pPr>' : '') + (o.r ? '<w:rPr>' + o.r + '</w:rPr>' : '') + '</w:style>';
  const space = (before, after, line) => '<w:spacing w:before="' + before + '" w:after="' + after + '" w:line="' + line + '" w:lineRule="auto"/>', ind = (a) => '<w:ind ' + a + '/>', B = '<w:b/>', S = (n) => '<w:sz w:val="' + n + '"/><w:szCs w:val="' + n + '"/>', head = (n, before, after, align = '', breaks = '') => ({ base: 'Normal', next: 'FirstParagraph', p: '<w:keepNext/><w:keepLines/>' + breaks + space(before, after, 360) + (align || '<w:jc w:val="left"/>') + '<w:outlineLvl w:val="' + (n - 1) + '"/>', r: B });
  const styles = (lang, FONT, Z) => HEAD + '<w:styles ' + NS + '><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="' + FONT + '" w:hAnsi="' + FONT + '" w:eastAsia="' + FONT + '" w:cs="' + FONT + '"/>' + S(Z) + '<w:lang w:val="' + x(lang) + '"/></w:rPr></w:rPrDefault><w:pPrDefault/></w:docDefaults>' + [
    style('Normal', 'Normal', { base: null, p: '<w:widowControl/>' + space(0, 0, 480) + '<w:jc w:val="both"/>' }), style('BodyText', 'Body Text', { base: 'Normal', p: ind('w:firstLine="720"') }), style('FirstParagraph', 'First Paragraph', { base: 'BodyText', next: 'BodyText', p: ind('w:firstLine="0"') }), style('Quote', 'Quote', { base: 'Normal', next: 'BodyText', p: space(120, 240, 360) + ind('w:left="720" w:right="720"') }),
    style('Title', 'Title', { base: 'Normal', next: 'FirstParagraph', p: space(0, 480, 360) + '<w:jc w:val="center"/>', r: B + S(Z + 8) }), style('Heading1', 'heading 1', head(1, 0, 480, '<w:jc w:val="center"/>', '<w:pageBreakBefore/>')), style('Heading2', 'heading 2', head(2, 360, 120)), style('Heading3', 'heading 3', { ...head(3, 240, 120), r: B + '<w:i/>' }), style('Heading4', 'heading 4', { ...head(4, 240, 120), r: '<w:i/>' }),
    style('ContentsHeading', 'Contents Heading', { base: 'Normal', p: '<w:pageBreakBefore/>' + space(0, 480, 360) + '<w:jc w:val="center"/>', r: B }), ...[1, 2, 3].map((n) => style('TOC' + n, 'toc ' + n, { base: 'Normal', p: '<w:tabs><w:tab w:val="right" w:leader="dot" w:pos="9026"/></w:tabs>' + space(n === 1 ? 120 : 0, 0, 300) + ind('w:left="' + (n - 1) * 360 + '"') + '<w:jc w:val="left"/>' })),
    style('Bibliography', 'Bibliography', { base: 'Normal', p: space(0, 240, 240) + ind('w:left="720" w:hanging="720"') }), style('FootnoteText', 'footnote text', { base: 'Normal', p: space(0, 60, 240), r: S(Math.max(12, Z - 4)) }), style('Header', 'header', { base: 'Normal', p: space(0, 0, 240) + '<w:jc w:val="right"/>', r: S(Math.max(12, Z - 4)) }),
    style('DefaultParagraphFont', 'Default Paragraph Font', { type: 'character', base: null }), style('FootnoteReference', 'footnote reference', { type: 'character', base: 'DefaultParagraphFont', r: '<w:vertAlign w:val="superscript"/>' }), style('Hyperlink', 'Hyperlink', { type: 'character', base: 'DefaultParagraphFont', r: '<w:u w:val="single"/>' })].join('') + '</w:styles>';

  /* What "Write this" puts at the head of a new page, if it was left as it was: a help while writing, not part of the book. */
  const LINKS = '\\[(?:\\\\.|[^\\]\\\\])*\\]\\([^()\\s]+\\.md\\)', AROUND = new RegExp('^(?=\\S)(?:Builds on ' + LINKS + '(?:, ' + LINKS + ')*\\.)?(?: ?Leads to ' + LINKS + '(?:, ' + LINKS + ')*\\.)?$');

  D.helper = (b) => b.type === N.paragraph && AROUND.test(md.block(b));
  const named = (f) => (f === 'Courier Prime' ? 'Courier New' : x(f));                    // that one, few computers have
  /* o: { title, pages: [{ id, title, body }] in order, whole: with title page and contents }. Gives { blob, unknown, cited }. */
  D.make = async (o) => {
    const lang = document.documentElement.lang || 'en-GB', at = new Map(o.pages.map((q, i) => [q.id, i + 1])), rels = [], notes = [], unknown = new Set(), cited = new Set(), wanted = new Set(), contents = []; let mark = 0, count = 0;
    const docs = o.pages.map((q) => md.read(q.body)), anchor = (href) => { const m = /^([^:#]*)\.md(?:#\^?(.*))?$/.exec(href); if (!m) return null; let id; try { id = decodeURIComponent(m[1]).replace(/^.*\//, ''); } catch (e) { return ''; } if (!at.has(id)) return ''; const i = at.get(id), block = m[2] && docs[i - 1].content.content.some((b) => b.attrs.id === m[2]); return 'page' + i + (block ? '_' + m[2].replace(/\W/g, '_') : ''); };
    const each = (doc, fn) => doc.descendants((n) => { if (n.type === N.footnote) each(md.read(n.attrs.text), fn); (n.marks || []).forEach((k) => k.type === M.link && fn(k.attrs.href)); }); docs.forEach((d) => each(d, (href) => { const a = anchor(href); if (a) wanted.add(a); }));
    const bookmark = (name, inner) => { const i = ++mark; return '<w:bookmarkStart w:id="' + i + '" w:name="' + name + '"/>' + inner + '<w:bookmarkEnd w:id="' + i + '"/>'; };
    const rel = (list, href) => { let i = list.indexOf(href); if (i < 0) i = list.push(href) - 1; return 'link' + (i + 1); }, noteRels = [];
    const cite = (text, note, f = ['', '']) => {
      const parts = X.parts(text) || [], lost = parts.filter((c) => !X.by.has(c.key)); parts.forEach((c) => X.by.has(c.key) && cited.add(c.key));
      if (!parts.length || lost.length) { lost.forEach((c) => unknown.add(c.key)); return run('[' + text + ']', f.join('')); }
      const shown = note ? X.label(text) : '(' + X.label(text) + ')'; return begin(field(text, shown, 'wi' + (++count).toString(36).padStart(8, '0'), note || 0)) + run(shown, f.join('')) + char('end');
    };
    const inline = (block, note) => {
      let out = '';
      block.forEach((n) => {
        if (n.type === N.break) { out += '<w:r><w:br/></w:r>'; return; } const t = M.type.isInSet(n.marks), under = M.underline.isInSet(n.marks) ? '<w:u w:val="single"/>' : '', f = t ? [t.attrs.font ? '<w:rFonts ' + ['ascii', 'hAnsi', 'eastAsia', 'cs'].map((k) => 'w:' + k + '="' + named(t.attrs.font) + '"').join(' ') + '/>' : '', (t.attrs.size ? S(t.attrs.size * 2) : '') + under] : ['', under];
        if (n.type === N.cite) { out += cite(n.attrs.text, note, f); return; } if (n.type === N.math) { out += W.math.word(n.attrs.tex, n.attrs.block); return; }
        if (n.type === N.footnote) { if (note) return; const i = notes.push('') ; notes[i - 1] = '<w:footnote w:id="' + i + '">' + p('FootnoteText', '<w:r><w:rPr><w:rStyle w:val="FootnoteReference"/></w:rPr><w:footnoteRef/></w:r>' + run(' ') + md.read(n.attrs.text).content.content.map((b) => inline(b, i)).join(run(' '))) + '</w:footnote>'; out += '<w:r><w:rPr><w:rStyle w:val="FootnoteReference"/></w:rPr><w:footnoteReference w:id="' + i + '"/></w:r>'; return; }
        const l = M.link.isInSet(n.marks), a = l && anchor(l.attrs.href), web = l && a === null && /^(https?:|mailto:|zotero:)/i.test(l.attrs.href), r = run(n.text, (a || web ? '<w:rStyle w:val="Hyperlink"/>' : '') + f[0] + (M.strong.isInSet(n.marks) ? B : '') + (M.em.isInSet(n.marks) ? '<w:i/>' : '') + f[1]);
        out += a ? '<w:hyperlink w:anchor="' + a + '">' + r + '</w:hyperlink>' : web ? '<w:hyperlink r:id="' + rel(note ? noteRels : rels, l.attrs.href) + '">' + r + '</w:hyperlink>' : r;
      });
      return out;
    };
    let body = '';
    for (const [i, q] of o.pages.entries()) {
      const name = 'page' + (i + 1), blocks = docs[i].content.content.filter((b) => b.content.size); let first = true; if (blocks[0] && D.helper(blocks[0])) blocks.shift();
      body += p(o.whole ? 'Heading1' : 'Title', bookmark(name, run(q.title))); if (o.whole) contents.push([1, q.title, name]);
      for (const b of blocks) {
        const named = name + '_' + String(b.attrs.id || '').replace(/\W/g, '_'), h = b.type === N.heading, level = h ? b.attrs.level + (o.whole ? 1 : 0) : 0, listed = o.whole && level > 0 && level < 4, inner = inline(b), title = h && b.textBetween(0, b.content.size, ' ', (l) => (l.type === N.cite ? '(' + X.label(l.attrs.text) + ')' : '')); if (listed && title) contents.push([level, title, named]);
        body += p(h ? 'Heading' + level : b.type === N.quote ? 'Quote' : first ? 'FirstParagraph' : 'BodyText', (wanted.has(named) || listed) && b.attrs.id ? bookmark(named, inner) : inner, !o.whole && level === 1 ? '<w:pageBreakBefore w:val="0"/>' : ''); first = b.type !== N.paragraph;
      }
    }
    const list = X.list([...cited]);
    if (list.length) { const code = 'ADDIN ZOTERO_BIBL {"uncited":[],"omitted":[],"custom":[]} CSL_BIBLIOGRAPHY'; body += p(o.whole ? 'Heading1' : 'Heading2', bookmark('references', run('References'))) + list.map((r, i) => p('Bibliography', (i ? '' : begin(code)) + run(r.line) + (i === list.length - 1 ? char('end') : ''))).join(''); if (o.whole) contents.push([1, 'References', 'references']); }
    /* The page numbers in the contents are for Word to work out (Update Field): nobody else knows them. */
    const front = !o.whole ? '' : p('Title', run(o.title), '<w:spacing w:before="4800"/>') + p('ContentsHeading', run('Contents')) + contents.map(([l, t, a], i) => p('TOC' + l, (i ? '' : begin('TOC \\o "1-3" \\h \\z \\u')) + '<w:hyperlink w:anchor="' + a + '">' + run(t) + '</w:hyperlink>' + (i === contents.length - 1 ? char('end') : ''))).join('');
    const sect = '<w:sectPr><w:headerReference w:type="default" r:id="header"/>' + (o.whole ? '<w:headerReference w:type="first" r:id="none"/>' : '') + '<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/>' + (o.whole ? '<w:titlePg/>' : '') + '</w:sectPr>';
    const relsOf = (links, more = []) => HEAD + '<Relationships xmlns="' + PKG + 'relationships">' + more.map(([id, type, to]) => '<Relationship Id="' + id + '" Type="' + REL + type + '" Target="' + to + '"/>').join('') + links.map((u, i) => '<Relationship Id="link' + (i + 1) + '" Type="' + REL + 'hyperlink" Target="' + x(u) + '" TargetMode="External"/>').join('') + '</Relationships>';
    const prefs = '<data data-version="3" zotero-version="7.0"><session id="' + W.rand(8) + '"/><style id="http://www.zotero.org/styles/chicago-author-date" locale="' + x(lang) + '" hasBibliography="1" bibliographyStyleHasBeenSet="0"/><prefs><pref name="fieldType" value="Field"/></prefs></data>';
    const type = (part, t) => '<Override PartName="/' + part + '" ContentType="application/vnd.openxmlformats-' + t + '+xml"/>', w = 'officedocument.wordprocessingml.', special = (id, t, s) => '<w:footnote w:type="' + t + '" w:id="' + id + '"><w:p><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:r><w:' + s + '/></w:r></w:p></w:footnote>', now = new Date().toISOString().slice(0, 19) + 'Z';
    const files = [
      ['[Content_Types].xml', HEAD + '<Types xmlns="' + PKG + 'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' + type('word/document.xml', w + 'document.main') + type('word/styles.xml', w + 'styles') + type('word/settings.xml', w + 'settings') + type('word/footnotes.xml', w + 'footnotes') + type('word/header1.xml', w + 'header') + type('word/header2.xml', w + 'header') + type('docProps/core.xml', 'package.core-properties') + type('docProps/custom.xml', 'officedocument.custom-properties') + '</Types>'],
      ['_rels/.rels', HEAD + '<Relationships xmlns="' + PKG + 'relationships"><Relationship Id="r1" Type="' + REL + 'officeDocument" Target="word/document.xml"/><Relationship Id="r2" Type="' + PKG + 'relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="r3" Type="' + REL + 'custom-properties" Target="docProps/custom.xml"/></Relationships>'],
      ['docProps/core.xml', HEAD + '<cp:coreProperties xmlns:cp="' + PKG + 'metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>' + x(o.title) + '</dc:title><dcterms:created xsi:type="dcterms:W3CDTF">' + now + '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' + now + '</dcterms:modified></cp:coreProperties>'],
      ['docProps/custom.xml', HEAD + '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">' + (cited.size ? prefs.match(/[\s\S]{1,255}/g).map((t, i) => '<property fmtid="{D5CDD505-2E9C-101B-9397-08002B2CF9AE}" pid="' + (i + 2) + '" name="ZOTERO_PREF_' + (i + 1) + '"><vt:lpwstr>' + x(t) + '</vt:lpwstr></property>').join('') : '') + '</Properties>'],
      ['word/document.xml', HEAD + '<w:document ' + NS + '><w:body>' + front + body + sect.replace('r:id="none"', 'r:id="header2"') + '</w:body></w:document>'],
      ['word/_rels/document.xml.rels', relsOf(rels, [['styles', 'styles', 'styles.xml'], ['settings', 'settings', 'settings.xml'], ['footnotes', 'footnotes', 'footnotes.xml'], ['header', 'header', 'header1.xml'], ['header2', 'header', 'header2.xml']])],
      ['word/styles.xml', styles(lang, named(W.face.font), W.face.size * 2)],
      ['word/settings.xml', HEAD + '<w:settings ' + NS + '><w:zoom w:percent="100"/><w:autoHyphenation/><w:footnotePr><w:footnote w:id="-1"/><w:footnote w:id="0"/></w:footnotePr><w:compat><w:doNotExpandShiftReturn/><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>'],
      ['word/footnotes.xml', HEAD + '<w:footnotes ' + NS + '>' + special(-1, 'separator', 'separator') + special(0, 'continuationSeparator', 'continuationSeparator') + notes.join('') + '</w:footnotes>'],
      ['word/_rels/footnotes.xml.rels', relsOf(noteRels)],
      ['word/header1.xml', HEAD + '<w:hdr ' + NS + '>' + p('Header', run(W.clip(o.title, 50) + ' / ') + begin('PAGE') + run('1') + char('end')) + '</w:hdr>'],
      ['word/header2.xml', HEAD + '<w:hdr ' + NS + '>' + p('Header', '') + '</w:hdr>'],
    ];
    return { blob: await zip(files), unknown: [...unknown], cited: cited.size };
  };
  D.save = (blob, name) => W.save(blob, name, '.docx');
})(window.W);
