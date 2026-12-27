// The Markdown round trip and the order of a book, without a browser: node tests/unit.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const noop = () => {}, ctx = vm.createContext({ console, URL, setTimeout, clearTimeout, navigator: { platform: '', userAgent: '' }, document: { addEventListener: noop, documentElement: { style: {} }, createElement: () => ({ style: {} }) } });
ctx.window = ctx; ctx.W = { store: {} };
for (const f of ['vendor/prosemirror.js', 'js/util.js', 'js/math.js', 'js/markdown.js', 'js/history.js', 'js/sentences.js', 'js/book.js', 'js/sources.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/^"use strict";var PM=/, 'var PM='), ctx, { filename: f });
const { W } = ctx, { md } = W, S = md.schema, list0 = (x) => JSON.stringify(x);

// What is written can be read back.
const back = (t) => md.write(md.read(t));
for (const t of ['Plain. ^a', '# Head ^b', '> A quote.\\\n> Two lines. ^c', 'A *list* is **not** a ***line***. ^d', 'See [Lists](lists.md#^ab12). ^e', 'Known.^[See [@goody1977, p. 3].] ^f', '[@goody1977, p. 3] and [sic] and [...] ^g', '- one\\\n- two ^h', '5 \\* 3 ^i', 'If $x^2 \\$ [0,1)$ then $$\\frac{a}{b}$$ so. ^j', '[Big *and* [@a] $[0,1)$^[n] words]{font="Georgia" size=14} here. ^k', 'It cost $5 ^l', 'A [line *and* [@a]]{.underline} and [both]{.underline font="Georgia" size=14}. ^n', '[$x$]{}5 ^m']) assert.strictEqual(back(t), t);
assert.strictEqual(md.read('A[^1].\n\n[^1]: The note.').firstChild.child(1).attrs.text, 'The note.');
assert.strictEqual(md.read('One line\nwrapped.').textContent, 'One line wrapped.');
assert.strictEqual(md.read('2 * 3 is *odd').textContent, '2 * 3 is *odd');
assert.strictEqual(md.read('# Head\nText').childCount, 2);
assert.ok(md.read('a ^x\n\nb ^x').child(1).attrs.id !== 'x');

assert.strictEqual(md.read('From $20,000 to $30,000, or US$5/US$6.').firstChild.childCount, 1); assert.strictEqual(md.plain('A [big]{.underline size=14} $x^2$ [@a].'), 'A big x^2 [@a].'); assert.strictEqual(md.words('One $x^2 + y$ [two]{font="Georgia"}.'), 2); assert.strictEqual(md.read('[x]{color=red}').textContent, '[x]{color=red}');
// Equations.
const Q = W.math; for (const t of ['\\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}', '\\sum_{i=1}^{n} i^2 = \\int_0^\\infty e^{-x}\\,dx', '\\begin{pmatrix} 1 & 2 \\\\ 3 & 4 \\end{pmatrix}', "f'(x) = \\lim_{h \\to 0} \\hat{x}", '\\left\\{ x \\middle| \\text{if } x > 0 \\right.', '\\mathbb{R} \\not= \\mathbf{v}', '\\begin{cases} 1 & x \\\\ 0 & y \\end{cases}', '\\overset{a}{b} \\underbrace{x+y}_{n}']) { assert.strictEqual(list0(Q.read(t).bad), '[]', t); for (const s of [Q.html(t), Q.word(t, true)]) { const open = []; for (const [, end, tag, self] of s.matchAll(/<(\/?)([\w:]+)[^>]*?(\/?)>/g)) if (!self) { if (end) assert.strictEqual(open.pop(), tag); else open.push(tag); } assert.strictEqual(open.length, 0); } }
assert.strictEqual(list0(Q.read('\\foo + 1').bad), '["\\\\foo"]'); assert.ok(Q.html('\\mathbb{R}').includes('ℝ')); assert.ok(!/<script/.test(Q.html('\\text{<script>}</math><script>'))); for (const t of ['{', '}', '^', '_', '\\left(', '\\frac', '\\begin{matrix}', '\\', '\\sqrt[', '{'.repeat(3000)]) { Q.html(t); Q.word(t); }

// Any page at all survives being written and read, twice over.
let seed = 11; const r = (n) => (seed = (seed * 48271) % 2147483647) % n, pick = (a) => a[r(a.length)];
const bits = ['word', ' ', 'two words', '*', '**', '[', ']', '(', ')', '\\', '^', '^[', '[^1]', '](', '#', '# ', '> ', '>', '{.underline}', '- ', '1. ', '---', '|', '`', '```', '_x_', '[@goody, p. 3]', 'é', '“q”', '^id', ' ^id', '!', '\u00a0', '&', '<b>', '[^1]: x', '$', '$', '$x$', '{', '{size=14}', ']{size=14}'];
const word = () => Array.from({ length: 1 + r(5) }, () => pick(bits)).join('');
const simple = (d) => JSON.stringify(d.toJSON(), (k, v) => (k === 'id' ? undefined : v));
for (let n = 0; n < 40000; n++) {
  const inl = () => Array.from({ length: 1 + r(5) }, () => { const k = r(12), at = r(4) ? [] : [S.marks.type.create(pick([{ size: 14 }, { font: 'Georgia' }, { font: 'Georgia', size: 9.5 }]))]; if (k === 10) return S.nodes.math.create({ tex: pick(['x^2', '[0,1)', '\\left[ a', '5']), block: !r(3) }, null, at); if (k === 2) return S.nodes.cite.create({ text: pick(['@goody, p. 3', 'see @a, ch. 2; -@b', '@x']) }); if (k === 0) return S.nodes.break.create(); if (k === 1) return S.nodes.footnote.create({ text: word() }); let m = at; if (r(3) === 0) m = S.marks.em.create().addToSet(m); if (r(3) === 0) m = S.marks.strong.create().addToSet(m); if (r(5) === 0) m = S.marks.link.create({ href: 'other.md' }).addToSet(m); if (r(5) === 0) m = S.marks.underline.create().addToSet(m); return S.text(word(), m); });
  const block = () => { const t = pick(['paragraph', 'paragraph', 'quote', 'heading']); return S.nodes[t].create(t === 'heading' ? { id: W.rand(5), level: 1 + r(3) } : { id: W.rand(5) }, t === 'heading' ? inl().filter((x) => x.type !== S.nodes.break) : inl()); };
  const doc = S.nodes.doc.create(null, Array.from({ length: 1 + r(3) }, block)), one = md.write(doc), d2 = md.read(one), two = md.write(d2);
  const text = (d) => { const o = []; d.forEach((b) => { const t = b.textBetween(0, b.content.size, '', (l) => (l.type === S.nodes.footnote ? '{' + l.attrs.text + '}' : l.type === S.nodes.cite ? '[' + l.attrs.text + ']' : l.type === S.nodes.math ? '<' + l.attrs.block + l.attrs.tex + '>' : '\n')).trim().replace(/\s+/g, ' '); if (t) o.push(b.type.name + b.attrs.id + ':' + t); }); return o.join('\n'); };
  if (md.blocks(doc).length) assert.strictEqual(text(d2), text(doc), 'lost in:\n' + one);
  assert.strictEqual(md.write(md.read(two)), two, 'not stable:\n' + one);
}

// Order.
const P = (id, ...needs) => ({ id, title: id, needs });
const list = (x) => JSON.stringify(x);
assert.strictEqual(list(W.book.sorted([P('a', 'c'), P('b'), P('c')], ['a', 'b', 'c'])), list(['b', 'c', 'a']));
assert.strictEqual(list(W.book.sorted([P('a'), P('b'), P('c')], ['c', 'a'])), list(['c', 'a', 'b']));
assert.strictEqual(W.book.sorted([P('a', 'b'), P('b', 'a')], ['a', 'b']).length, 2);
assert.strictEqual(W.book.troubles([P('a', 'b'), P('b')], ['a', 'b']).get('a').length, 1);
assert.strictEqual(W.book.troubles([P('a', 'b'), P('b')], ['b', 'a']).size, 0);
assert.ok(/each other/.test(W.book.troubles([P('a', 'b'), P('b', 'a')], ['a', 'b']).get('a')[0]));
assert.strictEqual(W.slug('How did Lists become “Law”?'), 'how-did-lists-become-law');
// Sources: the keys are those of Second Brain, whichever way a work arrives.
const X = W.sources; X.brain = X.readBrain(JSON.stringify({ app: 'second-brain', entities: [{ id: 'n-1', type: 'note', kind: 'quote', body: 'Edges. [@goody1977domestication, p. 81]' }, { id: 'x-1', type: 'connection', members: ['n-1', 'q-1'] }, { id: 'q-1', type: 'question', title: 'Why?' }], history: { undo: [1] },
  bibliography: [{ name: 'a.json', text: JSON.stringify([{ type: 'book', title: 'The Domestication of the Savage Mind', author: [{ family: 'Goody', given: 'Jack' }], issued: { 'date-parts': [[1977]] }, publisher: 'CUP' }]) }, { name: 'b.bib', text: '@book{ong1982, title={Orality and {Literacy}}, author={Ong, Walter J.}, year=1982, publisher={Methuen}}' }] }));
X.build(); assert.strictEqual(list([...X.by.keys()].sort()), list(['goody1977domestication', 'ong1982'])); assert.ok(!('history' in X.brain));
assert.strictEqual(X.label('see @goody1977domestication, p. 81; -@ong1982'), 'see Goody 1977, p. 81; 1982'); assert.strictEqual(X.mark('a', '3-4'), '@a, pp. 3-4'); assert.strictEqual(X.parts('me@example.com'), null);
assert.strictEqual(X.line(X.by.get('ong1982')), 'Ong, Walter J. 1982. Orality and Literacy. Methuen.'); assert.strictEqual(list(X.around('n-1').map((e) => e.id)), list(['x-1', 'q-1'])); assert.throws(() => X.readBrain('{"app":"other","entities":[]}'));
assert.ok(md.read('Mail [me@example.com] and [@a](b.md).').firstChild.content.content.every((n) => n.type !== S.nodes.cite));
// Sentences: where they end, and what became of one.
const T = W.sentences, of = (t) => list([...T.of(t)]);
assert.strictEqual(of('One. Two!^[A note. Of two.] “Three?” he asked. See p. 3 and e.g. Goody, by J. Goody et al. Then *four*. No. It is [@goody, p. 3]. And I. So 3.5 it is'), list(['One.', 'Two!^[A note. Of two.]', '“Three?” he asked.', 'See p. 3 and e.g. Goody, by J. Goody et al.', 'Then *four*.', 'No.', 'It is [@goody, p. 3].', 'And I.', 'So 3.5 it is']));
for (let i = 0; i < 3000; i++) { const b = md.read(Array.from({ length: 6 }, word).join(' ')).firstChild, c = T.cut(b); c.forEach((x, k) => assert.ok(x.from < x.to && x.to <= b.content.size && (!k || x.from >= c[k - 1].to))); }
const past = (...pages) => { const last = new Map(), l = pages.map((p, i) => { const e = { t: 't' + i, set: {}, del: [] }; for (const k in p) if (last.get(k) !== p[k]) { e.set[k] = p[k]; last.set(k, p[k]); } for (const k of [...last.keys()]) if (!(k in p)) { e.del.push(k); last.delete(k); } return e; }); W.history.of = () => ({ list: l, last }); const p = pages[pages.length - 1], blocks = Object.keys(p).map((id) => ({ id, text: p[id] })); return { of: (id, i) => list(T.versions('x', blocks, id, i).map((v) => v.t + ' ' + v.text)), gone: (id) => list(T.removed('x', blocks, id).map((v) => v.text + '<' + v.after)) }; };
let h = past({ a: 'Alpha is first. Be' }, { a: 'Alpha is first. Beta comes second.' }, { a: 'New start. Alpha is the first. Beta comes second.' }, { a: 'New start. Alpha is the very first. Beta comes last.' });
assert.strictEqual(h.of('a', 1), list(['t3 Alpha is the very first.', 't2 Alpha is the first.', 't0 Alpha is first.'])); assert.strictEqual(h.of('a', 2), list(['t3 Beta comes last.', 't1 Beta comes second.'])); assert.strictEqual(h.of('a', 0), list(['t2 New start.']));
h = past({ a: 'One old thing. Two old things.' }, { a: 'One old thing.', b: 'Two old things.' }, { a: 'One old thing.', b: 'Two new things. More.' }); assert.strictEqual(h.of('b', 0), list(['t2 Two new things.', 't0 Two old things.']), 'followed to another paragraph');
h = past({ a: 'Cut this one. Stay here.' }, { a: 'Stay here.' }, { a: 'Stay here.', b: 'Cut this one.' }, { a: 'Stay here.', b: 'Cut this one again.' }); assert.strictEqual(h.of('b', 0), list(['t3 Cut this one again.', 't2 Cut this one.']), 'cut, and later pasted');
h = past({ a: 'One is here. Two is gone. Three stays.' }, { a: 'One is here. Three stays.' }, { a: 'One is here. Three stays on.' }); assert.strictEqual(h.gone('a'), list(['Two is gone.<One is here.'])); assert.strictEqual(list(T.diff('a big old list', 'a big list')), list([['a big ', false], ['old ', true], ['list', false]]));
console.log('unit test passed');
