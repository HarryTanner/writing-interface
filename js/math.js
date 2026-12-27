/* Writing Interface — equations. Reads the TeX that mathematicians type and gives it twice: as MathML, which the browser sets,
   and as Word's own equations. What it does not know it says, and shows as it was typed. */
(function (W) {
  const Q = (W.math = {}), x = (s) => String(s).replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';'), map = (s) => new Map(s.trim().split(/\s+/).map((p) => { const i = p.indexOf(':'); return [p.slice(0, i), p.slice(i + 1)]; }));
  const LETTER = map('alpha:α beta:β gamma:γ delta:δ epsilon:ϵ varepsilon:ε zeta:ζ eta:η theta:θ vartheta:ϑ iota:ι kappa:κ lambda:λ mu:μ nu:ν xi:ξ omicron:ο pi:π varpi:ϖ rho:ρ varrho:ϱ sigma:σ varsigma:ς tau:τ upsilon:υ phi:ϕ varphi:φ chi:χ psi:ψ omega:ω ell:ℓ hbar:ℏ imath:ı jmath:ȷ');
  const UPRIGHT = map('Gamma:Γ Delta:Δ Theta:Θ Lambda:Λ Xi:Ξ Pi:Π Sigma:Σ Upsilon:Υ Phi:Φ Psi:Ψ Omega:Ω infty:∞ partial:∂ nabla:∇ emptyset:∅ varnothing:∅ aleph:ℵ Re:ℜ Im:ℑ wp:℘ angle:∠ triangle:△ square:□ top:⊤ bot:⊥ degree:° ldots:… dots:… cdots:⋯ dotsc:… dotsb:⋯ vdots:⋮ ddots:⋱ prime:′ forall:∀ exists:∃ nexists:∄ hslash:ℏ pounds:£ S:§ $:$ %:% #:# &:& _:_');
  const OP = map(`pm:± mp:∓ times:× div:÷ cdot:⋅ ast:∗ star:⋆ circ:∘ bullet:∙ oplus:⊕ ominus:⊖ otimes:⊗ odot:⊙ cap:∩ cup:∪ sqcap:⊓ sqcup:⊔ vee:∨ lor:∨ wedge:∧ land:∧ setminus:∖ dagger:† neg:¬ lnot:¬
    leq:≤ le:≤ geq:≥ ge:≥ neq:≠ ne:≠ equiv:≡ approx:≈ sim:∼ simeq:≃ cong:≅ propto:∝ ll:≪ gg:≫ prec:≺ succ:≻ preceq:⪯ succeq:⪰ in:∈ notin:∉ ni:∋ subset:⊂ supset:⊃ subseteq:⊆ supseteq:⊇ subsetneq:⊊ mid:∣ nmid:∤ parallel:∥ perp:⊥ vdash:⊢ dashv:⊣ models:⊨ vDash:⊨ asymp:≍ doteq:≐ coloneqq:≔ lt:< gt:> therefore:∴ because:∵
    to:→ rightarrow:→ leftarrow:← gets:← leftrightarrow:↔ Rightarrow:⇒ implies:⟹ Leftarrow:⇐ impliedby:⟸ Leftrightarrow:⇔ iff:⟺ mapsto:↦ longrightarrow:⟶ longleftarrow:⟵ longmapsto:⟼ uparrow:↑ downarrow:↓ updownarrow:↕ hookrightarrow:↪ hookleftarrow:↩ rightharpoonup:⇀ rightleftharpoons:⇌ nearrow:↗ searrow:↘ colon::`);
  const DELIM = map('langle:⟨ rangle:⟩ lfloor:⌊ rfloor:⌋ lceil:⌈ rceil:⌉ lvert:| rvert:| vert:| lVert:‖ rVert:‖ Vert:‖ |:‖ {:{ }:} lbrace:{ rbrace:} lbrack:[ rbrack:] backslash:\\ uparrow:↑ downarrow:↓'), OPEN = '([{⟨⌊⌈', CLOSE = ')]}⟩⌋⌉';
  const BIG = map('sum:∑ prod:∏ coprod:∐ bigcup:⋃ bigcap:⋂ bigvee:⋁ bigwedge:⋀ bigoplus:⨁ bigotimes:⨂ bigsqcup:⨆ int:∫ iint:∬ iiint:∭ oint:∮'), FN = new Set('sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh coth log ln lg exp det dim ker deg gcd hom arg Pr lim limsup liminf max min sup inf argmax argmin mod'.split(' ')), LIMITS = new Set('det gcd Pr lim limsup liminf max min sup inf argmax argmin'.split(' '));
  const ACCENT = map('hat:^\u0302 widehat:^\u0302 tilde:~\u0303 widetilde:~\u0303 bar:¯\u0305 vec:→\u20d7 dot:˙\u0307 ddot:¨\u0308 check:ˇ\u030c breve:˘\u0306'), LINE = map('overline:top underline:bot overbrace:⏞ underbrace:⏟ overrightarrow:→ overleftarrow:←'), GAP = { ',': .17, ':': .22, '>': .22, ';': .28, '!': -.17, ' ': .25, quad: 1, qquad: 2, enspace: .5, thinspace: .17 };
  /* Letters of another cut stand in Unicode; a few of them stand elsewhere than the rest. */
  const CUT = { mathbf: [0x1d400, 0x1d7ce], boldsymbol: [0x1d468, 0x1d7ce], bm: [0x1d468, 0x1d7ce], mathbb: [0x1d538, 0x1d7d8], mathcal: [0x1d49c], mathscr: [0x1d49c], mathfrak: [0x1d504], mathsf: [0x1d5a0, 0x1d7e2], mathtt: [0x1d670, 0x1d7f6] }, ODD = { mathbb: 'CℂHℍNℕPℙQℚRℝZℤ', mathcal: 'BℬEℰFℱHℋIℐLℒMℳRℛeℯgℊoℴ', mathfrak: 'CℭHℌIℑRℜZℨ' }; ODD.mathscr = ODD.mathcal;
  const recut = (s, name) => [...s].map((c) => { const [a, d] = CUT[name], k = (ODD[name] || '').indexOf(c), n = c.charCodeAt(0); return k >= 0 && k % 2 === 0 ? ODD[name][k + 1] : n > 64 && n < 91 ? String.fromCodePoint(a + n - 65) : n > 96 && n < 123 ? String.fromCodePoint(a + n - 71) : d && n > 47 && n < 58 ? String.fromCodePoint(d + n - 48) : c; }).join('');
  const TABLE = { matrix: '..', smallmatrix: '..', pmatrix: '()', bmatrix: '[]', Bmatrix: '{}', vmatrix: '||', Vmatrix: '‖‖', cases: '{.', aligned: '..', align: '..', 'align*': '..', split: '..', gathered: '..', gather: '..', array: '..' };

  /* ---- reading. A row is a list of { k: kind, ... } ---- */
  Q.read = (tex) => {
    const T = String(tex).match(/\\[a-zA-Z]+|\\[\s\S]|\s+|[^\\\s]|\\$/gu) || [], bad = []; let i = 0, deep = 0;
    const skip = () => { while (i < T.length && /^\s/.test(T[i])) i++; }, peek = () => { skip(); return T[i]; }, next = () => { skip(); return T[i++]; }, fail = (t) => { bad.push(t); return { k: 'bad', t }; };
    const words = () => { if (peek() !== '{') return next() || ''; let d = 0, s = ''; do { const t = T[i++]; if (t === '{' && d++) s += t; else if (t === '}') { if (--d) s += t; } else if (t !== '{') s += /^\\[^a-zA-Z]$/.test(t) ? t[1] : t; } while (d && i < T.length); return s; };
    const arg = () => { const t = peek(); if (t === undefined || t === '}' || t === '&') return []; if (t === '{') { i++; const r = row((u) => u === '}'); i++; return r; } const a = atom(); return a ? [a] : []; };
    const delim = () => { const t = next() || '.'; if (t === '.') return ''; if (/^[()\[\]|\/<>]$/.test(t)) return t === '<' ? '⟨' : t === '>' ? '⟩' : t; const d = DELIM.get(t.slice(1)); if (d) return d; bad.push(t); return ''; };
    function atom() {
      const t = next(); if (t === undefined) return null;
      if (++deep > 200) { deep = 0; i = T.length; return fail('too deep'); }
      try {
        if (t === '{') { const c = row((u) => u === '}'); i++; return { k: 'row', c }; }
        if (/^[0-9]$/.test(t)) { let s = t; while (/^[0-9]$/.test(T[i] || '') || (/^[.,]$/.test(T[i] || '') && /^[0-9]$/.test(T[i + 1] || ''))) s += T[i++]; return { k: 'n', t: s }; }
        if (/^\p{L}$/u.test(t)) return { k: 'i', t }; if (t === "'") { let s = '′'; while (peek() === "'") { i++; s += '′'; } return { k: 'prime', t: s }; }
        if (t === '~') return { k: 'gap', w: .25 }; if (t === '|') return { k: 'o', t: '|', bar: true }; if (t[0] !== '\\') return t === '}' || t === '&' ? fail(t) : { k: 'o', t: t === '-' ? '−' : t === '*' ? '∗' : t };
        const n = t.slice(1);
        if (n in GAP) return { k: 'gap', w: GAP[n] }; if (LETTER.has(n)) return { k: 'i', t: LETTER.get(n) }; if (UPRIGHT.has(n)) return { k: 'u', t: UPRIGHT.get(n) }; if (OP.has(n)) return { k: 'o', t: OP.get(n) }; if (DELIM.has(n)) return { k: 'o', t: DELIM.get(n), bar: /vert|\|/i.test(n) };
        if (BIG.has(n)) return { k: 'big', t: BIG.get(n), lim: !/int/.test(n) }; if (FN.has(n)) return { k: 'fn', t: { limsup: 'lim sup', liminf: 'lim inf', argmax: 'arg max', argmin: 'arg min' }[n] || n, lim: LIMITS.has(n) };
        if (/^[dtc]?frac$/.test(n)) return { k: 'frac', a: arg(), b: arg(), line: true }; if (/^[dt]?binom$/.test(n)) return { k: 'fence', l: '(', r: ')', c: [{ k: 'frac', a: arg(), b: arg() }] };
        if (n === 'sqrt') { let of = null; if (peek() === '[') { i++; of = row((u) => u === ']'); i++; } return { k: 'root', of, c: arg() }; }
        if (ACCENT.has(n)) return { k: 'acc', t: ACCENT.get(n)[0], w: ACCENT.get(n)[1], wide: /^wide/.test(n), c: arg() }; if (LINE.has(n)) { const m = LINE.get(n), under = m === 'bot' || m === '⏟'; return { k: 'line', t: m === 'top' || m === 'bot' ? null : m, under, lim: /brace/.test(n), c: arg() }; }
        if (/^(text|textrm|textnormal|mbox)$/.test(n)) return { k: 't', t: words() }; if (n === 'textbf' || n === 'textit') return { k: 't', t: words(), [n.slice(4)]: true };
        if (n === 'operatorname') { const s = peek() === '*' && i++; return { k: 'fn', t: words(), lim: !!s }; } if (n === 'mathrm' || n === 'mathit' || n === 'rm') return n === 'rm' ? { k: 'gap', w: 0 } : { k: n === 'mathit' ? 'i' : 'u', t: words().replace(/\s+/g, '') };
        if (n in CUT) { const c = arg(); return { k: 'row', c: c.map((a) => (/^[inu]$/.test(a.k) ? { k: 'u', t: recut(a.t, n) } : a)) }; }
        if (n === 'overset' || n === 'stackrel' || n === 'underset') { const s = arg(), b = arg(); return { k: 'stack', c: b, [n === 'underset' ? 'sub' : 'sup']: s, lim: true }; }
        if (n === 'left') { const l = delim(), parts = [[]], mids = []; for (;;) { parts[parts.length - 1] = row((u) => u === '\\right' || u === '\\middle'); if (T[i] === '\\middle') { i++; mids.push(delim()); parts.push([]); } else break; } if (T[i] === undefined) return fail('\\left without \\right'); i++; return { k: 'fence', l, r: delim(), c: parts.flatMap((p, k) => (k ? [{ k: 'o', t: mids[k - 1], tall: true }, ...p] : p)) }; }
        if (/^(big|Big|bigg|Bigg)[lrm]?$/.test(n)) return { k: 'o', t: delim(), bar: true }; if (n === 'not') { const a = atom(); return a && a.t ? { ...a, t: (a.t + '\u0338').normalize('NFC') } : fail(t); }
        if (n === 'pmod') return { k: 'row', c: [{ k: 'gap', w: 1 }, { k: 'o', t: '(' }, { k: 'fn', t: 'mod' }, ...arg(), { k: 'o', t: ')' }] }; if (n === 'bmod') return { k: 'fn', t: 'mod' };
        if (n === 'begin') {
          const name = words(), edge = TABLE[name]; if (!edge) return fail('\\begin{' + name + '}'); const cols = name === 'array' ? words().replace(/[^lcr]/g, '') : name === 'cases' ? 'll' : /align|split/.test(name) ? 'rl'.repeat(9) : '', rows = [[]];
          for (;;) { rows[rows.length - 1].push(row((u) => u === '&' || u === '\\\\' || u === '\\end')); const u = T[i++]; if (u === '\\\\') rows.push([]); else if (u !== '&') { if (u) words(); else bad.push('\\begin without \\end'); break; } }
          if (rows.length > 1 && rows[rows.length - 1].length === 1 && !rows[rows.length - 1][0].length) rows.pop(); const table = { k: 'table', rows, cols, tight: /align|split/.test(name) }, [l, r] = [...edge].map((c) => (c === '.' ? '' : c)); return l || r ? { k: 'fence', l, r, c: [table] } : table;
        }
        if (/^(displaystyle|textstyle|scriptstyle|limits|nolimits|nonumber|notag|hline)$/.test(n)) return { k: 'gap', w: 0 };
        return fail(t);
      } finally { deep--; }
    }
    function row(end) {
      const out = [];
      for (;;) {
        const t = peek(); if (t === undefined || (end && end(t))) return out;
        if (t === '^' || t === '_') { i++; const v = arg(); let b = out.pop() || { k: 'row', c: [] }; if (b.k !== 'script') b = { k: 'script', b, lim: !!b.lim }; const w = t === '^' ? 'sup' : 'sub'; b[w] = [...(b[w] || []), ...v]; out.push(b); continue; }
        const a = atom(); if (!a) return out; if (a.k === 'gap' && !a.w) { if (/limits/.test(T[i - 1]) && out.length) { const l = out[out.length - 1]; l.lim = T[i - 1] === '\\limits'; } continue; }
        if (a.k === 'prime') { let b = out.pop() || { k: 'row', c: [] }; if (b.k !== 'script') b = { k: 'script', b, lim: false }; b.sup = [{ k: 'u', t: a.t }, ...(b.sup || [])]; out.push(b); } else out.push(a);
      }
    }
    const tree = row(); return { tree, bad: [...new Set(bad)] };
  };

  /* ---- for the page ---- */
  const isFn = (a) => a && (a.k === 'fn' || (a.k === 'script' && a.b.k === 'fn'));
  const ml = (list) => { const s = list.map((a, i) => one(a) + (isFn(a) && list[i + 1] && !/^(o|fence|gap)$/.test(list[i + 1].k) ? '<mspace width=".17em"></mspace>' : '') + (isFn(list[i + 1]) && i >= 0 && /^[inu]$|script|frac|root/.test(a.k) && !isFn(a) ? '<mspace width=".17em"></mspace>' : '')); return s.length === 1 ? s[0] : '<mrow>' + s.join('') + '</mrow>'; };
  const mo = (t, more = '') => '<mo' + more + '>' + x(t) + '</mo>';
  function one(a) {
    switch (a.k) {
      case 'row': return ml(a.c); case 'n': return '<mn>' + x(a.t) + '</mn>'; case 'i': return '<mi>' + x(a.t) + '</mi>'; case 'u': return '<mi mathvariant="normal">' + x(a.t) + '</mi>'; case 'bad': return '<mtext class="bad">' + x(a.t) + '</mtext>';
      case 'o': return mo(a.t, a.tall ? ' stretchy="true"' : a.bar ? ' stretchy="false" lspace="0" rspace="0"' : OPEN.includes(a.t) || CLOSE.includes(a.t) ? ' stretchy="false"' : ''); case 'big': return mo(a.t); case 'fn': return a.lim ? mo(a.t, ' movablelimits="true" lspace="0" rspace="0"') : '<mi mathvariant="normal">' + x(a.t) + '</mi>';
      case 't': return '<mtext' + (a.bf || a.it ? ' style="' + (a.bf ? 'font-weight:bold' : 'font-style:italic') + '"' : '') + '>' + x(a.t.replace(/^ | $/g, '\u00a0')) + '</mtext>'; case 'gap': return '<mspace width="' + a.w + 'em"></mspace>';
      case 'frac': return '<mfrac' + (a.line ? '' : ' linethickness="0"') + '>' + ml(a.a) + ml(a.b) + '</mfrac>'; case 'root': return a.of ? '<mroot>' + ml(a.c) + ml(a.of) + '</mroot>' : '<msqrt>' + ml(a.c) + '</msqrt>';
      case 'acc': if (a.t === '¯') return ml([{ k: 'line', c: a.c }]); return '<mover accent="true">' + ml(a.c) + mo(a.t, ' stretchy="' + a.wide + '"') + '</mover>'; case 'line': { if (!a.t) return '<mrow style="border-' + (a.under ? 'bottom' : 'top') + ':.06em solid;padding-' + (a.under ? 'bottom' : 'top') + ':.12em">' + ml(a.c) + '</mrow>'; const u = a.under ? 'munder' : 'mover'; return '<' + u + '>' + ml(a.c) + mo(a.t, ' stretchy="true"') + '</' + u + '>'; }
      case 'fence': return '<mrow>' + (a.l ? mo(a.l, ' stretchy="true" fence="true" form="prefix"') : '') + ml(a.c) + (a.r ? mo(a.r, ' stretchy="true" fence="true" form="postfix"') : '') + '</mrow>';
      case 'stack': case 'script': { const base = a.k === 'stack' ? ml(a.c) : one(a.b), n = [a.sub && 'under', a.sup && 'over'].filter(Boolean), s = [a.sub && 'sub', a.sup && 'sup'].filter(Boolean), tag = 'm' + (a.lim ? n : s).join(''); return '<' + tag + '>' + base + (a.sub ? ml(a.sub) : '') + (a.sup ? ml(a.sup) : '') + '</' + tag + '>'; }
      case 'table': return '<mtable' + (a.tight ? ' displaystyle="true"' : '') + '>' + a.rows.map((r) => '<mtr>' + r.map((c, i) => '<mtd style="text-align:' + ({ l: 'left', r: 'right' }[a.cols[i]] || 'center') + (a.tight ? ';padding-left:' + (i && i % 2 === 0 ? '1.5em' : '0') + ';padding-right:0' : '') + '">' + ml(a.tight && i % 2 ? [{ k: 'row', c: [] }, ...c] : c) + '</mtd>').join('') + '</mtr>').join('') + '</mtable>';
      default: return '';
    }
  }
  Q.html = (tex, block) => '<math' + (block ? ' display="block"' : '') + ' alttext="' + x(tex) + '">' + ml(Q.read(tex).tree) + '</math>';

  /* ---- for Word ---- */
  const run = (t, sty) => '<m:r>' + (sty ? '<m:rPr>' + (sty === 'text' ? '<m:nor/>' : '<m:sty m:val="' + sty + '"/>') + '</m:rPr>' : '') + '<w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"/></w:rPr><m:t xml:space="preserve">' + x(t) + '</m:t></m:r>', E = (tag, s) => '<m:' + tag + '>' + s + '</m:' + tag + '>', V = (tag, v) => '<m:' + tag + ' m:val="' + x(v) + '"/>', space = (w) => (w >= 1 ? '\u2003'.repeat(Math.round(w)) : w >= .4 ? '\u2002' : w >= .2 ? '\u2005' : w > 0 ? '\u2009' : '');
  const om = (list) => { let s = ''; for (let i = 0; i < list.length; i++) {
    const a = list[i], b = a.k === 'script' ? a.b : a;
    if (b.k === 'big') { let e = ''; while (i + 1 < list.length && !(list[i + 1].k === 'o' && !list[i + 1].bar && !OPEN.includes(list[i + 1].t)) && list[i + 1].k !== 'big' && !(list[i + 1].k === 'script' && list[i + 1].b.k === 'big')) e += om([list[++i]]); if (e || a.sub || a.sup) { s += E('nary', E('naryPr', V('chr', b.t) + V('limLoc', a.lim ? 'undOvr' : 'subSup') + V('subHide', a.sub ? 0 : 1) + V('supHide', a.sup ? 0 : 1)) + E('sub', om(a.sub || [])) + E('sup', om(a.sup || [])) + E('e', e || run('\u200b'))); continue; } }
    s += word(a) + (isFn(a) && list[i + 1] && !/^(o|fence|gap)$/.test(list[i + 1].k) ? run('\u2009') : '');
  } return s; };
  function word(a) {
    switch (a.k) {
      case 'row': return om(a.c); case 'n': case 'u': case 'o': case 'big': return run(a.t, 'p'); case 'i': return run(a.t); case 'fn': return run(a.t, 'p'); case 't': case 'bad': return run(a.t, 'text'); case 'gap': { const g = space(a.w); return g ? run(g) : ''; }
      case 'frac': return E('f', (a.line ? '' : E('fPr', V('type', 'noBar'))) + E('num', om(a.a)) + E('den', om(a.b))); case 'root': return E('rad', E('radPr', V('degHide', a.of ? 0 : 1)) + E('deg', om(a.of || [])) + E('e', om(a.c)));
      case 'acc': return E('acc', E('accPr', V('chr', a.w)) + E('e', om(a.c))); case 'line': return a.t ? E('groupChr', E('groupChrPr', V('chr', a.t) + V('pos', a.under ? 'bot' : 'top') + V('vertJc', a.under ? 'top' : 'bot')) + E('e', om(a.c))) : E('bar', E('barPr', V('pos', a.under ? 'bot' : 'top')) + E('e', om(a.c)));
      case 'fence': return E('d', E('dPr', V('begChr', a.l) + V('endChr', a.r)) + E('e', om(a.c)));
      case 'stack': case 'script': { const base = a.k === 'stack' ? om(a.c) : word(a.b); if (a.lim) { let s = base; if (a.sub) s = E('limLow', E('e', s) + E('lim', om(a.sub))); if (a.sup) s = E('limUpp', E('e', s) + E('lim', om(a.sup))); return s; } return a.sub && a.sup ? E('sSubSup', E('e', base) + E('sub', om(a.sub)) + E('sup', om(a.sup))) : a.sub ? E('sSub', E('e', base) + E('sub', om(a.sub))) : E('sSup', E('e', base) + E('sup', om(a.sup))); }
      case 'table': { const n = Math.max(...a.rows.map((r) => r.length)); return E('m', E('mPr', V('plcHide', 1) + (a.tight ? V('cGpRule', 3) + V('cGp', 0) : '') + E('mcs', Array.from({ length: n }, (_, i) => E('mc', E('mcPr', V('count', 1) + V('mcJc', { l: 'left', r: 'right' }[a.cols[i]] || 'center')))).join(''))) + a.rows.map((r) => E('mr', Array.from({ length: n }, (_, i) => E('e', om(r[i] || []))).join(''))).join('')); }
      default: return '';
    }
  }
  Q.word = (tex, block) => { const s = E('oMath', om(Q.read(tex).tree)); return block ? E('oMathPara', s) : s; };

  /* A string with equations in it, as nodes to show. */
  Q.fill = (el, s) => { let at = 0; el.replaceChildren(); for (const m of s.matchAll(W.md.MATH)) { el.append(s.slice(at, m.index)); el.append(W.h('span', { class: 'math', innerHTML: Q.html(m[1] || m[2], false) })); at = m.index + m[0].length; } el.append(s.slice(at)); };

  /* The window in which one is written. Resolves to { tex, block }, null, or 'remove'. */
  const KEYS = [['x²', '^{|}'], ['xₙ', '_{|}'], ['a/b', '\\frac{|}{}'], ['√', '\\sqrt{|}'], ['∑', '\\sum_{|}^{}'], ['∫', '\\int_{|}^{}'], ['lim', '\\lim_{| \\to }'], ['( )', '\\left( | \\right)'], ['[ ⋱ ]', '\\begin{bmatrix} | &  \\\\  &  \\end{bmatrix}'], ['{', '\\begin{cases} | &  \\\\  &  \\end{cases}'], ['= =', '\\begin{aligned} | &=  \\\\ &=  \\end{aligned}'], ...'α alpha β beta γ gamma δ delta ε varepsilon θ theta λ lambda μ mu π pi σ sigma φ varphi ω omega Δ Delta Σ Sigma Ω Omega ± pm × times · cdot ≤ leq ≥ geq ≠ neq ≈ approx ∈ in ⊂ subset ∪ cup ∩ cap → to ⇒ Rightarrow ∞ infty ∂ partial ∇ nabla ∀ forall ∃ exists'.split(' ').reduce((o, w, i, all) => (i % 2 ? o : [...o, [w, '\\' + all[i + 1] + ' |']]), [])];
  Q.ask = (o = {}) => new Promise((done) => {
    const { h } = W; let out = null; const own = h('input', { type: 'checkbox', checked: !!o.block }), t = h('textarea', { rows: 3, spellcheck: false, 'aria-label': 'The equation, as TeX', placeholder: 'E = mc^2' }), seen = h('div', { class: 'preview', 'aria-live': 'polite' }), say = h('p', { class: 'hint' }); t.value = o.tex || '';
    const draw = () => { const tex = Q.clean(t.value), { bad } = Q.read(tex); seen.innerHTML = tex ? Q.html(tex, own.checked) : ''; say.textContent = bad.length ? 'Not understood: ' + bad.join(', ') : 'Written as TeX: x^2, x_n, \\frac{a}{b}, \\sqrt{x}, \\text{words}.'; say.classList.toggle('bad', !!bad.length); };
    const put = (s) => { const a = t.selectionStart, b = t.selectionEnd, had = t.value.slice(a, b), i = s.indexOf('|'), text = s.replace('|', had); t.setRangeText(text, a, b, 'end'); const c = a + i + had.length; t.focus(); t.setSelectionRange(c, c); draw(); };
    const ok = () => { const tex = Q.clean(t.value); out = tex ? { tex, block: own.checked } : o.tex ? 'remove' : null; d.close(); };
    const d = h('dialog', { class: 'ask equation' }, h('h2', null, 'Equation'), t, h('div', { class: 'keys' }, KEYS.map(([l, s]) => h('button', { type: 'button', title: s.replace('|', '').trim(), onclick: () => put(s) }, l))), seen, say, h('label', null, own, ' On a line of its own'), h('div', { class: 'row' }, h('button', { class: 'main', onclick: ok }, o.tex ? 'Change' : 'Insert'), o.tex && h('button', { onclick: () => { out = 'remove'; d.close(); } }, 'Remove'), h('button', { onclick: () => d.close() }, 'Cancel')));
    t.addEventListener('input', draw); own.addEventListener('change', draw); t.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ok(); } }); d.addEventListener('close', () => { d.remove(); done(out); }); document.body.append(d); d.showModal(); t.focus(); t.setSelectionRange(t.value.length, t.value.length); draw();
  });
  /* As it can stand between dollar signs. */
  Q.clean = (s) => String(s || '').replace(/\s+/g, ' ').trim().replace(/^\$+|(?<!\\)\$+$/g, '').replace(/(\\[\s\S])|\$/g, (m, e) => e || '\\$').replace(/(?:^|[^\\])(?:\\\\)*\\$/, (m) => m.slice(0, -1)).trim();
})(window.W);
