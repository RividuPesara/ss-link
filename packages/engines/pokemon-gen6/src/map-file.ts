// El archivo de cada mapa de la ROM (`a/0/1/2`): sus apartados y los personajes que hay en él.
import { lz11 } from '@ss-link/system-3ds';

const MAGIC = 0x4f5a;
/** Dónde dice la cabecera que empieza cada apartado; el último acaba donde el archivo. */
const SECTIONS = { events: 0x08, scripts: 0x0c, wild: 0x10, end: 0x14 } as const;
/** Lo que hay en el mapa: cuántos de cada clase, y uno detrás de otro. Delante de los personajes van los carteles. */
const EVENTS = { signs: 4, characters: 5, start: 12, signSize: 0x14 } as const;
/** `param` es de cada clase de personaje; en las emboscadas, el número de su lista. */
const CHARACTER = { size: 0x30, model: 0x02, movement: 0x06, param: 0x12 } as const;

export interface MapFile {
  events: Uint8Array;
  scripts: Uint8Array;
  /** Vacío si el mapa no tiene salvajes. */
  wild: Uint8Array;
}

/** Descomprime el archivo de un mapa, o null si no cuadra. */
export function openMapFile(packed: Uint8Array): MapFile | null {
  const file = lz11(packed);
  if (!file || file.length < SECTIONS.end + 4) return null;
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const [events, scripts, wild, end] = Object.values(SECTIONS).map((at) => view.getUint32(at, true));
  if (view.getUint16(0, true) !== MAGIC || events > scripts || scripts > wild || wild > end || end > file.length) return null;
  return { events: file.subarray(events, scripts), scripts: file.subarray(scripts, wild), wild: file.subarray(wild, end) };
}

export interface MapCharacter {
  model: number;
  movement: number;
  param: number;
}

/** Los personajes de un mapa, o null si no cuadran. */
export function mapCharacters({ events }: MapFile): MapCharacter[] | null {
  if (events.length < EVENTS.start) return null;
  const view = new DataView(events.buffer, events.byteOffset, events.byteLength);
  const from = EVENTS.start + events[EVENTS.signs] * EVENTS.signSize;
  const count = events[EVENTS.characters];
  if (from + count * CHARACTER.size > events.length) return null;
  return Array.from({ length: count }, (_, i) => {
    const u16 = (field: number) => view.getUint16(from + i * CHARACTER.size + field, true);
    return { model: u16(CHARACTER.model), movement: u16(CHARACTER.movement), param: u16(CHARACTER.param) };
  });
}
