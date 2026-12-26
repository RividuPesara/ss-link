import { expect, test } from 'vitest';
import { isCase } from './cases';

test('los casos que existen, también los que llevan los fotogramas o los segundos detrás', () => {
  for (const name of ['ganar', 'uno-caido-b', 'uno-actuan', 'Harder', 'se-va-a-120', 'sala-corte-15', 'acompanante-ruta5-perder', 'liga', 'liga-corte', 'sala-liga-fuera-perder', 'sala-liga-campeon-otra', 'salvaje-capturar-segundo', 'salvaje-huir-b', 'solo-app', 'tope'])
    expect(isCase(name), name).toBe(true);
});

test('una errata no es un caso: sin mirarlo, correría un combate corriente y saldría bien', () => {
  for (const name of ['noexiste', 'ganra', '', 'liga-', 'se-va', 'se-va-c', 'sala-corte-', 'acompanante', 'acompanante-kanto', 'hard', 'ganar-solo', 'solo-fuente']) expect(isCase(name), name).toBe(false);
});
