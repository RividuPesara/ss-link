import type { RomHeader, RomReader, SystemPlugin } from '@ss-link/core';

/** Las cabeceras miden sus posiciones en bloques de este tamaño. */
const UNIT = 0x200;
/** Del cartucho (NCSD): su marca, y dónde empieza el juego. */
const CARTRIDGE = { size: 0x200, magic: 0x100, game: 0x120 } as const;
/** Del juego (NCCH). `ownerId` está en la parte que se cifra: si repite el identificador del título, es que se lee. */
const GAME = { size: 0x408, magic: 0x100, titleId: 0x118, productCode: 0x150, flags: 0x18f, files: 0x1a0, ownerId: 0x400 } as const;
const NOT_ENCRYPTED = 0x04;
const PRODUCT_CODE = /^[A-Z]{3}-[A-Z]-([A-Z0-9]{4})$/;
/** La lista de archivos del programa (ExeFS): 8 fichas de 16 bytes. Lo que hay en ella se cuenta desde su final. */
const FILES = { size: 0x200, entries: 8, entry: 16 } as const;
/** El icono (SMDH): sus nombres cortos, uno por idioma y en UTF-16. El segundo es el inglés. */
const ICON = { english: 0x208, nameSize: 0x80 } as const;

const view = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
const ascii = (bytes: Uint8Array, at: number, length: number) => String.fromCharCode(...bytes.subarray(at, at + length)).replace(/\0+$/, '');

interface Game {
  /** Dónde empieza en el archivo. */
  at: number;
  header: Uint8Array;
}

async function openGame(rom: RomReader): Promise<Game | null> {
  const cartridge = await rom.read(0, CARTRIDGE.size);
  if (cartridge.length < CARTRIDGE.size || ascii(cartridge, CARTRIDGE.magic, 4) !== 'NCSD') return null;
  const at = view(cartridge).getUint32(CARTRIDGE.game, true) * UNIT;
  const header = await rom.read(at, GAME.size);
  return header.length === GAME.size && ascii(header, GAME.magic, 4) === 'NCCH' ? { at, header } : null;
}

const titleIdOf = ({ header }: Game) => view(header).getBigUint64(GAME.titleId, true);

/** Como el emulador: hay copias descifradas que siguen diciendo que están cifradas. */
const isEncrypted = (game: Game) => !(game.header[GAME.flags] & NOT_ENCRYPTED) && view(game.header).getBigUint64(GAME.ownerId, true) !== titleIdOf(game);

/** El nombre del juego en inglés, el que enseña el menú de la consola, o null. */
async function nameOf(rom: RomReader, { at, header }: Game): Promise<string | null> {
  const files = view(header).getUint32(GAME.files, true) * UNIT;
  if (!files) return null;
  const list = await rom.read(at + files, FILES.size);
  if (list.length < FILES.size) return null;
  for (let e = 0; e < FILES.entries * FILES.entry; e += FILES.entry) {
    if (ascii(list, e, 8) !== 'icon') continue;
    const icon = await rom.read(at + files + FILES.size + view(list).getUint32(e + 8, true), ICON.english + ICON.nameSize);
    if (icon.length < ICON.english + ICON.nameSize || ascii(icon, 0, 4) !== 'SMDH') return null;
    const letters = Array.from({ length: ICON.nameSize / 2 }, (_, i) => view(icon).getUint16(ICON.english + i * 2, true));
    return String.fromCharCode(...letters).replace(/\0.*$/s, '').trim() || null;
  }
  return null;
}

/** El código es el de 4 letras del cartucho: el final de «CTR-P-EK2A». */
async function readHeader(rom: RomReader): Promise<RomHeader | null> {
  const game = await openGame(rom);
  const gameCode = game && PRODUCT_CODE.exec(ascii(game.header, GAME.productCode, 16))?.[1];
  if (!gameCode) return null;
  if (isEncrypted(game)) throw new Error('Esta ROM de 3DS está cifrada y ss-link no puede leerla. Hace falta una copia sin cifrar de tu cartucho.');
  return { title: (await nameOf(rom, game)) ?? gameCode, gameCode };
}

/** El identificador del título, en hexadecimal: la consola guarda las partidas en una carpeta con ese nombre. */
export async function readTitleId(rom: RomReader): Promise<string | null> {
  const game = await openGame(rom);
  return game && titleIdOf(game).toString(16).padStart(16, '0');
}

/**
 * Nintendo 3DS. Un juego ve su memoria en zonas sueltas (el programa desde 0x00100000, sus datos desde 0x08000000…) que
 * cambian mientras se juega: aquí son una sola región con huecos (ADR 0074).
 */
export const n3dsSystem: SystemPlugin = {
  kind: 'system',
  id: '3ds',
  name: 'Nintendo 3DS',
  extensions: ['.3ds', '.cci'],
  memoryMap: [{ name: 'main', base: 0x0010_0000, size: 0x4000_0000 - 0x0010_0000 }],
  screens: [
    { x: 0, y: 0, width: 400, height: 240, touch: false },
    { x: 40, y: 240, width: 320, height: 240, touch: true },
  ],
  stick: true,
  readHeader,
};
