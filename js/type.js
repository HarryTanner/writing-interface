/* Writing Interface — the Type menu: the typeface and size of the whole book or, when words are selected, of those words. */
(function (W) {
  const Y = (W.face = { font: 'Courier Prime', size: 12 }), { h, md } = W;
  const FACES = ['Courier Prime', 'Courier New', 'Georgia', 'Times New Roman', 'Garamond', 'EB Garamond', 'Baskerville', 'Palatino', 'Palatino Linotype', 'Book Antiqua', 'Cambria', 'Century Schoolbook', 'Hoefler Text', 'Arial', 'Helvetica Neue', 'Calibri', 'Verdana'], SIZES = [9, 10, 11, 12, 14, 16, 18, 24];
  /* Whether this computer has a typeface: it then measures differently from what stands in for it. */
  let pen = null; const has = (f) => { if (f === 'Courier Prime') return true; pen = pen || document.createElement('canvas').getContext('2d'); const wide = (s) => { pen.font = '40px ' + s; return pen.measureText('mmmiiillWQ&@gfy0129').width; }; return ['monospace', 'serif', 'sans-serif'].some((b) => wide('"' + f + '", ' + b) !== wide(b)); };
  let faces = null; const list = () => (faces = faces || FACES.filter(has));
  Y.use = (o) => { Y.font = md.okFont(o.font) || 'Courier Prime'; Y.size = md.okSize(o.size) || 12; const s = W.$('#paper').style; s.setProperty('--font', W.fontStack(Y.font)); s.setProperty('--size', Y.size); };
  const set = (o) => { if (W.editor.chosen()) W.editor.setType(o); else { Y.use({ font: Y.font, size: Y.size, ...o }); W.app.typed(); } };

  Y.menu = (x, y) => {
    const words = W.editor.chosen(), now = words ? { font: Y.font, size: Y.size, ...words } : Y, again = () => Y.menu(x, y), calm = (e) => e.preventDefault();
    const item = (label, on, o, style) => h('button', { role: 'menuitemradio', 'aria-checked': String(on), style, onmousedown: calm, onclick: () => { set(o); again(); } }, label), shown = [...new Set([...list(), now.font].filter(Boolean))], sizes = [...new Set([...SIZES, now.size].filter(Boolean))].sort((a, b) => a - b);
    W.menu(x, y, words ? 'The words you selected' : 'The whole book. Select some words to change only those.', [
      h('div', { class: 'faces' }, shown.map((f) => item(f, now.font === f, { font: words && f === Y.font ? null : f }, 'font-family:' + W.fontStack(f)))),
      ['Another typeface…', async () => { const f = await W.ask('Which typeface?', { placeholder: 'The name as Word shows it', text: 'It must be installed on this computer. Another computer needs it too, or shows Courier instead.' }); if (!f) return; if (!md.okFont(f)) return W.toast('That is not the name of a typeface.'); if (!has(f)) return W.toast('This computer has no typeface called “' + W.clip(f, 40) + '”.'); set({ font: md.okFont(f) }); }],
      h('div', { class: 'sizes' }, sizes.map((n) => item(String(n), now.size === n, { size: words && n === Y.size ? null : n }))),
      ['Another size…', async () => { const s = await W.ask('Which size, in points?', { placeholder: '13' }); if (!s) return; const n = md.okSize(s.replace(',', '.')); if (!n) return W.toast('A size is a number from 6 to 96.'); set({ size: n }); }],
      words && (words.font || words.size || words.mixed) ? ['As the rest of the book', () => set({ font: null, size: null })] : null]);
    document.querySelectorAll('#menu button').forEach((b) => b.addEventListener('mousedown', calm));
  };
})(window.W);
