import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import koffi from 'koffi';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { CoreOptions } from './core-options';
import { LibretroCore } from './libretro';

/**
 * El núcleo de 3DS (ADR 0073): lo que ss-link le ha añadido. Un proceso, una carga, así que cada ejecución prueba una cosa:
 * con Vulkan, el programa libre de `SSLINK_3DS_PROGRAM` (lo baja `core-azahar.yml`); con `SSLINK_NO_VULKAN`, en un equipo
 * sin él, que lo diga en vez de cerrarse. Sin el núcleo o sin el programa, se saltan.
 */
const DLL = join(__dirname, '..', '..', '..', '..', 'cores', 'azahar_libretro.dll');
const PROGRAM = process.env.SSLINK_3DS_PROGRAM ?? '';
const NO_VULKAN = !!process.env.SSLINK_NO_VULKAN;
if (PROGRAM && !existsSync(PROGRAM)) throw new Error(`No existe ${PROGRAM}: se saltaría todo y parecería que va bien.`);
const ready = existsSync(DLL) && existsSync(PROGRAM);

let dir: string;
let core: LibretroCore | null = null;
let image: { rgba: Uint8ClampedArray; width: number; height: number } | null = null;

beforeAll(() => {
  if (!existsSync(DLL)) return;
  dir = mkdtempSync(join(tmpdir(), 'sslink-3ds-'));
  core = new LibretroCore(
    DLL,
    { system: dir, save: dir },
    { video: (rgba, width, height) => (image = { rgba, width, height }), audio: () => {}, input: () => 0 },
    new CoreOptions({ citra_graphics_api: 'Vulkan' }),
  );
});

afterAll(() => {
  core?.unload();
  if (dir) rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
});

test.skipIf(!existsSync(DLL))('es el núcleo propio y ofrece la memoria del juego', () => {
  expect(core!.systemInfo()).toMatchObject({ name: 'Azahar', version: expect.stringMatching(/-sslink\.\d+$/), needFullpath: true });
  const { read, write, regions } = memory();
  expect(read(0x0010_0000, 4)).toBeNull(); // sin juego no hay nada que leer, pero no se cae
  expect(write(0x0010_0000, Uint8Array.of(1))).toBe(false);
  expect(regions()).toEqual([]);
});

test.skipIf(!ready || !NO_VULKAN)('sin Vulkan rechaza la carga, sin cerrar el proceso', () => {
  expect(() => core!.loadGame(PROGRAM)).toThrow(/no pudo cargar/);
});

test.skipIf(!ready || NO_VULKAN)('abre Vulkan sin ayuda, entrega la imagen y deja leer y escribir la memoria', () => {
  expect(core!.loadGame(PROGRAM)).toMatchObject({ width: 400, height: 480 });
  for (let i = 0; i < 300; i++) core!.runFrame();

  expect(image).toMatchObject({ width: 400, height: 480 });
  const colors = new Set(new Uint32Array(image!.rgba.buffer, image!.rgba.byteOffset, 400 * 480));
  expect(colors.size).toBeGreaterThan(8); // ni negra ni de un solo color

  const { read, write, regions } = memory();
  const code = regions().find(([base]) => base === 0x0010_0000)!;
  expect(code[1]).toBeGreaterThanOrEqual(0x1000);
  const end = code[0] + code[1];
  const last = read(end - 16, 16)!;
  expect(last).toHaveLength(16);
  expect(read(0, 16)).toBeNull();
  const changed = last.map((b) => b ^ 0xff);
  expect(write(end - 16, changed)).toBe(true);
  expect(read(end - 16, 16)).toEqual(changed);
  expect(write(end - 16, last)).toBe(true);
}, 120_000);

function memory() {
  const lib = koffi.load(DLL);
  const read = lib.func('bool sslink_read(uint32_t address, _Out_ uint8_t *out, uint32_t size)');
  const write = lib.func('bool sslink_write(uint32_t address, const uint8_t *data, uint32_t size)');
  const regions = lib.func('uint32_t sslink_regions(_Out_ uint32_t *out, uint32_t max)');
  return {
    read: (address: number, size: number) => {
      const out = new Uint8Array(size);
      return read(address, out, size) ? out : null;
    },
    write: (address: number, data: Uint8Array): boolean => write(address, data, data.length),
    regions: () => {
      const out = new Uint32Array(512);
      const count = Math.min(regions(out, 256) as number, 256);
      return Array.from({ length: count }, (_, i) => [out[i * 2], out[i * 2 + 1]] as const);
    },
  };
}
