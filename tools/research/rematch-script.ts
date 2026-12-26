// Las palabras de un guion de la 4.ª generación. Uso: tsx research/rematch-script.ts <rom> <narc> <archivo> <guion> <bytes>
import { readFileSync } from 'node:fs';
import { openNarc, romFiles } from '@ss-link/system-nds';
const [path, narc, f, n, len] = process.argv.slice(2);
const rom = new Uint8Array(readFileSync(path));
void (async () => {
  const files = await romFiles({ read: async (o, l) => rom.slice(o, o + l) });
  const file = (await (await openNarc(files.open(narc)!))!.file(Number(f)))!;
  const at = (Number(n) - 1) * 4;
  const from = at + 4 + Buffer.from(file).readInt32LE(at);
  for (let a = 0; a < Number(len); a += 32) console.log(`+${a}`.padEnd(6), Buffer.from(file.slice(from + a, from + a + 32)).toString('hex').replace(/(..)/g, '$1 '));
})();
