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
  /** La pieza del programa (CRO) que lleva el mapa. No está en los combates ni en las pantallas que lo tapan. */
  fieldModule: 'DllField',
  /** DllBattle, equipos en orden de campo y por hueco original (ADR 0024). */
  battle: {
    module: 'DllBattle', context: 0x472c, owner: 0x70, header: 0x18, setup: 8,
    field: 0x74, group: 0x1c, count: 0x18, slots: 0xf4, perSide: 0x30,
    trainer: 0x70, name: 0x28, string: 4, nameLength: 32,
    active: [1, 2, 3, 3, 5], horde: 4,
    mon: {
      size: 0x154, species: 0x0c, maxHp: 0x0e, hp: 0x10, item: 0x12, level: 0x18,
      stats: 0xf6, moves: 0x116, stride: 0x0e, ability: 0x14e, form: 0x153,
    },
  },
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
  /** En los datos de la partida, el idioma en que se juega: el que se eligió al empezarla. */
  language: 0x129dd,
  /** Pokédex en vivo. Tras lo capturado van cuatro mapas de vistos (sexo y variocolor). */
  dex: { at: 0x13654, magic: 0x2f120f17, size: 0x6a0, caught: 8, stride: 0x60, foreign: 0x64c, lastForeign: 649 },
  /** Lo que mide una casilla. */
  tile: 18,
} as const;

/**
 * Las calles de Luminalia, donde el jugador va sobre raíles, y un edificio de cada una: dónde se aparece, a dos pasos de la
 * puerta que da a esa misma calle. Así nadie llega a una parte de la ciudad que la historia aún tiene cerrada.
 */
export const streets: Partial<Record<number, { map: number; x: number; z: number }>> = {
  63: { map: 88, x: 135, z: 207 },
  64: { map: 91, x: 171, z: 261 },
  65: { map: 114, x: 171, z: 261 },
  66: { map: 109, x: 153, z: 513 },
  67: { map: 122, x: 153, z: 207 },
  68: { map: 117, x: 117, z: 207 },
};

/** El archivo de la partida: bloques sueltos y, al final, una tabla con el tamaño, el número y la suma de cada uno. */
export const saveFile = {
  size: 0x65600,
  /** «FEEB», delante de la tabla. */
  magic: 0x42454546,
  table: 0x65410,
  entrySize: 8,
  /** Dónde está el jugador, dos veces: el mapa, hacia qué lado mira y su sitio. */
  place: { id: 4, at: 0x1400, size: 0x150, copies: [{ map: 0x02, facing: 0x06, spot: 0x0c }, { map: 0xf4, facing: 0xf6, spot: 0x100 }], floor: 3, movement: 0x143 },
  /** Los personajes que había en el mapa. */
  characters: { id: 10, at: 0x2000, size: 0x2100 },
} as const;

/** Los archivos de la ROM, y lo que se usa de cada uno. Iguales en X y en Y. */
export const archives = {
  personal: 'a/2/1/8',
  learnsets: 'a/2/1/4',
  moves: 'a/2/1/2',
  descriptions: 15,
  /** Los textos, un paquete por idioma: el que toca lo dice el número de idioma de la partida. El japonés, en sílabas y no en kanji. */
  messages: { 1: 'a/0/7/2', 2: 'a/0/7/4', 3: 'a/0/7/5', 4: 'a/0/7/6', 5: 'a/0/7/7', 7: 'a/0/7/8', 8: 'a/0/7/9' } as Partial<Record<number, string>>,
  /** Cada lista: su archivo en el paquete y cuántos textos tiene. */
  texts: { move: { file: 13, count: 618 }, ability: { file: 34, count: 189 }, item: { file: 96, count: 718 }, place: { file: 72, count: 170 } },
  /** Los datos de cada mapa; `table`, el archivo que junta los de todos, de `size` bytes cada uno, con el número de su sitio en `place`. */
  maps: { archive: 'a/0/1/2', table: 360, count: 360, size: 56, place: 0x1c, placeMask: 0x1ff },
  /** Los iconos. Cuál es el de cada Pokémon lo dice el código del juego (`0x0053EA98`): está copiado en `icons.json`. */
  icons: 'a/0/9/3',
} as const;

/** Las listas de los que están al acecho (arbustos, sombras y techos): cada una, siete huecos con especie, nivel y tanto por ciento. */
export const ambushes = { file: 'DllField.cro', at: 0xf40d0, count: 62, size: 60, holes: 7 } as const;

/**
 * Los cubos de basura, por mapa: la Aldea Pokémon y el Hotel Desolación. Se rellenan cada día, y los que llevan `weekday`
 * (0, domingo), solo ese. `rate`: cuántas veces traen un Pokémon y no un objeto. Están copiados del código (`0x003B4C14`), que
 * en la ROM va comprimido; `n3ds` los compara con las listas que hay en la memoria, que empiezan en `lists`.
 */
export const trashCans: {
  rate: number;
  lists: number;
  maps: Partial<Record<number, readonly { list: number; weekday?: number; mons: readonly { species: number; min: number; max: number; chance: number }[] }[]>>;
} = {
  rate: 40,
  lists: 0x005449ec,
  maps: {
    318: [
      { list: 0, mons: [{ species: 569, min: 46, max: 50, chance: 100 }] },
      { list: 1, weekday: 4, mons: [{ species: 354, min: 46, max: 50, chance: 100 }] },
    ],
    349: [
      { list: 2, mons: [{ species: 568, min: 35, max: 35, chance: 90 }, { species: 569, min: 36, max: 38, chance: 10 }] },
      { list: 3, weekday: 2, mons: [{ species: 479, min: 38, max: 38, chance: 100 }] },
    ],
  },
};

/** De dónde sale cada objeto del mapa, y cómo se sabe si ya se tiene. */
export const mapItems = {
  /** Los guiones comunes que dan los del suelo y los ocultos. Qué dan va en sus datos, desde `firstCell`: el objeto, cuántos y su número. */
  common: { archive: 'a/0/3/1', ground: 17, hidden: 26, firstCell: 9, groundScripts: 7000 },
  /** Dónde está cada oculto: una lista del programa. Su `flag` cuenta desde `flags.hidden`. */
  hidden: { at: 0x00544114, count: 151, size: 14, fields: { number: 0, flag: 2, x: 4, y: 8, map: 10 } },
  /** El brillo de una megapiedra: no la da nadie, se coge del suelo. */
  megaStoneModel: 0x2042,
  /** Las marcas de la partida, de un bit, en los datos de la partida. Las primeras son de un momento, y las de `daily` se borran cada día. */
  flags: { at: 0x1343c, count: 0xd00, temporary: 100, daily: { from: 2960, to: 3120 }, hidden: 1100 },
} as const;
