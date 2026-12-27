// For the tests: folders of this computer, as the browser would hand them to the page. A test cannot press the browser's permission prompt.
const fs = require('fs'), path = require('path');
const ops = {
  list: (p) => fs.readdirSync(p, { withFileTypes: true }).map((d) => [d.name, d.isDirectory() ? 'directory' : 'file']), exists: (p, k) => fs.existsSync(p) && fs.statSync(p).isDirectory() === (k === 'directory'),
  mkdir: (p) => { fs.mkdirSync(p, { recursive: true }); }, touch: (p) => { fs.closeSync(fs.openSync(p, 'a')); }, read: (p) => [fs.readFileSync(p, 'base64'), fs.statSync(p).mtimeMs], write: (p, b) => { fs.writeFileSync(p, Buffer.from(b, 'base64')); }, rm: (p) => { if (fs.statSync(p).isDirectory()) fs.rmdirSync(p); else fs.rmSync(p); },
};
const inPage = () => {
  const missing = () => new DOMException('missing', 'NotFoundError'), name = (p) => p.split('/').pop(), bytes = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
  const file = (p) => ({ kind: 'file', path: p, name: name(p), getFile: async () => { const [b, lastModified] = await disk('read', p); return new File([bytes(b)], name(p), { lastModified }); },
    createWritable: async (o) => { let all = o && o.keepExistingData ? bytes((await disk('read', p))[0]) : new Uint8Array(); return { seek: async (n) => { if (n !== all.length) throw new Error('only the end is supported here'); }, write: async (x) => { const b = typeof x === 'string' ? new TextEncoder().encode(x) : x, sum = new Uint8Array(all.length + b.length); sum.set(all); sum.set(b, all.length); all = sum; },
      close: () => { let s = ''; for (let i = 0; i < all.length; i += 9000) s += String.fromCharCode(...all.subarray(i, i + 9000)); return disk('write', p, btoa(s)); } }; } });
  const folder = (p) => ({ kind: 'directory', path: p, name: name(p), queryPermission: async () => 'granted', requestPermission: async () => 'granted',
    getDirectoryHandle: async (n, o) => { const q = p + '/' + n; if (!(await disk('exists', q, 'directory'))) { if (!o || !o.create) throw missing(); await disk('mkdir', q); } return folder(q); },
    getFileHandle: async (n, o) => { const q = p + '/' + n; if (!(await disk('exists', q, 'file'))) { if (!o || !o.create) throw missing(); await disk('touch', q); } return file(q); },
    isSameEntry: async (x) => x.path === p, remove: () => disk('rm', p),
    removeEntry: async (n) => { if (!(await disk('exists', p + '/' + n, 'file')) && !(await disk('exists', p + '/' + n, 'directory'))) throw missing(); await disk('rm', p + '/' + n); },
    resolve: async (x) => (x.path.startsWith(p + '/') ? x.path.slice(p.length + 1).split('/') : null),
    entries: async function* () { for (const [n, k] of await disk('list', p)) yield [n, (k === 'file' ? file : folder)(p + '/' + n)]; } });
  const plain = (v) => (!v || typeof v !== 'object' ? v : v.path && v.kind ? { stub: v.path, kind: v.kind } : Array.isArray(v) ? v.map(plain) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)])));
  const alive = (v) => (!v || typeof v !== 'object' ? v : v.stub ? (v.kind === 'file' ? file : folder)(v.stub) : Array.isArray(v) ? v.map(alive) : Object.getPrototypeOf(v) === Object.prototype ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, alive(x)])) : v);
  const put = IDBObjectStore.prototype.put, result = Object.getOwnPropertyDescriptor(IDBRequest.prototype, 'result'); IDBObjectStore.prototype.put = function (v, k) { return put.call(this, plain(v), k); }; Object.defineProperty(IDBRequest.prototype, 'result', { get() { return alive(result.get.call(this)); } });
  delete window.FileSystemObserver; window.testFolder = folder; window.testFile = file;
  window.showDirectoryPicker = async () => folder(await disk('picked')); window.showOpenFilePicker = async () => [file(await disk('picked'))];
};
// picked() says what the person would choose.
module.exports = async (page, picked) => { await page.exposeFunction('disk', (op, ...a) => (op === 'picked' ? picked() : ops[op](...a))); await page.addInitScript(inPage); };
