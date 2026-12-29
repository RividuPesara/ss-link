// PROTOTIPO (#544). Lo justo de Node que usan entry.ts, rom-file.ts, storage-fs y state-seal.ts, para no cambiarlos.
import { native } from './globals';
const clean = (p: string) => p.replace(/\\/g, '/');
export const join = (...p: string[]) => clean(p.join('/'));
export const dirname = (p: string) => clean(p).replace(/\/[^/]*$/, '');
export const resolve = (...p: string[]) => {
  const out: string[] = [];
  const full = ["C:/", ...p].reduce((a, b) => (/^([a-z]:)?[\\/]/i.test(b) ? b : `${a}/${b}`));
  for (const s of clean(full).split('/')) if (s === '..') out.pop(); else if (s !== '.') out.push(s);
  return out.join('/');
};
export const relative = (from: string, to: string) => (to === from ? '' : to.startsWith(`${from}/`) ? to.slice(from.length + 1) : ['..', to].join('/'));
export const existsSync = (p: string) => native.size(p) !== undefined;
export const readFileSync = (p: string) => native.readAt(p, 0, native.size(p)!);
export const readFile = async (p: string) => readFileSync(p);
export const writeFile = async (p: string, b: Uint8Array) => native.write(p, b);
export const rename = async (a: string, b: string) => native.rename(a, b);
export const mkdir = async (p: string) => native.mkdir(p);
export const stat = async (p: string) => ({ mtimeMs: native.modified(p) });
export const open = async (path: string) => {
  let at = 0;
  return {
    async read(into: Uint8Array, offset: number, length: number, position: number | null) {
      const got = native.readAt(path, position ?? at, length);
      into.set(got, offset);
      if (position === null) at += got.length;
      return { bytesRead: got.length };
    },
    async close() {},
  };
};
export const createHash = () => {
  native.sha1Start();
  return { update: (b: Uint8Array) => native.sha1Update(b), digest: () => native.sha1End() };
};
export const crc32 = (b: Uint8Array) => native.crc32(b);
// Solo los usa la partida de la 3DS, que no está en este prototipo.
const no = () => { throw new Error('Esto no está en el prototipo del motor en Rust'); };
export { no as closeSync, no as mkdirSync, no as openSync, no as readSync, no as rmSync, no as statSync, no as writeFileSync };
