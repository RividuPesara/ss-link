import { expect, test } from 'vitest';
import { screensOf, touchSize } from './console';

test('la consola de cada copia sale de la extensión de su ROM', () => {
  expect(touchSize(screensOf('C:/j/ss.nds'))).toEqual([256, 192]);
  expect(touchSize(screensOf('C:/j/Y.3DS'))).toEqual([320, 240]);
  expect(touchSize(screensOf('C:/j/esmeralda.gba'))).toBeUndefined();
  expect(() => screensOf('C:/j/otra.gbc')).toThrow(/gbc/);
});
