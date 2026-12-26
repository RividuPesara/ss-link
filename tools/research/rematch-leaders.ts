// Los líderes en los guiones de la ROM (issue #396): en qué guion está cada combate, si acaba la frase de vencido como hace falta y dónde
// está el personaje. Uso: tsx research/rematch-leaders.ts <rom> <salida>
import { openNarc, romFiles } from '@ss-link/system-nds';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
const [path, out] = process.argv.slice(2);
const rom = new Uint8Array(readFileSync(path));
const code = Buffer.from(rom.subarray(12, 16)).toString();
const hg = code.startsWith('IP');
import { parseEvents } from '../../packages/engines/pokemon-gen4/src/items/events';
import { mapHeaders } from '../../packages/engines/pokemon-gen4/src/text/places';
// Líderes por número de entrenador, de pret (los de bosses.ts y difficulty.ts).
const bosses = readFileSync(`../packages/engines/pokemon-gen4/src/games/${hg ? 'hgss' : code.startsWith('CPU') ? 'pt' : 'dp'}/difficulty.ts`, 'utf8');
const block = bosses.slice(bosses.indexOf('REMATCHES'), bosses.indexOf('];', bosses.indexOf('REMATCHES')));
let ids = [...block.matchAll(/\[(\d+),/g)].map((m) => Number(m[1])).slice(0, hg ? 16 : 8);
if (!hg) ids = [246, 315, 316, 317, 318, 319, 320, 250];
writeFileSync(out, `${code} líderes ${ids}\n`);
void (async () => {
  const files = await romFiles({ read: async (o, l) => rom.slice(o, o + l) });
  const sc = (await openNarc(files.open(hg ? 'a/0/1/2' : code.startsWith('CPU') ? 'fielddata/script/scr_seq.narc' : 'fielddata/script/scr_seq_release.narc')!))!;
  const maps = hg ? 540 : code.startsWith('CPU') ? 593 : 559;
  const reader = { read: async (o: number, l: number) => rom.slice(o, o + l) };
  const game = JSON.parse(readFileSync(`../packages/engines/pokemon-gen4/src/games/${hg ? 'hgss' : code.startsWith('CPU') ? 'pt' : 'dp'}/game.json`, 'utf8'));
  const headers = (await mapHeaders(reader, game.maps ?? maps))!;
  const ev = (await openNarc(files.open(game.mapItems.events)!))!;
  const [battle, wait, close] = hg ? [0xd5, 0x32, 0x35] : [0xe5, 0x31, 0x34];
  for (let f = 0; ; f++) {
    const file = await sc.file(f);
    if (!file) break;
    const u16 = (a: number) => (a + 1 < file.length ? file[a] | (file[a + 1] << 8) : -1);
    const starts: number[] = [];
    for (let a = 0; a + 4 <= file.length && u16(a) !== 0xfd13; a += 4) starts.push(a + 4 + (u16(a) | (u16(a + 2) << 16)));
    for (let a = starts.length * 4; a < file.length - 6; a++) {
      if (u16(a) !== battle || !ids.includes(u16(a + 2)) || u16(a + 4) !== 0) continue;
      const begin = Math.max(...starts.filter((s) => s <= a));
      const end = Math.min(file.length, a + 600); // el final puede ir detrás de otros guiones
      const tails: number[] = [];
      for (let p = begin; p < end; p++) if (u16(p) === wait && u16(p + 2) === close) tails.push(p - begin);
      const map = Array.from({ length: game.maps }, (_, m) => m).find((m) => headers.u16(m, game.mapItems.scriptsColumn) === f) ?? -1;
      const who = map < 0 ? [] : (parseEvents((await ev.file(headers.u16(map, 16)))!)?.people ?? []).filter((p) => p.script === starts.indexOf(begin) + 1);
      appendFileSync(out, `entrenador ${u16(a + 2)}: archivo ${f}, guion ${starts.indexOf(begin) + 1}, combate en +${a - begin}, finales «botón, cerrar» en +${tails.join(', +')}; mapa ${map}, ${who.map((p) => `en ${p.x},${p.y} marca ${p.flag}`).join(' / ')}\n`);
    }
  }
})();
