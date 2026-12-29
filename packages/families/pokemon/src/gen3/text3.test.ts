import { expect, test } from 'vitest';
import { decodeText3, encodeText3 } from './text3';

test('ida y vuelta con las letras del español', () => {
  const text = "Aa Zz ÁÉÍÓÚ áéíóú Ññ Üü ¿? ¡! 0189 ♂♀ .,-/'";
  expect(decodeText3(encodeText3(text))).toBe(text);
});

test('los valores del juego', () => {
  expect(decodeText3(Uint8Array.of(0xbb, 0xd5, 0x00, 0x14, 0x29, 0x5a, 0x6f, 0xff, 0xbb))).toBe('Aa ÑñÍí');
});

test('termina en 0xFF, o al acabarse los bytes', () => {
  expect(decodeText3(Uint8Array.of(0xbb, 0xff, 0xbc))).toBe('A');
  expect(decodeText3(Uint8Array.of(0xbb, 0xbc))).toBe('AB');
});

test('lo que no es un carácter sale como una interrogación, también al escribir', () => {
  expect(decodeText3(Uint8Array.of(0xf7, 0xbb))).toBe('?A');
  expect(decodeText3(encodeText3('A漢'))).toBe('A?');
});

test('la tabla japonesa', () => {
  expect(decodeText3(Uint8Array.of(0x60, 0x6f, 0x8b, 0xff), true)).toBe('タマゴ');
});
