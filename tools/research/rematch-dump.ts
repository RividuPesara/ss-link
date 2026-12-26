// Vuelca el guion común de los entrenadores de una ROM de la 4.ª generación (issue #396). Uso: tsx research/rematch-dump.ts <rom> <narc>
import { openNarc, romFiles } from '@ss-link/system-nds';
import { readFileSync } from 'node:fs';
const rom = new Uint8Array(readFileSync(process.argv[2]));
void (async () => {
  const files = await romFiles({ read: async (o, l) => rom.slice(o, o + l) });
  const narc = (await openNarc(files.open(process.argv[3])!))!;
  for (let f = 0; ; f++) {
    const file = await narc.file(f);
    if (!file) break;
    const u16 = (a: number) => file[a] | (file[a + 1] << 8);
    let n = 0;
    while (n * 4 + 2 <= file.length && u16(n * 4) !== 0xfd13) n++;
    if (n < 700 || n * 4 + 2 > file.length) continue;
    const start = 4 + (u16(0) | (u16(2) << 16));
    console.log(`archivo ${f}, ${n} guiones, ${file.length} bytes; el primero en ${start}`);
    for (let a = start; a < start + 480; a += 32) console.log(String(a).padStart(6), Array.from({ length: 16 }, (_, i) => u16(a + i * 2).toString(16).padStart(4, '0')).join(' '), '|', Buffer.from(file.slice(a, a + 32)).toString('hex'));
  }
})();
