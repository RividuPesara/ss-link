// La historia de Pokémon X e Y con el juego real: que el motor lea lo último guardado (ADR 0043) y qué cambia en la partida al
// darle algo. El motor aún no escribe en ella: aquí se le pone a la partida en marcha una medalla, un entrenador vencido, una
// variable, una marca, una MT y una baya, y se mira que el juego los guarda ahí y nada más.
import { isUnavailable } from '@ss-link/core';
import type { StoryProgress } from '@ss-link/family-pokemon';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compareSaves, giveXY, storyXY } from '../engines';
import { closeGame, play } from '../n3ds/play';

/** En el menú, en la pantalla de abajo. */
const [SAVE, BAG] = [[60, 180], [60, 120]] as const;
/** En la bolsa, los bolsillos de las MT y de las bayas. */
const POCKETS = { mt: [81, 20], bayas: [113, 20] } as const;
/** La Medalla Insecto, un entrenador de su gimnasio, algo de lo que deja Violeta, la MT83 y dos bayas Zreza. */
const GIVEN = { badge: { bit: 0 }, gym: [39], set: [617], vars: [[16610, 1]] as [number, number][], tm: { item: 410 }, bonus: { item: 149, quantity: 2 } };
/** Los bolsillos, por su sitio en su bloque. */
const IN_BAG = [{ at: 0x7c0, slots: 106, item: 410, quantity: 1 }, { at: 0xa68, slots: 72, item: 149, quantity: 2 }];

/** True si todo está bien. `shots`: dónde dejar las capturas. */
export async function savesXY(rom: string, sav: string, shots: string | null): Promise<boolean> {
  const dir = shots ?? mkdtempSync(join(tmpdir(), 'sslink-guardados-'));
  mkdirSync(dir, { recursive: true });
  let right = true;
  const check = (ok: boolean, what: string) => {
    console.log(`${ok ? 'OK   ' : 'FALLO'} ${what}`);
    right &&= ok;
  };
  try {
    const game = await play(rom, readFileSync(sav), dir);
    const { emu } = game;
    const story = storyXY(emu, () => emu.saveRam());
    const run = story.run();
    if (isUnavailable(run)) throw new Error(run.reason);
    check(run.story === 'xy', `la partida es de ${run.name}, con ID ${run.trainerId & 0xffff}`);

    const now = (): StoryProgress => {
      const [beaten, trainers] = [story.beaten(), story.trainers()];
      if (isUnavailable(beaten) || isUnavailable(trainers)) throw new Error('No se puede leer la partida en marcha');
      return { beaten, trainers };
    };
    const say = (p: StoryProgress) => `${p.beaten.map((b) => b.name).join(', ') || 'ningún jefe'}; entrenadores: ${p.trainers.join(', ') || 'ninguno'}`;
    const saved = () => {
      const last = story.saved();
      if (isUnavailable(last)) throw new Error(last.reason);
      return say(last);
    };
    const save = async (): Promise<Uint8Array> => {
      const before = Buffer.from(emu.saveRam()!);
      await game.press('X', 120);
      await game.touch(SAVE, 200);
      for (let i = 0; i < 6; i++) await game.press('A', 100);
      const after = emu.saveRam()!.slice();
      check(Buffer.compare(before, after) !== 0, 'el juego guarda');
      await game.run(100);
      return after;
    };

    await save();
    if (now().beaten.length) throw new Error('Hace falta una partida de antes de vencer a Violeta');
    const before = say(now());
    check(saved() === before, `lo guardado es lo de la partida: ${before}`);

    // Las dos, desde el mismo momento: lo que cambia siempre al guardar no se cuenta.
    const start = emu.saveState();
    if (!start) throw new Error('No se puede volver a un momento');
    const without = await save();
    if (!emu.loadState(start)) throw new Error('No se puede volver a un momento');
    check(giveXY(emu, { ...GIVEN, pocket: IN_BAG }), 'se le da algo a la partida en marcha');
    const after = say(now());
    check(after !== before && saved() === before, `sin guardar, lo guardado es lo de antes, y la partida tiene ${after}`);
    const given = await save();
    check(saved() === after, `tras guardar otra vez, lo guardado es lo último: ${saved()}`);

    const changes = compareSaves(without, given, [GIVEN]);
    console.log('      Cambia en la partida guardada:');
    for (const c of changes) check(c.expected, `  ${c.what}`);
    check(changes.length === 6, `${changes.length} cambios de los 6 que se han dado`);

    if (shots) {
      await game.press('X', 120);
      await game.touch(BAG, 260);
      for (const [name, at] of Object.entries(POCKETS)) {
        await game.touch(at, 90);
        game.shot(name);
      }
    }
    return right;
  } finally {
    closeGame();
    if (!shots) rmSync(dir, { recursive: true, force: true });
  }
}
