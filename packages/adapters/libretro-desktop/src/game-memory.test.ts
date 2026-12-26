import { expect, test } from 'vitest';
import { type GameMemory, MappedMemory, type MappedAccess } from './game-memory';

const REGION = { name: 'main', base: 0x0010_0000, size: 0x3ff0_0000 };

/** Un juego que solo usa 16 bytes, en 0x08000000. */
function fake() {
  const asked: number[][] = [];
  const access: MappedAccess = {
    read(address, length) {
      asked.push([address, length]);
      const at = address - 0x0800_0000;
      return at >= 0 && at + length <= 16 ? Uint8Array.from({ length }, (_, i) => at + i) : null;
    },
    zones: () => [{ address: 0x0800_0000, length: 16 }],
  };
  return { asked, memory: new MappedMemory(access, REGION) };
}

test('un trozo en uso se lee con sus direcciones, y uno que toca un hueco es null', () => {
  const { memory } = fake();
  const view = memory.read({ address: 0x0800_0004, length: 4 })!;
  expect(view.u32(0x0800_0004)).toBe(0x07060504);
  expect(view.region).toEqual({ name: 'main', base: 0x0800_0004, size: 4 });
  expect(memory.read({ address: 0x0800_000e, length: 4 })).toBeNull();
});

test('la región entera, con sus huecos, es null, y ni se le pide al emulador', () => {
  const { memory, asked } = fake();
  expect(memory.read()).toBeNull();
  expect(memory.read({ address: 0x4000_0000, length: 4 })).toBeNull();
  expect(memory.read({ address: 0x0800_0000 + 0.5, length: 4 })).toBeNull();
  for (const length of [-4, 0, 1.5, NaN]) expect(memory.read({ address: 0x0800_0000, length }), String(length)).toBeNull();
  expect(asked).toEqual([]);
});

test('solo se lee: ni escribir, ni cambiar código, ni volver atrás', () => {
  const memory: GameMemory = fake().memory;
  expect(memory.write(0x0800_0000, Uint8Array.of(1))).toBe(false);
  expect(memory.writeCode([{ address: 0x0800_0000, bytes: Uint8Array.of(1) }])).toBe(false);
  expect(memory.checkpoint()).toBeNull();
});

test('dice qué zonas usa el juego ahora', () => {
  expect(fake().memory.zones()).toEqual([{ address: 0x0800_0000, length: 16 }]);
});
