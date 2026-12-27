import { type RomReader, romBytes } from '@ss-link/core';
import { encodeMessages6 } from '@ss-link/family-pokemon/testing';
import { cartridge, garcFile, lz11File, paletteImage } from '@ss-link/system-3ds/testing';

const EMPTY = new Uint8Array(0);

/** Un paquete de `count` archivos, vacíos salvo esos. */
export const archive = (count: number, files: Record<number, Uint8Array>) => garcFile(Array.from({ length: count }, (_, i) => files[i] ?? EMPTY));

/** Una lista con todos sus huecos, y esos nombres en su sitio. */
export const list = (count: number, names: Record<number, string>) => encodeMessages6(Array.from({ length: count }, (_, i) => names[i] ?? '???'));

/** Los textos de un idioma. */
export const messages = (move: string, place: string) =>
  archive(151, { 13: list(618, { 1: move }), 34: list(189, { 1: `${move} (habilidad)` }), 72: list(170, { 0: '', 12: place }), 96: list(718, { 1: `${move} (objeto)` }) });

/** Los datos de todos los mapas: su sitio va en 9 bits, con otra cosa en los demás. */
export function maps(places: Record<number, number>, count = 360, files: Record<number, Uint8Array> = {}): Uint8Array {
  const table = new Uint8Array(count * 56);
  const view = new DataView(table.buffer);
  for (let map = 0; map < count; map++) view.setUint16(map * 56 + 0x1c, 0x400 | (places[map] ?? 0), true);
  return archive(361, { ...files, 360: table });
}

/** Un hueco de la tabla de salvajes: la especie, con su forma, y sus niveles. */
type Slot = readonly [species: number, min: number, max?: number, form?: number];
/** Dónde empieza cada grupo de la tabla, en huecos, y el byte de la cabecera que dice si lo hay. */
const GROUPS = { grass: [0, 0], yellow: [12, 1], purple: [24, 2], red: [36, 3], rough: [48, 4], surf: [60, 5], rock: [65, 6], oldRod: [70, 7], goodRod: [73, 8], superRod: [76, 9], horde: [79, 10] } as const;

/** El archivo de un mapa, comprimido: solo lleva algo en el apartado de los salvajes. Sin grupos, no tiene tabla. */
export function mapFile(groups: Partial<Record<keyof typeof GROUPS, { kind: number; slots: readonly Slot[] }>> = {}): Uint8Array {
  const has = Object.keys(groups).length > 0;
  const [at, size] = [0x30, has ? 0x188 : 0];
  const file = new Uint8Array(at + size + 4);
  const view = new DataView(file.buffer);
  view.setUint32(0, 0x00044f5a, true);
  [0x18, 0x20, 0x28, at, at + size].forEach((offset, i) => view.setUint32(4 + i * 4, offset, true));
  for (const [name, { kind, slots }] of Object.entries(groups)) {
    const [from, head] = GROUPS[name as keyof typeof GROUPS];
    file[at + head] = kind;
    slots.forEach(([species, min, max = min, form = 0], i) => {
      const slot = at + 0x10 + (from + i) * 4;
      view.setUint16(slot, species | (form << 11), true);
      file.set([min, max], slot + 2);
    });
  }
  return lz11File(file);
}

/** Un icono de 40×30 lleno de un color, que lleva en el rojo su número: así se sabe cuál se ha dibujado. */
export const icon = (n: number) => lz11File(paletteImage(40, 30, [((n >> 5) << 11) | ((n & 31) << 6) | 1], () => 0));

export const ROM_FILES = {
  'a/0/7/4': messages('Pound', 'Route 2'),
  'a/0/7/8': messages('Destructor', 'Ruta 2'),
  'a/0/1/2': maps({ 259: 12, 3: 0, 4: 400 }),
};

/** Una ROM de mentira con esos archivos, cuántos trozos se han leído, y un fallo de lectura que se puede poner y quitar. */
export function fakeRom(files: Record<string, Uint8Array> = ROM_FILES) {
  const rom = romBytes(cartridge({ files }));
  const state = { reads: 0, broken: false };
  const reader: RomReader = { read: async (o, n) => (state.reads++, state.broken ? Promise.reject(new Error('disco')) : rom.read(o, n)) };
  return Object.assign(state, { reader });
}
