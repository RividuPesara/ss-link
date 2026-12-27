import { CapabilityRegistry, type CoreEvents, EventBus, isUnavailable, type Locale, MEMORY, PortRegistry, type SessionContext, WIDE_VIEW } from '@ss-link/core';
import { BATTLE, OVERWORLD, PARTY, POKEDEX, type Pokedex, POSITION, STORY } from '@ss-link/family-pokemon';
import { rawPk6 } from '@ss-link/family-pokemon/testing';
import { describe, expect, test } from 'vitest';
import { gen6Engine } from './index';
import { FakeGame } from './test/fake-game';
import { loadVersions, parseVersions } from './versions';

const Y = '530b51e972e52adccde5b33943897bbeece74a80';
const X = '1b83db12df1dde35922719a59b30bd58c75e1e65';
const rom = (sha1: string, gameCode: string, systemId = '3ds') => ({ sha1, header: { title: 'Pokémon', gameCode }, systemId });
const GAMES: [string, string, string][] = [['y', 'EK2A', Y], ['x', 'EKJA', X]];

describe('identificación (ADR 0008)', () => {
  test.each(GAMES)('%s por huella, por código y por prefijo', (gameId, code, sha1) => {
    expect(gen6Engine.identify(rom(sha1, code))).toMatchObject({ engineId: 'pokemon-gen6', gameId, level: 'exact', versionId: `${gameId}-eu` });
    expect(gen6Engine.identify(rom('0', code))).toMatchObject({ gameId, level: 'code', versionId: `${gameId}-eu`, label: expect.stringContaining('(no verificada)') });
    expect(gen6Engine.identify(rom('0', `${code.slice(0, 3)}Z`))).toMatchObject({ gameId, level: 'prefix', versionId: null });
  });

  test('ni otro juego de 3DS ni uno de DS con ese código', () => {
    expect(gen6Engine.identify(rom('0', 'ECRA'))).toBeNull(); // Rubí Omega
    expect(gen6Engine.identify(rom('0', 'EK2A', 'nds'))).toBeNull();
  });

  test('cada juego se anuncia con su carátula (ADR 0062)', () => {
    expect(gen6Engine.games.map((g) => g.id)).toEqual(['x', 'y']);
    for (const g of gen6Engine.games) expect(g.coverUrl).toMatch(/^https:\/\/.*\.png$/);
  });

  test('una dirección mal escrita en los datos de una versión no pasa', () => {
    const { gameId, gameCode } = loadVersions()[0];
    const raw = { id: 'v', label: 'V', sha1: 'ABC', gameId, gameCode, gamePointer: '0x1', modulesPointer: '0x2', gameDataClass: '0x3', pokemonClass: '0x4', characterClass: '0x5' };
    expect(parseVersions([raw])[0]).toMatchObject({ sha1: 'abc', gamePointer: 1 });
    expect(() => parseVersions([{ ...raw, modulesPointer: '' }])).toThrow(/modulesPointer/);
    expect(() => parseVersions([{ ...raw, gameCode: 'AAAA' }])).toThrow(/gameId/);
  });
});

function open(game: FakeGame | null = new FakeGame(), identity = rom(Y, 'EK2A'), locale: Locale = 'es') {
  const match = gen6Engine.identify(identity)!;
  const capabilities = new CapabilityRegistry();
  const ports = new PortRegistry();
  if (game) ports.set(MEMORY, game.memory);
  const ctx: SessionContext = { locale, rom: identity, match, capabilities, ports, events: new EventBus<CoreEvents>(), memory: () => null };
  const active = gen6Engine.activate(ctx, match);
  const read = <T>(cap: { read(): T } | { unavailable: true; reason: string }) => ('read' in cap ? cap.read() : cap);
  return { party: () => read(capabilities.get(PARTY)), position: () => read(capabilities.get(POSITION)), capabilities, dispose: () => active.dispose() };
}
const absent = (reason: string) => ({ unavailable: true, reason: expect.stringContaining(reason) });
const hps = (party: ReturnType<ReturnType<typeof open>['party']>) => (isUnavailable(party) ? party.reason : party.mons.map((m) => [m.species, m.hp]));

describe('el equipo', () => {
  test.each(GAMES)('%s: se lee en vivo, cada Pokémon desde su sitio y en su orden', (_, code, sha1) => {
    const game = new FakeGame();
    game.party([rawPk6({ species: 653 }), rawPk6({ species: 263, key: 0x12777 })]);
    expect(open(game, rom(sha1, code)).party()).toMatchObject({ source: 'engine', mons: [{ generation: 6, species: 653, level: 5, hp: 18, maxHp: 20 }, { species: 263 }] });
    expect(game.whole).toBe(0);
  });

  test('sin Pokémon todavía, o con la partida sin cargar, no hay equipo', () => {
    const game = new FakeGame();
    game.count(0);
    expect(open(game).party()).toEqual(absent('Todavía no hay equipo'));
    game.reset();
    expect(open(game).party()).toEqual(absent('título'));
  });

  test('un Pokémon a medio descifrar se queda como en la lectura anterior; uno nuevo así no se enseña', () => {
    const game = new FakeGame();
    const [first, second] = [rawPk6({ species: 653 }), rawPk6({ species: 263, key: 0x12777 })];
    game.party([first, second]);
    const session = open(game);
    session.party();
    const half = second.slice();
    half[40] ^= 0xff;
    game.party([first, half]);
    for (let i = 0; i < 2; i++) expect(hps(session.party())).toEqual([[653, 18], [263, 18]]);
    expect(hps(open(game).party())).toEqual([[653, 18]]);
  });

  test('un huevo malo no se queda con los datos de antes', () => {
    const game = new FakeGame();
    const session = open(game);
    session.party();
    const bad = rawPk6();
    bad[4] = 1;
    bad[40] ^= 0xff;
    game.party([bad]);
    expect(session.party()).toEqual(absent('Todavía no hay equipo'));
  });

  test('con otro programa (la actualización 1.5) o una cantidad imposible, no se enseña nada', () => {
    const game = new FakeGame();
    game.count(7);
    expect(open(game).party()).toEqual(absent('versión'));
    game.count(1);
    game.otherProgram();
    expect(open(game).party()).toEqual(absent('versión'));
    expect(open(game).position()).toEqual(absent('versión'));
  });
});

describe('la posición', () => {
  test('el mapa y la casilla, en Kalos; la altura no se dice', () => {
    expect(open().position()).toEqual({ world: 'kalos', mapId: 259, x: 459, y: 467 });
  });

  test('entre dos casillas, la que se pisa; el mapa 0 es un pueblo', () => {
    const game = new FakeGame();
    game.place({ map: 0, x: 459.4, y: 466.6 });
    expect(open(game).position()).toMatchObject({ mapId: 0, x: 459, y: 467 });
  });

  test('en un combate y en las pantallas que quitan el mapa, la última; después, la nueva', () => {
    const game = new FakeGame();
    const { position } = open(game);
    const here = position();
    game.modules('DllBattle', 'DllBackGround');
    expect(position()).toEqual(here);
    game.modules('DllField');
    game.blankPlace();
    expect(position()).toEqual(here);
    game.noPlayer();
    expect(position()).toEqual(here);
    game.place({ map: 8, x: 460, y: 555 });
    expect(position()).toMatchObject({ mapId: 8, x: 460, y: 555 });
  });

  test('sin haber visto nunca el mapa, se dice', () => {
    const game = new FakeGame();
    game.modules('DllBattle');
    expect(open(game).position()).toEqual(absent('mapa'));
  });

  test.each(['DllTitle', 'DllStartMenu'])('en %s se olvida la última', (screen) => {
    const game = new FakeGame();
    const { position } = open(game);
    position();
    game.modules(screen);
    expect(position()).toEqual(absent('título'));
    game.modules('DllBattle');
    expect(position()).toEqual(absent('mapa'));
  });

  test('tras reiniciar la consola también', () => {
    const game = new FakeGame();
    const { position } = open(game);
    position();
    game.reset();
    expect(position()).toEqual(absent('título'));
  });

  test('una posición imposible no se enseña', () => {
    for (const x of [-3, 0x1_0000, 1e30, NaN, Infinity]) {
      const game = new FakeGame();
      game.place({ map: 8, x, y: 1 });
      expect(open(game).position(), String(x)).toMatchObject({ unavailable: true });
    }
  });

  test('una lista de piezas que da vueltas no cuelga la app', () => {
    const game = new FakeGame();
    game.modules('DllUno', 'DllDos');
    game.w32(0x006a_7000 + 0x88, 0x006a_5000);
    expect(open(game).position()).toMatchObject({ unavailable: true });
  });
});

describe('lo que aún no hay', () => {
  test('se dice, en el idioma de la app', () => {
    for (const key of [BATTLE, OVERWORLD, STORY, WIDE_VIEW]) {
      expect(open().capabilities.get<unknown>(key), key.id).toEqual(absent('Pokémon X e Y'));
      expect(open(undefined, undefined, 'en').capabilities.get<unknown>(key), key.id).toEqual(absent('Pokémon X and Y'));
    }
  });

  test('sin memoria o con una versión desconocida, tampoco equipo ni posición', () => {
    for (const session of [open(null), open(undefined, rom('0', 'EK2Z'))]) {
      expect(session.party()).toMatchObject({ unavailable: true });
      expect(session.position()).toMatchObject({ unavailable: true });
    }
  });

  test('al cerrar la sesión no deja nada puesto', () => {
    const session = open();
    session.dispose();
    expect(session.party()).toMatchObject({ unavailable: true });
  });
});

describe('Pokédex', () => {
  const at = 0x08c7a8d0;
  test.each(GAMES)('%s reúne las cuatro marcas de visto y los obtenidos en otras generaciones', (_, code, sha1) => {
    const game = new FakeGame();
    const dex = open(game, rom(sha1, code)).capabilities.get(POKEDEX) as Pokedex;
    game.put(at, new Uint8Array(0x6a0));
    expect(dex.seen()).toEqual(absent('versión'));
    game.w32(at, 0x2f120f17);
    game.put(at + 8, [1]);
    expect(dex.caught()).toEqual(absent('versión'));
    game.put(at + 0x68, [1]);
    game.put(at + 0xc8, [2]);
    game.put(at + 0x128, [4]);
    game.put(at + 0x188 + 90, [1]);
    game.put(at + 0x64c, [2]);
    expect(dex.caught()).toEqual(new Set([1, 2]));
    expect(dex.seen()).toEqual(new Set([1, 2, 3, 721]));
    game.put(at + 8 + 90, [1]);
    expect(dex.caught()).toEqual(new Set([1, 2, 721]));
    game.reset();
    expect(dex.seen()).toEqual(absent('título'));
    expect(game.whole).toBe(0);
  });
});
