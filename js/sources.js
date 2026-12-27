/* Writing Interface — sources and notes. References come from Zotero's exports (CSL JSON, BibTeX) and from the backup.json of
   Second Brain, whose notes are shown in the margin. Neither is ever written to: the book keeps a copy of what it read, in
   bibliography/ and sources/second-brain.json. The reading of references is Second Brain's own, so the keys are the same. */
(function (W) {
  const X = (W.sources = { by: new Map(), brain: null, links: {} }), bib = X, S = W.store;
  const TYPES = { article: 'article-journal', book: 'book', incollection: 'chapter', inbook: 'chapter', inproceedings: 'paper-conference',
    conference: 'paper-conference', phdthesis: 'thesis', mastersthesis: 'thesis', thesis: 'thesis', techreport: 'report', report: 'report',
    online: 'webpage', misc: 'document', unpublished: 'manuscript', movie: 'motion_picture', video: 'motion_picture' };

  function names(s) {
    return String(s || '').split(/\s+and\s+/i).filter(Boolean).map((n) => {
      n = n.trim();
      if (n.includes(',')) { const [family, given] = n.split(/\s*,\s*/); return { family, given }; }
      const parts = n.split(/\s+/);
      return parts.length === 1 ? { literal: n } : { family: parts.pop(), given: parts.join(' ') };
    });
  }

  bib.parseBibtex = (txt) => {
    const out = [], n = txt.length;
    let i = 0;
    while ((i = txt.indexOf('@', i)) >= 0) {
      const m = /^@(\w+)\s*[{(]\s*/.exec(txt.slice(i, i + 80));
      if (!m) { i++; continue; }
      const type = m[1].toLowerCase();
      i += m[0].length;
      if (['comment', 'preamble', 'string'].includes(type)) continue;
      let j = i;
      while (j < n && txt[j] !== ',' && txt[j] !== '}') j++;
      const key = txt.slice(i, j).trim(), f = {};
      i = j + 1;
      while (i < n) {
        while (i < n && /[\s,]/.test(txt[i])) i++;
        if (txt[i] === '}' || txt[i] === ')') { i++; break; }
        const fm = /^([\w-]+)\s*=\s*/.exec(txt.slice(i, i + 120));
        if (!fm) break;
        i += fm[0].length;
        let val = '';
        if (txt[i] === '{') {
          const s = i; let depth = 0;
          do { if (txt[i] === '{') depth++; else if (txt[i] === '}') depth--; i++; } while (i < n && depth > 0);
          val = txt.slice(s + 1, i - 1);
        } else if (txt[i] === '"') {
          const s = ++i; let depth = 0;
          while (i < n && (txt[i] !== '"' || depth > 0)) { if (txt[i] === '{') depth++; else if (txt[i] === '}') depth--; i++; }
          val = txt.slice(s, i); i++;
        } else { const s = i; while (i < n && !/[,}\s]/.test(txt[i])) i++; val = txt.slice(s, i); }
        f[fm[1].toLowerCase()] = val.replace(/[{}]/g, '').replace(/\\([&%$#_])/g, '$1').replace(/---?/g, '–').replace(/\s+/g, ' ').trim();
      }
      const year = f.year || (f.date || '').slice(0, 4);
      const csl = { id: key, 'citation-key': key, type: TYPES[type] || 'document', title: f.title, author: names(f.author), editor: names(f.editor),
        'container-title': f.journal || f.journaltitle || f.booktitle, publisher: f.publisher || f.institution || f.school,
        'publisher-place': f.address || f.location, volume: f.volume, issue: f.number, page: f.pages, URL: f.url, DOI: f.doi };
      if (year) csl.issued = { 'date-parts': [[Number(year) || year]] };
      for (const k in csl) if (csl[k] == null || (Array.isArray(csl[k]) && !csl[k].length)) delete csl[k];
      out.push(csl);
    }
    return out;
  };

  bib.year = (s) => {
    const d = s.issued || {};
    if (d['date-parts'] && d['date-parts'][0] && d['date-parts'][0][0]) return String(d['date-parts'][0][0]);
    const m = /\d{4}/.exec(d.raw || d.literal || '');
    return m ? m[0] : 'n.d.';
  };
  const people = (s) => (s.author && s.author.length ? s.author : s.editor && s.editor.length ? s.editor : s.director || s.translator || s.contributor || []);
  const fam = (p) => p.family || p.literal || p.given || '';

  /* "Goody 1977" */
  bib.short = (s) => {
    if (!s) return 'Unknown source';
    const p = people(s);
    const who = !p.length ? W.clip(s.title || 'Untitled', 24) : p.length === 1 ? fam(p[0]) : p.length === 2 ? fam(p[0]) + ' & ' + fam(p[1]) : fam(p[0]) + ' et al.';
    return who + ' ' + bib.year(s);
  };
  /* Parts of a full reference, for display. */
  bib.full = (s) => {
    const p = people(s).map((a, i) => (a.literal ? a.literal : i === 0 ? [a.family, a.given].filter(Boolean).join(', ') : [a.given, a.family].filter(Boolean).join(' ')));
    const authors = p.length > 1 ? p.slice(0, -1).join(', ') + ' and ' + p[p.length - 1] : p[0] || '';
    const tail = [];
    const eds = s.author && s.author.length && s.editor && s.editor.length ? s.editor.map((a) => a.literal || [a.given, a.family].filter(Boolean).join(' ')) : [];
    if (eds.length) tail.push('Edited by ' + (eds.length > 1 ? eds.slice(0, -1).join(', ') + ' and ' + eds[eds.length - 1] : eds[0]));
    if (s['container-title']) tail.unshift(s['container-title'] + (s.volume ? ' ' + s.volume : '') + (s.issue ? ' (' + s.issue + ')' : '') + (s.page ? ': ' + s.page : ''));
    if (s.publisher) tail.push((s['publisher-place'] ? s['publisher-place'] + ': ' : '') + s.publisher);
    return { authors, year: bib.year(s), title: s.title || 'Untitled', tail: tail.join('. ') };
  };
  /* The address of the work in a Zotero library, when the export has it: as its id, or put there by Better BibTeX (see README). */
  X.uri = (s) => { for (const u of [s.id, s.uri, s._uri, s.custom && s.custom.uri]) if (/^https?:\/\/zotero\.org\/(users|groups)\/[\w\/]+\/items\/[A-Z0-9]{8}$/.test(u || '')) return u; return null; };
  /* A link that shows the work in Zotero, when the export says which it is. */
  bib.zoteroLink = (s) => {
    const m = /zotero\.org\/(users|groups)\/([\w\/]+)\/items\/([A-Z0-9]{8})/.exec(X.uri(s) || '');
    return m ? (m[1] === 'groups' ? 'zotero://select/groups/' + m[2] + '/items/' + m[3] : 'zotero://select/library/items/' + m[3]) : s._zotero && s['citation-key'] && s.id === s['citation-key'] ? 'zotero://select/items/@' + encodeURIComponent(s.id) : null;   // the last kind is Better BibTeX's
  };

  /* Citation key: Better BibTeX's when present, otherwise a stable author-year-word key. */
  bib.keyFor = (s, taken) => {
    let key = s['citation-key'] || s['citation-label'];
    if (!key && typeof s.id === 'string' && /^[\w:.-]+$/.test(s.id) && !/^\d+$/.test(s.id)) key = s.id;
    if (!key) {
      const p = people(s)[0];
      const word = (String(s.title || '').toLowerCase().match(/[a-z0-9]{4,}/) || [''])[0];
      key = ((p ? fam(p) : 'anon') + bib.year(s).replace('n.d.', '') + word).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');
    }
    let k = key, n = 1;
    while (taken && taken.has(k)) k = key + String.fromCharCode(96 + ++n);
    return k;
  };

  bib.parseFile = (name, text) => {
    if (/\.json$/i.test(name) || (!/\.bib(tex)?$/i.test(name) && /^\s*[\[{]/.test(text))) { const j = JSON.parse(text.replace(/^\uFEFF/, '')); return (Array.isArray(j) ? j : j.items || []).filter((x) => x && typeof x === 'object'); }
    return bib.parseBibtex(text);
  };


  /* ---- citations in a text: [@key, p. 42], [see @a, p. 2; -@b] ---- */
  const PART = /^\s*(?:([^@]*?)\s+)?(-?)@([\w:.#$%&+?<>~\/-]*\w)\s*(?:,\s*(.*?))?\s*$/;
  X.parts = (text) => { const out = String(text).split(';').map((p) => PART.exec(p)); return out.every(Boolean) ? out.map(([, pre, bare, key, at]) => ({ pre: pre || '', bare: !!bare, key, at: at || '' })) : null; };
  X.keys = (text) => [...new Set([...String(text || '').matchAll(/\[([^\[\]]*@[^\[\]]+)\]/g)].flatMap((m) => (X.parts(m[1]) || []).map((c) => c.key)))];
  X.mark = (key, at) => '@' + key + (at ? ', ' + (/^\d/.test(at) ? (/[-–,]/.test(at) ? 'pp. ' : 'p. ') : '') + at : '');
  /* "Goody 1977, p. 81" */
  X.label = (text) => (X.parts(text) || []).map((c) => { const s = X.by.get(c.key); return (c.pre ? c.pre + ' ' : '') + (s ? (c.bare ? bib.year(s) : bib.short(s)) : '@' + c.key + '?') + (c.at ? ', ' + c.at : ''); }).join('; ');
  X.unknown = (text) => (X.parts(text) || []).some((c) => !X.by.has(c.key));
  X.show = (text, round) => String(text || '').replace(/\[([^\[\]]*@[^\[\]]+)\]/g, (m, t) => (X.parts(t) ? (round ? '(' + X.label(t) + ')' : X.label(t)) : m));
  X.line = (s) => { const f = bib.full(s); return (f.authors ? f.authors.replace(/\.$/, '') + '. ' : '') + f.year.replace(/\.$/, '') + '. ' + f.title.replace(/[.\s]+$/, '') + (/[?!]$/.test(f.title) ? ' ' : '. ') + (f.tail ? f.tail.replace(/[.\s]+$/, '') + '.' : '') + (s.DOI ? ' https://doi.org/' + String(s.DOI).replace(/^https?:\/\/(dx\.)?doi\.org\//, '') : ''); };
  X.list = (keys) => keys.filter((k) => X.by.has(k)).map((k) => ({ key: k, line: X.line(X.by.get(k)) })).sort((a, b) => a.line.localeCompare(b.line));
  X.search = (q) => { const w = q.toLowerCase().split(/\s+/).filter(Boolean); return [...X.by].filter(([k, s]) => { const t = (k + ' ' + X.line(s)).toLowerCase(); return w.every((x) => t.includes(x)); }).sort((a, b) => bib.short(a[1]).localeCompare(bib.short(b[1]))); };

  /* ---- what is read: files in bibliography/, and the copy of Second Brain ---- */
  let files = new Map(), marks = new Map();
  const COPY = 'sources/second-brain.json', BIB = /\.(json|bib|bibtex)$/i;
  X.build = () => {
    X.by.clear(); const b = X.brain, theirs = b ? b.bibliography.map((f) => ({ ...f, first: (b.zotero || []).includes(f.name) })).sort((x, y) => y.first - x.first || x.name.localeCompare(y.name)) : [];
    const mine = [...files].map(([name, text]) => ({ name, text })).sort((x, y) => /^zotero\./.test(y.name) - /^zotero\./.test(x.name) || x.name.localeCompare(y.name));
    for (const f of [...mine, ...theirs]) {
      let items = []; try { items = bib.parseFile(f.name, f.text); } catch (e) { console.info('Could not read ' + f.name, e.message); }
      for (const s of items) { s._zotero = !!f.first || /^zotero\./.test(f.name); const base = bib.keyFor(s), prev = X.by.get(base); if (prev && (s['citation-key'] || prev.title === s.title)) continue; X.by.set(prev ? bib.keyFor(s, X.by) : base, s); }
    }
  };
  /* The parts of a Second Brain backup that are of use here. Its undo history is left out. */
  X.readBrain = (text) => {
    const b = JSON.parse(text.replace(/^\uFEFF/, '')); if (!b || !Array.isArray(b.entities) || (b.app && b.app !== 'second-brain')) throw new Error('this is not the backup.json of a Second Brain');
    const str = (v) => (v == null ? undefined : String(v)), entities = b.entities.filter((e) => e && typeof e.id === 'string' && ['note', 'question', 'connection', 'hub', 'project', 'source'].includes(e.type) && !e.deleted).map((e) => ({ id: e.id, type: e.type, kind: str(e.kind), title: str(e.title), key: str(e.key), body: String(e.body || ''), members: Array.isArray(e.members) ? e.members.filter((m) => typeof m === 'string') : undefined, author: str(e.author), modified: str(e.modified || e.created) }));
    return { app: 'second-brain', saved: str(b.saved), entities, zotero: Array.isArray(b.zotero) ? b.zotero : [], bibliography: (Array.isArray(b.bibliography) ? b.bibliography : []).filter((f) => f && typeof f.name === 'string' && typeof f.text === 'string').map((f) => ({ name: f.name, text: f.text })) };
  };
  X.entity = (id) => (X.brain ? X.brain.entities.find((e) => e.id === id) : null);
  /* What a thing is joined to: its connections and hubs, what they join, and the notes that cite the same work. */
  X.around = (id) => { const all = X.brain ? X.brain.entities : [], me = X.entity(id), out = new Set((me && me.members) || []); for (const e of all) if (e.members && e.members.includes(id)) { out.add(e.id); if (e.type === 'connection') e.members.forEach((m) => out.add(m)); } out.delete(id); return all.filter((e) => out.has(e.id) && e.type !== 'source' && e.type !== 'project'); };

  /* ---- the two files that are followed, wherever they are ---- */
  const NAMES = { brain: 'Second Brain', zotero: 'Zotero' }, where = (what) => what + ':' + W.book.id;
  const allowed = async (h, ask) => { const o = { mode: 'read' }; if (!h.queryPermission) return true; try { return (await h.queryPermission(o)) === 'granted' || (!!ask && (await h.requestPermission(o)) === 'granted'); } catch (e) { return false; } };
  async function take(what, name, text) {
    if (what === 'brain') { const b = X.readBrain(text); await S.write(COPY, JSON.stringify(b)); X.brain = b; return; }
    if (!bib.parseFile(name, text).length) throw new Error('there are no sources in it. Export as Better CSL JSON, CSL JSON or BibTeX');
    const to = /\.bib(tex)?$/i.test(name) ? 'zotero.bib' : 'zotero.json', old = to === 'zotero.bib' ? 'zotero.json' : 'zotero.bib';
    marks.set(to, await S.write('bibliography/' + to, text)); files.set(to, text); if (files.has(old)) { await S.drop('bibliography/' + old); files.delete(old); marks.delete(old); }
  }
  const mark = (f) => f.lastModified + ':' + f.size;
  X.connect = async (what) => {
    let h = null, f = null;
    try {
      if (window.showOpenFilePicker) { [h] = await window.showOpenFilePicker({ id: 'writing-' + what, multiple: false, types: [what === 'brain' ? { description: 'backup.json of Second Brain', accept: { 'application/json': ['.json'] } } : { description: 'Export from Zotero', accept: { 'application/json': ['.json'], 'text/plain': ['.bib', '.bibtex'] } }] }); f = await h.getFile(); }
      else f = await new Promise((done) => { const i = W.h('input', { type: 'file', accept: what === 'brain' ? '.json' : '.json,.bib,.bibtex' }); i.onchange = () => done(i.files[0]); i.oncancel = () => done(null); i.click(); });
    } catch (e) { if (e.name !== 'AbortError') W.toast(e.message); return; }
    if (!f) return; const text = await f.text(); let why = null;
    const home = h && S.root.resolve ? await S.root.resolve(h).catch(() => null) : null;          // already in bibliography/: followed there
    if (home && home[0] === 'bibliography' && what === 'zotero') { await S.turn(() => scan()); X.build(); W.app.sourced(); return W.toast('That file is in the book already, and is followed there.'); }
    await S.turn(async () => { try { await take(what, f.name, text); } catch (e) { if (e instanceof DOMException) throw e; why = e.message; } });
    if (why) return W.toast('“' + f.name + '” was not used: ' + why + '.'); if (S.failed) return;
    X.links[what] = h ? { h, on: true, mark: mark(f) } : null; if (h) S.keep(where(what), h);
    X.build(); W.app.sourced(); W.toast(what === 'brain' ? W.count(X.brain.entities.filter((e) => e.type !== 'source').length, 'note, question and idea', 'notes, questions and ideas') + ' from Second Brain.' : W.count(X.by.size, 'source') + ' in all.');
  };
  X.again = async (what) => { const l = X.links[what]; if (!l) return X.connect(what); l.on = await allowed(l.h, true); if (!l.on) return W.toast('The browser did not allow it. What was read before is still here.'); l.mark = ''; await S.turn(async () => { if (await look()) W.app.sourced(); }); W.margin.draw(); };
  X.forget = async (what) => { X.links[what] = null; S.keep(where(what), null); await S.turn(async () => { if (what === 'brain') { X.brain = null; await S.drop(COPY); } else for (const n of ['zotero.json', 'zotero.bib']) if (files.has(n)) { await S.drop('bibliography/' + n); files.delete(n); marks.delete(n); } }); X.build(); W.app.sourced(); };

  async function scan() {
    let any = false; const there = new Set();
    for (const [n, h] of await S.list('bibliography')) { if (!BIB.test(n)) continue; there.add(n); const f = await h.getFile(), m = mark(f); if (marks.get(n) === m || !f.size) continue; const text = await f.text(); try { bib.parseFile(n, text); } catch (e) { continue; } marks.set(n, m); files.set(n, text); any = true; }   // half written: next time
    for (const n of [...files.keys()]) if (!there.has(n)) { files.delete(n); marks.delete(n); any = true; }
    return any;
  }
  /* Anything new? Called in turn with the rest of the reading and writing. */
  async function look() {
    let any = await scan();
    for (const what of ['brain', 'zotero']) {
      const l = X.links[what]; if (!l || !l.on) continue;
      try { const f = await l.h.getFile(), m = mark(f); if (m === l.mark || !f.size) continue; await take(what, f.name, await f.text()); l.mark = m; l.bad = ''; any = true; }
      catch (e) { if (e.name === 'NotAllowedError') { l.on = false; W.margin.draw(); } else if (l.bad !== e.message) l.bad = e.message; else if (!l.told) { l.told = true; W.toast('Could not follow ' + NAMES[what] + ': ' + e.message + '. What was read before is still here.'); } }
    }
    if (any) X.build(); return any;
  }
  X.look = look;
  X.open = async () => {
    files = new Map(); marks = new Map(); X.brain = null; X.links = {};
    await S.turn(async () => {
      const t = await S.text(COPY); if (t) try { X.brain = X.readBrain(t); } catch (e) { console.info('sources/second-brain.json', e.message); }
      for (const what of ['brain', 'zotero']) { const h = await S.kept(where(what)); if (h) X.links[what] = { h, on: await allowed(h), mark: '' }; }
      await look(); X.build();
    });
  };
  X.has = (what) => (what === 'brain' ? !!X.brain : files.size > 0);
})(window.W);
