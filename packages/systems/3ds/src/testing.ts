export interface FakeCartridge {
  productCode?: string;
  titleId?: bigint;
  /** El nombre en el icono; null: sin icono. */
  title?: string | null;
  /** `yes`: cifrada. `marked`: lo dice, pero su contenido ya no lo está. */
  encrypted?: 'yes' | 'marked';
}

const UNIT = 0x200;
const NCCH = 0x4000;
const EXEFS = 0xa00;

/** Un cartucho de 3DS de mentira: solo las cabeceras y el nombre de su icono. */
export function cartridge({ productCode = 'CTR-P-EK2A', titleId = 0x0004000000055e00n, title = 'Pokémon Y', encrypted }: FakeCartridge = {}): Uint8Array {
  const rom = new Uint8Array(0x6000);
  const view = new DataView(rom.buffer);
  const ascii = (at: number, text: string) => rom.set([...text].map((c) => c.charCodeAt(0)), at);
  ascii(0x100, 'NCSD');
  view.setUint32(0x120, NCCH / UNIT, true);
  ascii(NCCH + 0x100, 'NCCH');
  view.setBigUint64(NCCH + 0x118, titleId, true);
  ascii(NCCH + 0x150, productCode);
  rom[NCCH + 0x18f] = encrypted ? 0 : 0x04;
  if (encrypted === 'yes') return rom.fill(0xa5, NCCH + 0x200);
  view.setBigUint64(NCCH + 0x400, titleId, true);
  if (title === null) return rom;
  view.setUint32(NCCH + 0x1a0, EXEFS / UNIT, true);
  ascii(NCCH + EXEFS, '.code');
  view.setUint32(NCCH + EXEFS + 12, 0x200, true);
  ascii(NCCH + EXEFS + 16, 'icon');
  view.setUint32(NCCH + EXEFS + 24, 0x200, true);
  view.setUint32(NCCH + EXEFS + 28, 0x36c0, true);
  const icon = NCCH + EXEFS + 0x400;
  ascii(icon, 'SMDH');
  [...title].forEach((c, i) => view.setUint16(icon + 0x208 + i * 2, c.charCodeAt(0), true));
  return rom;
}
