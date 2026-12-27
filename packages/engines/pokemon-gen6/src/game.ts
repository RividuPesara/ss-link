import type { EngineGame } from '@ss-link/core';

const covers = 'https://images.wikidexcdn.net/mwuploads/wikidex/';
/** Los juegos del motor. Los dos son el mismo programa (ADR 0008). */
export const games: readonly EngineGame[] = [
  { id: 'x', name: 'Pokémon X', prefixes: ['EKJ'], coverUrl: covers + '8/81/latest/20130621162341/Pokémon_X_Carátula.png' },
  { id: 'y', name: 'Pokémon Y', prefixes: ['EK2'], coverUrl: covers + '6/6f/latest/20130621162348/Pokémon_Y_Carátula.png' },
];

/** Cómo son por dentro los objetos del programa de X e Y. Dónde empiezan, en `versions/*.json`. */
export const program = {
  world: 'kalos',
  /** En lo que señala `gamePointer`, el puntero al juego en marcha. */
  running: 0x1c,
  /** En el juego en marcha: el puntero a los datos de la partida (es de clase `gameDataClass`) y al equipo. */
  gameData: 0x00,
  party: 0x14,
  /** El equipo: seis punteros a Pokémon y cuántos hay. */
  partyCount: 0x18,
  partySize: 6,
  /** Un Pokémon (de clase `pokemonClass`): los punteros a sus datos y a los de combate, que van aparte. Juntos son un PK6. */
  pokemon: { data: 0x04, battle: 0x08, dataSize: 232, battleSize: 28 },
  /** Una pieza del programa (CRO): el puntero a su nombre, a la siguiente y a la tabla de sus trozos, de 12 bytes cada uno. */
  module: { name: 0x84, next: 0x88, segments: 0xc8, segmentSize: 12, data: 2 },
  /** La que lleva el mapa. No está en los combates ni en las pantallas que lo tapan. */
  fieldModule: 'DllField',
  /** Las que solo están antes de entrar en la partida. */
  titleModules: ['DllTitle', 'DllStartMenu'],
  /** En los datos de la pieza del mapa, la copia de cómo está el jugador, que el juego rehace en cada fotograma. */
  player: {
    at: 0x7e4,
    size: 0x44,
    /** El puntero a quien mueve al jugador; en él, el puntero a su personaje (de clase `characterClass`). */
    controller: 0x14,
    character: 0x0c,
    map: 0x18,
    /** X, altura y Z, en coma flotante. */
    position: 0x38,
  },
  /** Lo que mide una casilla. */
  tile: 18,
} as const;
