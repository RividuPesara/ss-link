// Investigación (#505): lleva la partida andando hasta un combate salvaje y deja una copia guardada en la hierba.
// Uso (desde tools/): tsx research/3ds-walk.ts <rom> <copia de main> <salida> <pasos>. Cada paso: TECLAS:fotogramas, A:veces, DOOR:mapa o SAVE:0.
// De Pueblo Acuarela, al sur de la fuente (460, 555), al sur de la Ruta 3, y guarda ahí:
//   UP+B:100,RIGHT+B:25,UP+B:150,RIGHT+B:45,DOWN+B:45,DOOR:260,SAVE:0
import { isUnavailable } from '@ss-link/core';
import { BATTLE } from '@ss-link/family-pokemon';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { inputState } from '../headless/input';
import { scenesXY } from '../engines';
import { closeGame, play } from '../n3ds/play';
const [rom, sav, out, moves] = process.argv.slice(2);
async function main() {
  mkdirSync(out, { recursive: true });
  const { cap, emu, position, press, run, shot, touch } = await play(rom, readFileSync(sav), out);
  const battle = cap.get(BATTLE);
  const fighting = () => !isUnavailable(battle) && !isUnavailable(battle.read());
  for (const [i, m] of moves.split(',').entries()) {
    const [keys, n] = m.split(':');
    if (keys === 'SAVE') {
      const before = emu.saveRam()!;
      await press('X', 120);
      await touch([60, 180], 200);
      for (let k = 0; k < 6; k++) await press('A', 100);
      const after = emu.saveRam()!;
      console.log('guardada', Buffer.compare(before, after) !== 0);
      writeFileSync(`${out}/guardada.main`, after);
      continue;
    }
    if (keys === 'DOOR') {
      const from2 = position()?.mapId;
      console.log('puertas', scenesXY(emu).doorsTo(Number(n)));
      const hold = async (k: string, f: number) => { emu.setInput(inputState([k])); for (let q = 0; q < f && position()?.mapId === from2; q++) await run(1); emu.setInput(inputState([])); };
      for (let q = 0; q < 6 && position()?.mapId === from2; q++) { await hold('DOWN', 14); await hold('RIGHT', 20); await run(60); }
      await run(500);
    } else if (keys === 'A' || keys === 'B') for (let k = 0; k < Number(n); k++) await press(keys, 40);
    else {
      emu.setInput(inputState(keys.split('+')));
      for (let k = 0; k < Number(n) && !fighting(); k++) await run(1);
      emu.setInput(inputState([]));
      await run(20);
    }
    console.log(i, m, JSON.stringify(position()), fighting() ? 'COMBATE' : '');
    shot(`paso-${i}`);
  }
}
main().catch(console.error).finally(() => (closeGame(), process.exit()));
