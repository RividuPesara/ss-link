// Ayudas de tools/ (ADR 0003).
import type { Memory } from '@ss-link/core';
import { crc16 } from '@ss-link/family-pokemon';
import { saveFile, streets } from './game';
import { type MapCharacter, readField } from './overworld/field';
import { isOurs } from './overworld/overworld';
import { texts } from './texts';
import { loadVersions } from './versions';

/** Los amigos que hay ahora mismo en el mapa del juego, o null si no hay mapa. X e Y llevan las mismas direcciones. */
export const friendsInXY = (memory: Memory): MapCharacter[] | null =>
  readField({ memory, region: 'main', version: loadVersions()[0], texts: texts.es })?.characters.filter(isOurs) ?? null;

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
