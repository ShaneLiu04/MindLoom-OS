import {createRequire} from 'node:module';

// A key at rest is readable by this Windows account only (DPAPI). Elsewhere it lives in memory until exit.
let api;
function windows() {
  if (process.platform !== 'win32') return null;
  if (api) return api;
  const koffi = createRequire(import.meta.url)('koffi'), crypt = koffi.load('crypt32.dll'), kernel = koffi.load('kernel32.dll');
  const Blob = koffi.struct('AUTOS_BLOB', {size: 'uint32_t', data: 'void *'});
  const shape = '(AUTOS_BLOB *, void *, void *, void *, void *, uint32_t, _Out_ AUTOS_BLOB *)';
  return api = {koffi, Blob, seal: crypt.func(`int __stdcall CryptProtectData${shape}`), open: crypt.func(`int __stdcall CryptUnprotectData${shape}`),
    free: kernel.func('void * __stdcall LocalFree(void *)')};
}
function run(name, bytes) {
  const win = windows(), out = {};
  if (!win || !win[name]({size: bytes.length, data: bytes}, null, null, null, null, 1, out)) return null;
  try { return Buffer.from(win.koffi.decode(out.data, win.koffi.array('uint8_t', out.size))); }
  finally { win.free(out.data); }
}
export const canSeal = process.platform === 'win32';
export const seal = text => run('seal', Buffer.from(text, 'utf8'))?.toString('base64') || null;
export const unseal = text => { try { return run('open', Buffer.from(text, 'base64'))?.toString('utf8') || ''; } catch { return ''; } };
