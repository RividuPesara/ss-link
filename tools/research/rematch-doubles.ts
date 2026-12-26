// Dónde hay parejas de entrenadores en el mapa (guiones 5000 y siguientes: el segundo de la pareja). Uso: tsx research/rematch-doubles.ts <rom>
import { readFileSync } from 'node:fs';
import { openNarc, romFiles } from '@ss-link/system-nds';
import { parseEvents } from '../../packages/engines/pokemon-gen4/src/items/events';
import { mapHeaders } from '../../packages/engines/pokemon-gen4/src/text/places';
const rom = new Uint8Array(readFileSync(process.argv[2]));
const code = Buffer.from(rom.subarray(12, 16)).toString();
const game = JSON.parse(readFileSync(`../packages/engines/pokemon-gen4/src/games/${code.startsWith('IP') ? 'hgss' : code.startsWith('CPU') ? 'pt' : 'dp'}/game.json`, 'utf8'));
void (async () => {
  const reader = { read: async (o: number, l: number) => rom.slice(o, o + l) };
  const files = await romFiles(reader);
  const headers = (await mapHeaders(reader, game.maps))!;
  const events = (await openNarc(files.open(game.mapItems.events)!))!;
  for (let m = 0; m < game.maps; m++) {
    const people = parseEvents((await events.file(headers.u16(m, 16)))!)?.people ?? [];
    for (const p of people.filter((q) => q.script >= 5000 && q.script < 7000)) {
      const twin = people.find((q) => q.script === p.script - 2000);
      console.log(`mapa ${m}: entrenador ${p.script - 4999}, ${twin ? `${twin.x},${twin.y} y ` : ''}${p.x},${p.y}; marca ${p.flag}`);
    }
  }
})();
