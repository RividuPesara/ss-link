import { expect, test } from 'vitest';
import { monCare6 } from '@ss-link/family-pokemon';
import { rawPk6 } from '@ss-link/family-pokemon/testing';
import { pokemon } from './readers';
import { GAME_DATA } from './test/fake-game';
import { FakeMap } from './test/fake-map';
import { FakeStory } from './test/fake-story';
import { editTeamXY, giveXY, storyXY, trashLists } from './testing';
import { texts } from './texts';
import { loadVersions } from './versions';

/** Como están en el juego: seis huecos por lista, con hasta qué número de cien sale cada uno. */
const LISTS = [
  [[569, 50, 5], [569, 49, 10], [569, 48, 20], [569, 47, 60], [569, 46, 100], [569, 46, 0]],
  [[354, 50, 5], [354, 49, 10], [354, 48, 20], [354, 47, 60], [354, 46, 100], [354, 46, 100]],
  [[569, 38, 1], [569, 37, 5], [569, 36, 10], [568, 35, 100], [568, 34, 100], [568, 34, 0]],
  [[479, 38, 1], [479, 38, 2], [479, 38, 3], [479, 38, 4], [479, 38, 5], [479, 38, 100]],
];
const memory = (lists: number[][][]) => new Uint8Array(Uint32Array.from(lists.flat().flatMap(([species, level, upTo]) => [species, 0, level, upTo])).buffer);

test('las listas de los cubos de basura copiadas son las del juego, y se nota si no', () => {
  expect(memory(LISTS)).toHaveLength(trashLists.length);
  expect(trashLists.different(memory(LISTS))).toEqual([]);
  const other = structuredClone(LISTS);
  other[2][3][0] = 1;
  expect(trashLists.different(memory(other))).toEqual([2]);
});

test('cambia el equipo en marcha y el juego lo sigue dando por bueno', () => {
  const game = new FakeMap();
  game.party([rawPk6({ egg: false }), rawPk6({ egg: false })]);
  expect(editTeamXY(game.memory, (mon, i) => i && mon.hurt())).toBe(true);
  const read = (slot: number) => monCare6(pokemon({ memory: game.memory, region: 'main', version: loadVersions()[0], texts: texts.es }, 0x08ce_1c5c + slot * 4)!);
  expect(read(0)).toMatchObject({ hp: 18, status: 0 });
  expect(read(1)).toMatchObject({ hp: 1, status: 8, moves: [{ pp: 0 }, { pp: 0 }] });
});

test('le da a la partida en marcha una medalla, un entrenador y un objeto detrás de los que hay, si cabe', () => {
  const game = new FakeMap();
  const story = new FakeStory();
  for (let slot = 0; slot < 71; slot++) story.item(0xe68, slot, 150 + slot);
  story.play(game, GAME_DATA);
  const give = () => giveXY(game.memory, { badge: { bit: 1 }, gym: [63], pocket: [{ at: 0xa68, slots: 72, item: 149, quantity: 2 }] });
  expect(give()).toBe(true);
  const now = storyXY(game.memory, () => null);
  expect(now.beaten()).toMatchObject([{ key: 'gym-grant' }]);
  expect(now.trainers()).toEqual([63]);
  const last = GAME_DATA + 0x2d8 + 0xa68 + 71 * 4;
  expect(game.memory.read('main', { address: last, length: 4 })?.u32(last)).toBe(149 | (2 << 16));
  expect(give()).toBe(false); // ya no cabe
});
