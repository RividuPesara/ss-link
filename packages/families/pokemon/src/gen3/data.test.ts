import { describe, expect, test } from 'vitest';
import { abilityName, baseStats, evYield, gameNames, itemMax, itemName, machineMove, moveName, speciesName, speciesTypes } from '../index';

describe('las especies en la 3.ª generación', () => {
  test('tienen sus propias tablas, hasta la 386', () => {
    expect(speciesName(260)).toBe('Swampert');
    expect(baseStats(260, 0, 3)).toEqual({ hp: 100, atk: 110, def: 90, spa: 85, spd: 90, spe: 60 });
    expect(speciesTypes(260, 0, 3)).toEqual(['water', 'ground']);
    expect(evYield(260, 0, 3)).toEqual({ hp: 0, atk: 3, def: 0, spa: 0, spd: 0, spe: 0 });
    expect(speciesTypes(282, 0, 3)).toEqual(['psychic']); // Hada no existe hasta la 6.ª
    for (let species = 1; species <= 386; species++) {
      expect(baseStats(species, 0, 3), `${species}`).not.toBeNull();
      expect(speciesTypes(species, 0, 3).length, `${species}`).toBeGreaterThan(0);
    }
    expect(baseStats(387, 0, 3)).toBeNull();
    expect(speciesTypes(387, 0, 3)).toEqual([]);
  });

  test('Deoxys es siempre la forma Velocidad, la de Esmeralda', () => {
    for (const form of [0, 3]) expect(baseStats(386, form, 3)).toEqual({ hp: 50, atk: 95, def: 90, spa: 95, spd: 90, spe: 180 });
    expect(baseStats(386, 0)).toEqual({ hp: 50, atk: 150, def: 50, spa: 150, spd: 50, spe: 150 });
  });
});

describe('los objetos de la 3.ª generación', () => {
  test('tienen otra numeración que en la 4.ª', () => {
    expect([itemName(13, 3), itemName(13)]).toEqual(['Poción', 'Ocaso Ball']);
    expect([itemName(200, 3), itemName(234)]).toEqual(['Restos', 'Restos']);
    expect([itemMax(3), itemName(376, 3), itemName(377, 3)]).toEqual([376, 'Mapa viejo', null]);
  });

  test('un número que el juego no usa no es un objeto', () => {
    for (const id of [0, 52, 72, 176, 267, 348]) expect(itemName(id, 3), `${id}`).toBeNull();
  });

  test('ningún nombre de la ROM vale para el objeto de otra generación', () => {
    const items = Array.from({ length: 400 }, (_, i) => `ROM ${i}`);
    expect(gameNames({ items }).item(200, 3)).toBe('Restos');
    const emerald = gameNames({ items, generation: 3 });
    expect(emerald.item(200)).toBe('ROM 200');
    expect(emerald.item(234, 4)).toBe('Restos');
  });

  test('las MT y las MO', () => {
    expect(machineMove(289, 3)).toBe(264); // MT01, Puño Certero
    expect(machineMove(338, 3)).toBe(315); // MT50, Sofoco
    expect(machineMove(339, 3)).toBe(15); // MO01, Corte
    expect(machineMove(346, 3)).toBe(291); // MO08, Buceo
    expect([machineMove(288, 3), machineMove(347, 3), machineMove(328, 3)]).toEqual([null, null, 332]);
  });
});

test('los últimos movimientos y habilidades, con los nombres de la app', () => {
  expect(moveName(354)).toBe('Psicoataque');
  expect(abilityName(76)).toBe('Bucle Aire');
});
