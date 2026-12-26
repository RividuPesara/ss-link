// Las tablas de jefes son datos, sin textos: los nombres se los pone el motor en el idioma de la sesión (ADR 0075).
import { expect, test } from 'vitest';
import { type BossData, nameBosses } from './names';

const texts = {
  bosses: { 'gym-a': 'Ana', rival: 'your rival' },
  badges: { rock: 'Rock Badge' },
  items: { key: 'the Key', wing: 'the Wing', ball: 'a Ball' },
  places: { gym: 'the Gym' },
  tm: (number: string) => `TM${number}`,
};

const table: BossData<typeof texts>[] = [
  {
    key: 'gym-a',
    badge: { bit: 0, name: 'rock' },
    tm: { item: 334, flag: 9 },
    bonus: { item: 1, quantity: 2, name: 'ball' },
    steps: [{ unless: { flag: 1 }, items: [{ item: 5, name: 'key' }] }],
    editions: { hg: { items: [{ item: 6, name: 'wing' }] } },
    exit: { map: 3, place: 'gym', leader: 4, set: [8] },
    set: [7],
    awayFrom: [3],
  },
  { key: 'rival', done: { flag: 2 }, items: [{ item: 5, name: 'key' }], awayFrom: [] },
];

test('pone a cada jefe su nombre y el de lo que da, y deja lo demás como está', () => {
  expect(nameBosses(table, texts)).toEqual([
    {
      key: 'gym-a',
      name: 'Ana',
      badge: { bit: 0, name: 'Rock Badge' },
      tm: { item: 334, flag: 9, name: 'TM07' },
      bonus: { item: 1, quantity: 2, name: 'a Ball' },
      steps: [{ unless: { flag: 1 }, items: [{ item: 5, name: 'the Key' }] }],
      editions: { hg: { items: [{ item: 6, name: 'the Wing' }] } },
      exit: { map: 3, place: 'the Gym', leader: 4, set: [8] },
      set: [7],
      awayFrom: [3],
    },
    { key: 'rival', name: 'your rival', done: { flag: 2 }, items: [{ item: 5, name: 'the Key' }], awayFrom: [] },
  ]);
});
