// Dónde está un entrenador corriente en el mapa. Uso: tsx research/rematch-where.ts <rom> <entrenador>…
import { readFileSync } from 'node:fs';
import { openNarc, romFiles } from '@ss-link/system-nds';
import { parseEvents } from '../../packages/engines/pokemon-gen4/src/items/events';
import { mapHeaders } from '../../packages/engines/pokemon-gen4/src/text/places';
const [path, ...ids] = process.argv.slice(2);
const rom = new Uint8Array(readFileSync(path));
const code = Buffer.from(rom.subarray(12, 16)).toString();
const game = JSON.parse(readFileSync(`../packages/engines/pokemon-gen4/src/games/${code.startsWith('IP') ? 'hgss' : code.startsWith('CPU') ? 'pt' : 'dp'}/game.json`, 'utf8'));
void (async () => {
  const reader = { read: async (o: number, l: number) => rom.slice(o, o + l) };
  const headers = (await mapHeaders(reader, game.maps))!;
  const events = (await openNarc((await romFiles(reader)).open(game.mapItems.events)!))!;
  for (let m = 0; m < game.maps; m++)
    for (const p of parseEvents((await events.file(headers.u16(m, 16)))!)?.people ?? [])
      if (ids.includes(String(p.script - 2999))) console.log(`entrenador ${p.script - 2999}: mapa ${m}, ${p.x},${p.y}; marca ${p.flag}; ${JSON.stringify(p)}`);
})();
