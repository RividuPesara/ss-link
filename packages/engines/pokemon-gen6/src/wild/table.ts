// La tabla de salvajes que lleva dentro cada mapa de la ROM (ADR 0060): qué sale con cada método y cuánto. Los grupos, según
// pk3DS; las probabilidades y qué hace la cabecera, del código del juego (`DllField`, `0x719D5C`, `0x71A3C4` y `0x72856C`).
import { MAX_SPECIES_GEN6, type WildGroup, type WildMethod, type WildMon } from '@ss-link/family-pokemon';
import { lz11 } from '@ss-link/system-3ds';

/** En el archivo del mapa, dónde empieza la tabla y dónde acaba; delante de ella hay otros 16 bytes, que son su cabecera. */
const FILE = { magic: 0x4f5a, start: 0x10, end: 0x14 } as const;
/** Un byte por grupo, a 0 si no lo hay; en el de las hordas, cuántas salen por cada cien encuentros. Detrás, los huecos. */
const TABLE = { hordeRate: 10, slots: 0x10, size: 0x188 } as const;

/** Lo que sale cada hueco, en tanto por ciento. */
const LAND = [10, 10, 10, 10, 10, 10, 10, 10, 10, 5, 4, 1];
const WATER = [50, 30, 15, 4, 1];
const ROD = [60, 35, 5];
const HORDES = [60, 35, 5];
/** Los Pokémon de cada horda, que salen a la vez. */
const HORDE_SIZE = 5;

/** Cada grupo, en el orden en que se enseñan: su byte de la cabecera y su primer hueco. En las cuevas también es `grass`. */
const GROUPS: readonly { method: WildMethod; head: number; from: number; chances: readonly number[] }[] = [
  { method: 'grass', head: 0, from: 0, chances: LAND },
  { method: 'yellow-flowers', head: 1, from: 12, chances: LAND },
  { method: 'purple-flowers', head: 2, from: 24, chances: LAND },
  { method: 'red-flowers', head: 3, from: 36, chances: LAND },
  { method: 'rough-terrain', head: 4, from: 48, chances: LAND },
  { method: 'horde', head: TABLE.hordeRate, from: 79, chances: HORDES },
  { method: 'surf', head: 5, from: 60, chances: WATER },
  { method: 'rock-smash', head: 6, from: 65, chances: WATER },
  { method: 'old-rod', head: 7, from: 70, chances: ROD },
  { method: 'good-rod', head: 8, from: 73, chances: ROD },
  { method: 'super-rod', head: 9, from: 76, chances: ROD },
];

/** Los salvajes de un mapa, sin lo que llevan; vacío si no tiene tabla. Null si no cuadra. */
export function parseMap(packed: Uint8Array): WildGroup[] | null {
  const file = lz11(packed);
  if (!file || file.length < FILE.end + 4) return null;
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const [start, end] = [view.getUint32(FILE.start, true), view.getUint32(FILE.end, true)];
  if (view.getUint16(0, true) !== FILE.magic || start > end || end > file.length) return null;
  if (end - start < TABLE.size) return [];

  const groups: WildGroup[] = [];
  for (const { method, head, from, chances } of GROUPS) {
    const kind = file[start + head];
    if (!kind) continue;
    const horde = method === 'horde';
    const each = horde ? HORDE_SIZE : 1;
    const mons = new Map<number, WildMon>();
    for (const [i, chance] of chances.entries()) {
      /** En una horda, una especie cuenta una vez aunque salgan cinco. */
      const counted = new Set<number>();
      for (let j = 0; j < each; j++) {
        const at = start + TABLE.slots + (from + i * each + j) * 4;
        // La especie en 11 bits, con su forma encima, y sus niveles.
        const species = view.getUint16(at, true) & 0x7ff;
        const [min, max] = [file[at + 2], file[at + 3]];
        if (!species || species > MAX_SPECIES_GEN6 || !min || min > max || max > 100) return null;
        const seen = mons.get(species) ?? { species, min, max, chance: 0, items: [] };
        mons.set(species, seen);
        seen.min = Math.min(seen.min, min);
        seen.max = Math.max(seen.max, max);
        if (!counted.has(species)) seen.chance += chance;
        counted.add(species);
      }
    }
    groups.push({ method, ...(horde && { rate: kind }), mons: [...mons.values()].sort((a, b) => b.chance - a.chance) });
  }
  return groups;
}
