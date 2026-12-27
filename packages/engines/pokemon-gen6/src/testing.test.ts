import { expect, test } from 'vitest';
import { trashLists } from './testing';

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
