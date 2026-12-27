/* Writing Interface — an AI beside you. Off to begin with. On, it is on for one page: that page alone is copied to ai/page.md
   whenever you pause, and what an AI writes in ai/comments/ appears in the margin. Turning it off, or leaving the page, wipes the copy.
   The AI runs in its own window (Claude Code, Codex) with your own login; this page never sees it. */
(function (W) {
  const { h } = W, X = (W.ai = { on: null, turn: 0, heard: 0 }), S = W.store;
  const PAUSE = 4000, MOST = 45000;                      // share when you have paused this long, or have gone on this long
  let minds = new Map(), works = new Map(), seen = new Map(), since = 0, timer = null, poll = null, observer = null, odd = new Map(), last = '';

  X.set = async (id) => {
    if (X.on === id) return; const was = X.on;
    X.on = id; clearTimeout(timer); timer = null; since = 0; seen = new Map(); works = new Map(); minds = new Map(); last = '';
    if (id && S.kind !== 'folder') { X.on = null; W.toast('An AI can only read along when the book is in a folder on this computer.'); return; }
    if (id) {
      await S.turn(async () => {
        for (const n in W.aikit) try { if ((await S.text('ai/' + n)) !== W.aikit[n]) await S.write('ai/' + n, W.aikit[n]); } catch (e) { console.warn('ai/' + n, e); }
        if (!X.turn) { const t = /^turn: (\d+)/m.exec((await S.text('ai/page.md')) || ''); X.turn = t ? +t[1] : 0; }
      });
      X.heard = 0; await share(); watch();
    } else if (was) { clearTimeout(poll); if (observer) observer.disconnect(); observer = null; await X.wipe(); }
    W.app.chrome(); W.margin.draw();
  };
  X.wipe = () => S.turn(async () => { if (S.kind === 'folder' && (await S.file('ai/page.md'))) { const t = /^turn: (\d+)/m.exec((await S.text('ai/page.md')) || ''); X.turn = Math.max(X.turn, t ? +t[1] : 0); await S.write('ai/page.md', '---\nturn: ' + X.turn + '\nlive: off\n---\n'); } });

  /* One paragraph a line: [code @turn] text */
  const STATE = { open: 'waiting', todo: 'on the to-do list', done: 'done', gone: 'dismissed or dealt with' };
  async function share() {
    clearTimeout(timer); timer = null; since = 0; const p = W.app.page; if (!X.on || !p || p.id !== X.on) return;
    const blocks = W.md.blocks(W.editor.doc()), cited = W.sources.list(W.editor.cited()), mind = W.thoughts.page === p.id ? W.thoughts.items.filter((t) => t.text.trim()).map((t) => ({ id: t.id, line: 'on [' + t.at + ']' + (t.end ? ' to [' + t.end + ']' : '') + (t.about ? ' “' + W.clip(W.md.plain(t.about), 160) + (t.end ? '…' : '') + '”' : '') + ': ' + t.text.replace(/\s*\n\s*/g, ' / ').trim() })) : [], text = blocks.map((b) => b.id + b.text).join('\n') + mind.map((t) => t.id + t.line).join('\n') + p.title + JSON.stringify(cited); if (text === last) return; last = text; X.turn++;
    const now = new Map(blocks.map((b) => [b.id, b.text])); for (const [id, t] of now) if (!seen.has(id) || seen.get(id).text !== t) seen.set(id, { text: t, turn: X.turn }); for (const id of [...seen.keys()]) if (!now.has(id)) seen.delete(id);
    for (const r of cited) if (!works.has(r.key) || works.get(r.key).line !== r.line) works.set(r.key, { line: r.line, turn: X.turn });
    for (const t of mind) if (!minds.has(t.id) || minds.get(t.id).line !== t.line) minds.set(t.id, { line: t.line, turn: X.turn });
    const said = W.margin.items.filter((c) => c.by !== 'me' && !/^reader:/.test(c.by) && c.kind !== 'todo').slice(-60).map((c) => 'said [' + (c.at || '-') + '] ' + c.kind + ' (' + STATE[c.state] + '): ' + W.clip((c.about ? '“' + c.about + '” ' : '') + (c.suggest != null ? '→ ' + c.suggest + ' ' : '') + (c.text || ''), 140));
    const out = '---\npage: ' + JSON.stringify(p.id) + '\ntitle: ' + JSON.stringify(p.title) + '\nturn: ' + X.turn + '\nlive: on\n---\n\n' + blocks.map((b) => '[' + b.id + ' @' + seen.get(b.id).turn + '] ' + b.text.replace(/\\\n(> )?/g, ' / ').replace(/\n/g, ' ')).join('\n\n') + '\n' + (cited.length ? '\n' + cited.map((r) => 'source [' + r.key + ' @' + works.get(r.key).turn + '] ' + r.line.replace(/\s+/g, ' ')).join('\n') + '\n' : '') + (mind.length ? '\n' + mind.map((t) => 'thought [' + t.id + ' @' + minds.get(t.id).turn + '] ' + t.line).join('\n') + '\n' : '') + (said.length ? '\n' + said.join('\n') + '\n' : '');
    const id = X.on; await S.turn(async () => { if (X.on === id) await S.write('ai/page.md', out); });
  }
  X.changed = () => { if (!X.on) return; const now = Date.now(); since = since || now; clearTimeout(timer); timer = setTimeout(share, Math.max(0, Math.min(PAUSE, since + MOST - now))); };
  X.said = () => { /* what became of a comment goes along with the next change */ };

  /* ---- what the AI wrote ---- */
  const read = (name, text) => {
    const { meta, body, head } = W.readFile(text); if (!head) throw new Error('it must begin with a block of “key: value” lines between two lines of ---');
    if (String(meta.page) !== X.on) throw new Error('page must be ' + X.on);
    const kind = String(meta.kind || 'question'); if (!W.margin.KIND[kind]) throw new Error('kind must be question, missing, reading, check, grammar or thinking');
    if (!body && meta.suggest == null) throw new Error('it says nothing yet');
    const mind = meta.thought ? W.thoughts.items.find((t) => t.id === String(meta.thought)) : null; if (meta.thought && !mind) throw new Error('there is no thought ' + W.clip(meta.thought, 20)); if (mind) { meta.at = mind.at; meta.about = null; }
    const about = meta.about == null ? '' : String(meta.about), r = meta.at || about ? W.editor.find(String(meta.at || ''), about) : null;
    return { id: W.rand(6), kind, thought: mind ? mind.id : undefined, text: body, at: r ? W.editor.doc().resolve(r.from).node(1).attrs.id : undefined, about: about || undefined, suggest: meta.suggest == null ? undefined : String(meta.suggest), by: String(meta.author || 'ai'), t: new Date().toISOString(), state: meta.todo === true ? 'todo' : 'open' };
  };
  async function take() {
    const id = X.on; if (!id) return;
    await S.turn(async () => {
      const got = [], names = [];
      for (const [name, fh] of await S.list('ai/comments')) {
        if (!/\.md$/i.test(name)) continue; const f = await fh.getFile(), m = S.mark(f); if (odd.get(name) === m + '!') continue;
        try { const c = read(name, await f.text()); got.push(c); names.push(name); } catch (e) { if (odd.get(name) === m) { odd.set(name, m + '!'); W.toast('A comment was not used (' + name + '): ' + e.message + '.'); } else odd.set(name, m); }   // perhaps half written: look again
      }
      const here = await S.file('ai/here.txt'); X.heard = here ? here.lastModified : 0;
      if (!got.length || X.on !== id || W.margin.page !== id) return;
      W.margin.items.push(...got); await S.write('margin/' + id + '.json', JSON.stringify(W.margin.items, null, 1));   // kept before the original goes
      for (const n of names) { await S.drop('ai/comments/' + n); odd.delete(n); }
      W.margin.draw(); W.app.chrome();
    });
  }
  const reading = () => Date.now() - X.heard < 25000;
  let shown = null;
  async function look() { clearTimeout(poll); if (!X.on) return; await take(); if (shown !== reading()) { shown = reading(); W.margin.draw(); W.app.chrome(); } clearTimeout(poll); if (X.on) poll = setTimeout(look, 1200); }
  async function watch() {
    look(); if (!window.FileSystemObserver || observer) return;
    try { const o = new FileSystemObserver((rs) => { if (rs.some((r) => (r.relativePathComponents || [])[0] === 'ai' && r.relativePathComponents[1] === 'comments')) { clearTimeout(poll); poll = setTimeout(look, 60); } }); await o.observe(S.root, { recursive: true }); if (X.on) observer = o; else o.disconnect(); } catch (e) { /* looking every second will do */ }
  }

  X.state = () => (!X.on ? 'off' : reading() ? 'reading' : 'on');
  X.panel = () => !X.on ? h('p', { class: 'hint' }, 'The AI is off and sees nothing. ', h('button', { onclick: () => W.app.toggleAI() }, 'Turn it on for this page')) : reading() ? h('p', { class: 'hint live' }, 'An AI is reading this page along with you.')
    : h('div', { class: 'hint' }, h('p', null, h('b', null, 'This page is shared.'), ' Nobody is reading along yet.'), h('ol', null, h('li', null, 'Open Claude (desktop app, Code tab) or Codex.'), h('li', null, 'Open the folder ', h('b', null, 'ai'), ' inside “' + S.name + '”. Only that folder: then it has this page and nothing else.'), h('li', null, 'Say: ', h('b', null, 'Read along'), '.')), h('p', null, 'You sign in there, with your own plan. What it reads goes to Anthropic or OpenAI.'));
})(window.W);
