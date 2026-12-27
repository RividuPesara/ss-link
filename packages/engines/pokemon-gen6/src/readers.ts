// Lo que se lee de la memoria del juego, siempre a trozos: en la 3DS son zonas sueltas (ADR 0074). Un objeto solo vale si es
// de la clase que se espera: con otro programa (la actualización 1.5) no se enseñan datos de otra cosa.
import { type Memory, unavailable, type Unavailable } from '@ss-link/core';
import { MAX_SPECIES_GEN6, Party6, type Pokedex, type PartyReader, type PositionReader } from '@ss-link/family-pokemon';
import { archives, program, streets } from './game';
import type { Texts } from './texts';
import type { GameVersion } from './versions';

export interface Game {
  memory: Memory;
  region: string;
  version: GameVersion;
  texts: Texts;
}

export const bytes = ({ memory, region }: Game, address: number, length: number) => memory.read(region, { address, length })?.bytes(address, length) ?? null;
const u32 = ({ memory, region }: Game, address: number) => memory.read(region, { address, length: 4 })?.u32(address) ?? null;
/** Lo que señala el puntero de `address`, o null si aún no señala nada. */
export const follow = (game: Game, address: number) => u32(game, address) || null;

/** El juego en marcha, o por qué no se puede leer. */
export function running(game: Game): number | Unavailable {
  const holder = follow(game, game.version.gamePointer);
  const at = holder && follow(game, holder + program.running);
  if (!at) return unavailable(game.texts.notStarted);
  const data = follow(game, at + program.gameData);
  return data && u32(game, data) === game.version.gameDataClass ? at : unavailable(game.texts.cannotRead);
}

/** El idioma de la partida, por su número, o null si aún no la hay o la ROM no trae textos en él. */
export function readLanguage(game: Game): number | null {
  const at = running(game);
  const data = typeof at === 'number' && follow(game, at + program.gameData);
  const language = data && bytes(game, data + program.language, 1)?.[0];
  return language && language in archives.messages ? language : null;
}

// Zukan6XY de PKHeX. El juego distingue los traídos de generaciones anteriores.
export function pokedex(game: Game): Pokedex {
  const read = (what: 'caught' | 'seen') => {
    const context = running(game);
    if (typeof context !== 'number') return context;
    const data = follow(game, context + program.gameData);
    const { at, size, magic, caught, stride, foreign, lastForeign } = program.dex;
    const raw = data && bytes(game, data + at, size);
    if (!raw || new DataView(raw.buffer, raw.byteOffset, raw.length).getUint32(0, true) !== magic) return unavailable(game.texts.cannotRead);
    const result = new Set<number>();
    for (let bit = 0; bit < MAX_SPECIES_GEN6; bit++) {
      const has = (base: number) => (raw[base + (bit >> 3)] & (1 << (bit & 7))) !== 0;
      const owned = has(caught) || (bit < lastForeign && has(foreign));
      const seen = has(caught + stride) || has(caught + 2 * stride) || has(caught + 3 * stride) || has(caught + 4 * stride);
      if (owned && !seen) return unavailable(game.texts.cannotRead);
      if (what === 'caught' ? owned : seen) result.add(bit + 1);
    }
    return result;
  };
  return { caught: () => read('caught'), seen: () => read('seen') };
}

/** Los 260 bytes de un Pokémon del equipo, o null. */
export function pokemon(game: Game, slot: number): Uint8Array | null {
  const { data, battle, dataSize, battleSize } = program.pokemon;
  const at = follow(game, slot);
  if (!at || u32(game, at) !== game.version.pokemonClass) return null;
  const [dataAt, battleAt] = [follow(game, at + data), follow(game, at + battle)];
  const parts = [dataAt && bytes(game, dataAt, dataSize), battleAt && bytes(game, battleAt, battleSize)];
  if (!parts[0] || !parts[1]) return null;
  const raw = new Uint8Array(dataSize + battleSize);
  raw.set(parts[0]);
  raw.set(parts[1], dataSize);
  return raw;
}

/** El equipo en vivo. En combate, el juego lucha con una copia suya y solo la vuelca aquí al acabar. */
export function partyReader(game: Game): PartyReader {
  const party = new Party6();
  return {
    read() {
      const at = running(game);
      if (typeof at !== 'number') return at;
      const team = follow(game, at + program.party);
      const count = team && u32(game, team + program.partyCount);
      if (!team || count === null || count > program.partySize) return unavailable(game.texts.cannotRead);
      const mons = party.read(Array.from({ length: count }, (_, i) => pokemon(game, team + i * 4)));
      return mons.length ? { mons, source: 'engine' } : unavailable(game.texts.noParty);
    },
  };
}

/** Más piezas cargadas a la vez de las que se han visto nunca (3): si la lista no acaba, no es la lista. */
const MAX_MODULES = 64;
const NAME_SIZE = 16;

/** Las piezas del programa que hay cargadas, por su nombre, y dónde están. Cambian con lo que hay en la pantalla. */
export function modules(game: Game): Map<string, number> {
  const { name, next } = program.module;
  const found = new Map<string, number>();
  const first = follow(game, game.version.modulesPointer);
  let at = first && follow(game, first + next);
  for (let i = 0; at && i < MAX_MODULES; i++) {
    const nameAt = follow(game, at + name);
    const letters = nameAt && bytes(game, nameAt, NAME_SIZE);
    if (letters) found.set(String.fromCharCode(...letters).replace(/\0.*$/s, ''), at);
    at = follow(game, at + next);
  }
  return found;
}

/** Lo más que admite la posición que viaja a los amigos (`parseWirePosition`). */
const MAX_TILE = 0xffff;

type Position = Exclude<ReturnType<PositionReader['read']>, Unavailable>;

/** Dónde está el jugador según la pieza del mapa, null si aún no lo tiene puesto, o `lost`: en una calle de Luminalia, sin sitio (#445). */
function placeIn(game: Game, field: number): Position | 'lost' | null {
  const { module, player, tile, world } = program;
  const segments = follow(game, field + module.segments);
  const data = segments && follow(game, segments + module.data * module.segmentSize);
  const copy = data && bytes(game, data + player.at, player.size);
  if (!copy) return null;
  const view = new DataView(copy.buffer, copy.byteOffset, copy.byteLength);
  const controller = view.getUint32(player.controller, true);
  const character = controller && follow(game, controller + player.character);
  if (!character || u32(game, character) !== game.version.characterClass) return null;
  const [x, height, z] = [0, 4, 8].map((o) => view.getFloat32(player.position + o, true));
  // Al volver de un combate y en algunas escenas está todo a cero. El mapa 0 es de verdad: lo que no puede ser es la posición.
  if (!x && !height && !z) return null;
  const [column, row] = [x, z].map((v) => Math.floor(v / tile));
  const inMap = (v: number) => v >= 0 && v <= MAX_TILE; // NaN tampoco pasa
  if (!inMap(column) || !inMap(row)) return null;
  const mapId = view.getUint16(player.map, true);
  return !column && !row && streets[mapId] ? 'lost' : { world, mapId, x: column, y: row };
}

/** Dónde está el jugador ahora mismo: `title`, fuera de la partida; `lost`, atascado en una calle de Luminalia; null, no se sabe. */
export type Where = Position | 'title' | 'lost' | null;

export function whereIs(game: Game): Where {
  const loaded = modules(game);
  if (program.titleModules.some((m) => loaded.has(m))) return 'title';
  const field = loaded.get(program.fieldModule);
  return field ? placeIn(game, field) : null;
}

/**
 * La posición en vivo. En los combates y en las pantallas que tapan el mapa, el juego lo quita de la memoria: se da la
 * última, que es donde se sigue estando. Se olvida al volver al título. La altura no se dice: en la familia una casilla
 * son dos números, y aquí el plano del mapa es X y Z.
 */
export function positionReader(game: Game): PositionReader {
  let last: Position | null = null;
  return {
    read() {
      const at = running(game);
      if (typeof at !== 'number') {
        last = null;
        return at;
      }
      const now = whereIs(game);
      if (now === 'title') {
        last = null;
        return unavailable(game.texts.notStarted);
      }
      if (now && now !== 'lost') last = now;
      return last ?? unavailable(game.texts.noMap);
    },
  };
}
