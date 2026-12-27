// Ayudas de tools/ (ADR 0003).
import type { Memory } from '@ss-link/core';
import { crc16, editPartyPk6 } from '@ss-link/family-pokemon';
import { program, saveFile, streets, trashCans } from './game';
import { type MapCharacter, readField } from './overworld/field';
import { isOurs } from './overworld/overworld';
import { follow, pokemon, started, teamSlots } from './readers';
import { texts } from './texts';
import { loadVersions } from './versions';

/** X e Y llevan las mismas direcciones. */
const gameOf = (memory: Memory) => ({ memory, region: 'main', version: loadVersions()[0], texts: texts.es });

/** Los amigos que hay ahora mismo en el mapa del juego, o null si no hay mapa. */
export const friendsInXY = (memory: Memory): MapCharacter[] | null =>
  readField(gameOf(memory))?.characters.filter(isOurs) ?? null;

/** Cambia a cada Pokémon del equipo en marcha. False si alguno no se puede. */
export function editTeamXY(memory: Memory, change: (mon: TeamMonEdit, slot: number) => void): boolean {
  const game = gameOf(memory);
  const at = started(game);
  const team = typeof at === 'number' && follow(game, at + program.party);
  const slots = (team && teamSlots(game, team)) || [];
  return slots.length > 0 && slots.every((slot, i) => {
    const raw = pokemon(game, slot);
    const mon = follow(game, slot);
    if (!raw || !mon) return false;
    const { data, battle, dataSize } = program.pokemon;
    const edited = editPartyPk6(raw, (view) =>
      change({
        level: (n) => view.setUint8(0xec, n),
        hurt: () => {
          view.setUint16(0xf0, 1, true);
          view.setUint32(0xe8, POISONED, true);
          for (let move = 0; move < 4; move++) view.setUint8(0x62 + move, 0);
        },
      }, i));
    return edited !== null && memory.write(game.region, follow(game, mon + data)!, edited.subarray(0, dataSize)) && memory.write(game.region, follow(game, mon + battle)!, edited.subarray(dataSize));
  });
}
const POISONED = 8;
export interface TeamMonEdit {
  level(n: number): void;
  /** Con un PS, envenenado y sin PP. */
  hurt(): void;
}

/** Para probar la reparación (ADR 0077): la calle del fallo que se conoce (#445) y el edificio en el que deja la partida. */
export const brokenStreet = { map: 64, building: streets[64]!.map };

/** Una copia de la partida que dice estar en esa calle. Solo sirve para repararla: el sitio exacto no se cambia. */
export function savedOnStreet(saved: Uint8Array): Uint8Array {
  const { place, table, entrySize } = saveFile;
  const out = Uint8Array.from(saved);
  const v = new DataView(out.buffer);
  for (const { map } of place.copies) v.setUint16(place.at + map, brokenStreet.map, true);
  v.setUint16(table + 4 + place.id * entrySize + 6, crc16(out.subarray(place.at, place.at + place.size)), true);
  return out;
}

const HOLE = { size: 16, count: 6, level: 8, upTo: 12 } as const;
/** Las listas de los cubos de basura en la memoria del juego, para compararlas con las copiadas en `trashCans`. */
export const trashLists = {
  address: loadVersions()[0].trashLists,
  length: HOLE.size * HOLE.count * Object.values(trashCans.maps).flat().length,
  /** Las listas que no son iguales, por su número. */
  different(raw: Uint8Array): number[] {
    const v = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
    return Object.values(trashCans.maps).flatMap((lists) => lists ?? []).flatMap(({ list, mons }) => {
      const found = new Map<number, { species: number; min: number; max: number; chance: number }>();
      let before = 0;
      for (let i = 0; i < HOLE.count; i++) {
        const at = (list * HOLE.count + i) * HOLE.size;
        const [species, level, upTo] = [0, HOLE.level, HOLE.upTo].map((o) => v.getUint32(at + o, true));
        if (!species || upTo <= before) continue; // los de detrás del cien no salen nunca
        const seen = found.get(species) ?? { species, min: level, max: level, chance: 0 };
        found.set(species, { species, min: Math.min(seen.min, level), max: Math.max(seen.max, level), chance: seen.chance + upTo - before });
        before = upTo;
      }
      return JSON.stringify([...found.values()].sort((a, b) => b.chance - a.chance)) === JSON.stringify(mons) ? [] : [list];
    });
  },
};

const battle = { ausente: 'Faltan las órdenes para preparar combates en Pokémon X e Y' };
const map = { ausente: 'Falta preparar el mapa y sus personajes en Pokémon X e Y' };
const story = { ausente: 'Falta preparar partidas para probar la historia en Pokémon X e Y' };
const team = { ausente: 'El motor aún no puede modificar el equipo en Pokémon X e Y' };
const data = { ausente: 'Faltan los datos de prueba de Pokémon X e Y' };

export const testCommands = battle;
export const battleTeam = battle;
export const sharingTeam = battle;
export const rematchTest = battle;
export const commandProgram = battle;
export const allowTestTeam = team;
export const setTeam = team;
export const monField = team;
export const arriveAt = map;
export const createOverworld = map;
export const freeProbe = map;
export const friendsTest = map;
export const installInteraction = map;
export const mapChecks = map;
export const mapProgram = map;
export const mapSamples = map;
export const setRepel = map;
export const travel = map;
export const watchField = map;
export const savesTest = story;
export const storyTest = story;
export const storyProgram = story;
export const gameCommands = data;
export const dataForMatch = data;
export const isComplete = data;
export const testData = data;
export const iconTest = { ausente: 'Los iconos de Pokémon X e Y se comprueban con n3ds' };
