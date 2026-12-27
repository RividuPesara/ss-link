import type { Unavailable } from '@ss-link/core';
import type { Actor } from '@ss-link/family-pokemon';
import { beforeEach, describe, expect, test } from 'vitest';
import { texts } from '../texts';
import { BLOCK, FakeMap } from '../test/fake-map';
import { loadVersions } from '../versions';
import { createOverworld, type MapSupport } from './overworld';

const [ROUTE2, SANTALUNE, OTHER_ROUTE, HOUSE] = [259, 8, 262, 54];
const AREAS: Record<number, number> = { [ROUTE2]: 2, [SANTALUNE]: 2, [OTHER_ROUTE]: 5 };
const support: MapSupport = { block: BLOCK, area: (map) => AREAS[map] ?? null };

let game: FakeMap;
let overworld: ReturnType<typeof createOverworld>;
let friends: Map<string, Actor>;
let seen: string[];

const start = (given: MapSupport | null | undefined = support) => {
  overworld = createOverworld({ memory: game.memory, region: 'main', version: loadVersions()[0], texts: texts.es }, () => given);
};
const run = (frames: number) => {
  for (let i = 0; i < frames; i++) {
    seen = overworld.show(friends);
    game.tick();
  }
};
const HEIGHT = 131; // 147 unidades, en dieciseisavos de casilla
const exact = (x: number, y: number) => ({ x: x * 16 + 8, y: y * 16 + 8, height: HEIGHT });
const actor = (x: number, y: number, change: Partial<Actor> = {}): Actor => ({
  world: 'kalos', mapId: ROUTE2, x, y, outdoors: true, area: 2, facing: 'down', look: 'girl', pace: 'walk', exact: exact(x, y), ...change,
});
const put = (change: Partial<Actor> = {}, frames = 8) => {
  const { x = 457, y = 467 } = change;
  friends = new Map([['ana', actor(x, y, change)]]);
  run(frames);
};
const centre = (x: number, z: number) => [x * 18 + 9, HEIGHT * 1.125, z * 18 + 9];

beforeEach(() => {
  game = new FakeMap();
  friends = new Map();
  start();
});

describe('self: cómo se te ve', () => {
  test('mapa, casilla, exteriores, hacia dónde miras, aspecto y altura', () => {
    expect(overworld.self()).toEqual({ world: 'kalos', mapId: ROUTE2, x: 459, y: 467, outdoors: true, area: 2, facing: 'down', look: 'boy', pace: 'walk', exact: exact(459, 467) });
    game.look(1);
    game.facing(2);
    expect(overworld.self()).toMatchObject({ look: 'girl', facing: 'left' });
  });

  test('en un interior, sin exteriores', () => {
    game.enter({ map: HOUSE, x: 9, y: 7 });
    const me = overworld.self();
    expect(me).toMatchObject({ mapId: HOUSE, outdoors: false });
    expect(me).not.toHaveProperty('area');
  });

  test('a pie, por casillas: a medio paso, el centro de la que pisa, para no mandar uno por fotograma', () => {
    game.at(459 * 18 + 12.5, 147, 467 * 18 + 9);
    expect(overworld.self()).toMatchObject({ x: 459, y: 467, exact: exact(459, 467) });
  });

  test('donde no hay casillas, o sobre ruedas, el sitio exacto', () => {
    game.at(459 * 18 + 12.5, 147, 467 * 18 + 4);
    expect(overworld.self()).toMatchObject({ x: 459, y: 467, exact: { x: 459 * 16 + 11, y: 467 * 16 + 3, height: HEIGHT } });
    game.form(2);
    game.at(459 * 18 + 12.5, 147, 467 * 18 + 9);
    expect(overworld.self()).toMatchObject({ pace: 'skate', exact: { x: 459 * 16 + 11, y: 467 * 16 + 8 } });
  });

  test('corriendo, hasta que vuelve a andar: al pararse, los demás aún tienen que verle llegar', () => {
    game.running(true);
    expect(overworld.self()).toMatchObject({ pace: 'run' });
    game.running(false);
    expect(overworld.self()).toMatchObject({ pace: 'run' });
    game.at(459 * 18 + 12.5, 147, 467 * 18 + 9);
    expect(overworld.self()).toMatchObject({ pace: 'walk' });
  });

  test('en bici y en patines; en lo que no se conoce, no se te dibuja', () => {
    for (const [form, pace] of [[1, 'bike'], [2, 'skate']] as const) {
      game.form(form);
      expect(overworld.self()).toMatchObject({ pace });
    }
    game.form(3);
    expect(overworld.self()).toBe('hidden');
  });

  test('con otro modelo un momento, sigue con el aspecto que tenía; sin haberlo visto nunca, no se te dibuja', () => {
    game.look(77);
    expect(overworld.self()).toBe('hidden');
    game.look(1);
    overworld.self();
    game.look(77);
    expect(overworld.self()).toMatchObject({ look: 'girl' });
  });

  test('sin mapa (un combate, el título, una puerta) está ausente', () => {
    game.noPlayer();
    expect(overworld.self()).toBe('away');
    game.enter({ map: ROUTE2, x: 1, y: 1 });
    game.modules();
    expect(overworld.self()).toBe('away');
    game.reset();
    expect(overworld.self()).toBe('away');
  });

  test('en otro programa, o con otra ROM, se dice que no se sabe leer, y no se toca nada', () => {
    start(null);
    expect((overworld.self() as Unavailable).reason).toBe(texts.es.cannotRead);
    start();
    game.otherProgram();
    put();
    expect((overworld.self() as Unavailable).reason).toBe(texts.es.cannotRead);
    expect(game.created).toBe(0);
  });

  test('mientras se lee la ROM, todavía no hay mapa', () => {
    overworld = createOverworld({ memory: game.memory, region: 'main', version: loadVersions()[0], texts: texts.es }, () => undefined);
    expect(overworld.self()).toBe('away');
    put();
    expect(game.created).toBe(0);
  });

  test('si el juego no tiene las funciones que se buscan, tampoco se puede', () => {
    game.w32(0x003d_45dc, 0);
    put();
    expect((overworld.self() as Unavailable).reason).toBe(texts.es.cannotRead);
    expect(game.friends).toEqual([]);
  });
});

describe('show: los amigos', () => {
  test('aparece donde está, con su aspecto, sin chocar y fuera de la partida desde que existe', () => {
    put();
    expect(game.friends).toMatchObject([{ id: 0x8000, zone: ROUTE2, model: 148, position: centre(457, 467), facing: 1, saved: false, collides: false }]);
    expect(seen).toEqual(['ana']);
    put({ look: 'boy' });
    expect(game.friends).toMatchObject([{ model: 147 }]);
  });

  test('sin nadie a quien enseñar, no se cambia nada del juego', () => {
    const before = game.bytes(0x0053_b000, 0x1000);
    run(5);
    expect(game.bytes(0x0053_b000, 0x1000)).toEqual(before);
    expect(game.memory.read('main', { address: 0x0f00_0000, length: 4 })).toBeNull();
  });

  test('anda una casilla a paso constante, mirando hacia donde va, y se para', () => {
    put();
    friends = new Map([['ana', actor(458, 467, { facing: 'right' })]]);
    run(7);
    const [{ position: [x] , facing, action }] = game.friends;
    expect(x).toBeGreaterThan(457 * 18 + 9 + 6);
    expect(x).toBeLessThan(458 * 18 + 9 - 6);
    expect({ facing, action }).toEqual({ facing: 3, action: 26 });
    expect(game.animated.at(-1)).toEqual([26, 2]); // a la animación, la dirección se le dice al revés
    run(30);
    expect(game.friends).toMatchObject([{ position: centre(458, 467), facing: 3, action: 1 }]); // con la 0 se queda a medio paso
    expect(game.created).toBe(1);
  });

  test('al andar, la animación se repite al acabar; quieto, no se le pide nada más', () => {
    put();
    friends = new Map([['ana', actor(459, 467)]]);
    run(4);
    const first = game.animated.length;
    game.finish();
    run(1);
    expect(game.animated).toHaveLength(first + 1);
    run(40);
    const [animated, placed] = [game.animated.length, game.placed];
    run(10);
    expect([game.animated.length, game.placed]).toEqual([animated, placed]);
  });

  test('al cambiar de casilla, el juego mira el suelo de la nueva: en la hierba alta no hay sombra', () => {
    put();
    put({ x: 459 }, 60);
    expect(game.friends).toMatchObject([{ tile: [459, 467], ground: [459, 467] }]);
    expect(game.shaded).toBe(2); // una por casilla, no por fotograma
  });

  test.each([['run', 27], ['skate', 27], ['bike', 27], ['ride', 27]] as const)('con paso `%s`, corre', (pace, action) => {
    put();
    friends = new Map([['ana', actor(459, 467, { pace })]]);
    run(3);
    expect(game.friends[0].action).toBe(action);
  });

  test('a muchas casillas aparece allí de golpe, siendo el mismo; y se quita en cuanto se va', () => {
    put();
    put({ x: 440 }, 3);
    expect(game.friends).toMatchObject([{ position: centre(440, 467) }]);
    expect(game.created).toBe(1);
    friends.clear();
    run(3);
    expect([game.friends, seen]).toEqual([[], []]);
    expect(game.characters).toHaveLength(2); // los del juego, ni tocarlos
  });

  test('se ve a quien está en otra zona de los mismos exteriores, si está cerca', () => {
    put({ mapId: SANTALUNE, x: 465 });
    expect(game.friends).toMatchObject([{ position: centre(465, 467) }]);
  });

  test.each([
    ['en otros exteriores con las mismas coordenadas', { mapId: OTHER_ROUTE, area: 5 }],
    ['en otra zona, pero lejos', { mapId: SANTALUNE, x: 500 }],
    ['en una casa', { mapId: HOUSE, outdoors: false, area: undefined }],
    ['en otro mundo', { world: 'unova' }],
    ['haciendo Surf', { pace: 'surf' }],
    ['a una distancia absurda', { x: 60000 }],
  ] satisfies [string, Partial<Actor>][])('no se ve a quien está %s', (_, change) => {
    put(change);
    expect(game.friends).toEqual([]);
  });

  test('sin sitio exacto, en su casilla y a tu altura', () => {
    put({ exact: undefined });
    expect(game.friends).toMatchObject([{ position: [457 * 18 + 9, 147, 467 * 18 + 9] }]);
  });

  test('caben siete, cada uno el suyo; el octavo, no', () => {
    friends = new Map(Array.from({ length: 8 }, (_, i) => [`p${i}`, actor(450 + i, 470)]));
    run(40);
    expect(game.friends.map((f) => f.position[0]).sort()).toEqual(Array.from({ length: 7 }, (_, i) => (450 + i) * 18 + 9).sort());
    expect(new Set(game.friends.map((f) => f.id)).size).toBe(7);
    friends.delete('p2');
    run(40);
    expect(game.friends.map((f) => f.position[0])).toContain(457 * 18 + 9);
  });

  test('deja siempre seis huecos al juego', () => {
    game.enter({ map: ROUTE2, x: 459, y: 467 }, 24); // con el jugador, 25 de 32
    friends = new Map(Array.from({ length: 4 }, (_, i) => [`p${i}`, actor(450 + i, 470)]));
    run(200);
    expect(game.friends).toHaveLength(1);
  });

  test('sin memoria libre para otro modelo no se crea; en cuanto la hay, sí', () => {
    game.heaps(100_000, 700_000);
    put({}, 100);
    expect(game.created).toBe(0);
    game.heaps(900_000, 100_000);
    run(100);
    expect(game.created).toBe(0);
    game.heaps(900_000, 700_000);
    run(100);
    expect(game.created).toBe(1);
  });

  test('no se crea a nadie mientras el jugador no puede moverse; a los que ya están se les sigue moviendo', () => {
    game.event(true);
    put({}, 20);
    expect(game.created).toBe(0);
    game.event(false);
    run(8);
    game.event(true);
    put({ x: 458 }, 30);
    expect(game.friends).toMatchObject([{ position: centre(458, 467) }]);
  });

  test('mientras el juego carga su modelo no se le mueve ni cuenta como visto', () => {
    game.slowModels = true;
    put({}, 20);
    expect([game.created, game.placed, seen]).toEqual([1, 0, []]);
    game.modelsReady();
    run(3);
    expect(seen).toEqual(['ana']);
  });

  test('al pasar andando a otra zona siguen donde estaban', () => {
    put();
    game.cross({ map: SANTALUNE, x: 459, y: 460 });
    run(8);
    expect([game.created, game.friends.length, seen]).toEqual([1, 1, ['ana']]);
  });

  test('a quien queda fuera de la pantalla no se le toca', () => {
    put();
    for (let i = 0; i < 10; i++) {
      game.cull();
      run(20);
    }
    expect([game.created, seen]).toEqual([1, ['ana']]);
  });

  test('por una puerta el juego los quita a todos: vuelven', () => {
    put();
    game.enter({ map: SANTALUNE, x: 459, y: 460 });
    run(8);
    expect(game.friends).toMatchObject([{ zone: SANTALUNE, position: centre(457, 467) }]);
    expect(game.friends).toHaveLength(1);
  });

  test('al volver de un combate el juego los conserva, pero no carga sus modelos: se hacen de nuevo', () => {
    put();
    game.modules();
    run(3);
    expect(seen).toEqual([]);
    game.modules('DllField');
    game.undress();
    run(1);
    expect(seen).toEqual([]); // está, pero no se ve
    run(8);
    expect([game.created, game.friends.length, seen]).toEqual([2, 1, ['ana']]);
    expect(game.friends[0].drawn).toBe(true);
  });

  test('al recién creado se le da un rato para que llegue su modelo', () => {
    put({}, 3);
    game.undress();
    run(20);
    expect([game.created, seen]).toEqual([1, []]);
    run(100);
    expect([game.created, seen]).toEqual([2, ['ana']]);
  });

  test('uno nuestro que entraría en la partida se quita, y vuelve con su marca', () => {
    put();
    game.w32(game.friends[0].at + 8, 0);
    run(8);
    expect(game.friends).toMatchObject([{ saved: false }]);
    expect(game.created).toBe(2);
  });

  test('un estado guardado que los tiene dentro se limpia, aunque la app acabe de abrirse', () => {
    put();
    const back = game.save();
    friends.clear();
    run(5);
    back();
    start();
    run(5);
    expect(game.friends).toEqual([]);
  });

  test('al volver a un estado de antes, se pide otra vez la memoria y aparece', () => {
    const back = game.save();
    put();
    back();
    run(10);
    expect(game.friends).toHaveLength(1);
    expect(seen).toEqual(['ana']);
  });
});

describe('where: dónde sale cada uno en la pantalla', () => {
  test('tú y los amigos que se ven, encima de la cabeza', () => {
    put();
    const { self, friends: spots } = overworld.where();
    expect(self).toMatchObject({ screen: 0 });
    expect(spots.get('ana')!.x - self!.x).toBeCloseTo(-3.6);
    expect([...spots.keys()]).toEqual(['ana']);
  });

  test('sin mapa, nadie', () => {
    put();
    game.noPlayer();
    expect(overworld.where()).toEqual({ self: null, friends: new Map() });
  });
});
