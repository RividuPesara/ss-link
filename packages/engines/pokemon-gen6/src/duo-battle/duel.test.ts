import type { DuoPacket } from '@ss-link/family-pokemon';
import { beforeEach, describe, expect, test } from 'vitest';
import { FakeDuo, mon } from '../test/fake-duo';
import { PATIENCE, PHASE, PLACES, SETUP } from './program';
import { OURS, syncPacket } from './wire';

let a: FakeDuo;
let b: FakeDuo;
let flying: DuoPacket[];

/** Los dos juegos avanzan a la vez; lo que manda cada uno llega a los dos, en el mismo orden, en el siguiente fotograma. */
const run = (frames: number) => {
  for (let i = 0; i < frames; i++) {
    const now = flying;
    flying = [...a.frame(now), ...b.frame(now)];
  }
};
const ready = async (game: FakeDuo) => {
  game.duel.expect(true);
  for (let i = 0; i < 8; i++) await Promise.resolve();
  for (let i = 0; i < 8; i++) game.frame();
};
/** B acepta el reto de A y los dos llegan al combate. */
const together = (first: number, second?: number, options?: Parameters<FakeDuo['challenge']>[2]) => {
  a.challenge(first, second, options);
  run(2);
  b.duel.join(a.duel.challenge()!);
  a.duel.fightTogether();
  run(60);
};

beforeEach(async () => {
  flying = [];
  a = new FakeDuo([mon({ pid: 1, level: 10 }), mon({ pid: 2, level: 5 })]);
  b = new FakeDuo([mon({ pid: 3, level: 8 })]);
  await Promise.all([ready(a), ready(b)]);
});

describe('un entrenador reta', () => {
  test('el combate espera, con quién es, y a solas sigue', () => {
    expect(a.duel.available()).toBe(true);
    a.challenge(3, 4);
    a.frame();
    expect([a.duel.phase(), a.duel.challenge()]).toEqual(['challenged', { trainers: [3, 4], names: ['T3', 'T4'] }]);
    a.duel.fightAlone();
    for (let i = 0; i < 3; i++) a.frame();
    expect([a.duel.phase(), a.setupByte(SETUP.linked)]).toEqual(['busy', 0]);
    a.endBattle(1);
    for (let i = 0; i < 6; i++) a.frame();
    expect([a.duel.phase(), a.paid, a.duel.outcome()]).toEqual(['idle', [500], null]);
  });

  test.each([['triples y rotatorios', { rule: 2 }], ['de los que se pueden perder', { canLose: 1 }], ['con esa marca', { marks: 0x100 }], ['que no son de entrenador', { foe: 0 }]])('a solas: %s', (_, options) => {
    a.challenge(3, 4, options);
    for (let i = 0; i < 4; i++) a.frame();
    expect([a.duel.challenge(), a.duel.phase()]).toEqual([null, 'busy']);
  });

  test('sin pareja, o sin nadie que pueda luchar, no se retiene', () => {
    a.duel.expect(false);
    a.frame();
    a.challenge(3);
    a.frame();
    expect(a.duel.phase()).not.toBe('challenged');
    b.party([mon({ pid: 1, level: 5, hp: 0 }), mon({ pid: 2, level: 5, egg: true })]);
    b.now += 1000;
    b.frame();
    expect([b.box('armed'), b.duel.available()]).toEqual([0, expect.objectContaining({ reason: expect.any(String) })]);
  });

  test('si la app deja de contestar, el juego sigue solo', () => {
    a.challenge(3);
    a.frame();
    for (let i = 0; i <= PATIENCE + 3; i++) a.tick();
    expect(a.box('phase')).toBe(PHASE.idle);
    a.endBattle(1);
    for (let i = 0; i < 4; i++) a.tick();
    expect(a.paid).toEqual([500]);
  });
});

describe('juntos', () => {
  test('cada juego hace el mismo combate, desde su puesto, con el escenario y la música del retado', () => {
    together(3, 4);
    expect([a.duel.phase(), b.duel.phase()]).toEqual(['fighting', 'fighting']);
    expect([a, b].map((g) => [SETUP.rule, SETUP.linked, SETUP.mode, SETUP.seat].map(g.setupByte))).toEqual([[1, 1, 2, 0], [1, 1, 2, 2]]);
    // El compañero también manda un saludo, vacío: el que cuenta es el del otro.
    const scene = Array.from({ length: 24 }, (_, i) => i + 1);
    for (const g of [a, b]) expect(Array.from({ length: 24 }, (_, i) => g.setupByte(SETUP.scene + i))).toEqual(scene);
    for (const g of [a, b]) expect([1, 3].map((seat) => g.side(seat).map((m) => m.level))).toEqual([[9, 9], [8, 8]]);
  });

  test('se esperan, y a los dos les llega lo de los dos en el mismo orden', () => {
    together(3, 4);
    expect(a.heard.map(([from]) => from)).toEqual([0, 1]);
    expect(b.heard).toEqual(a.heard);
  });

  test('un punto vale en cuanto han llegado los dos, aunque en el mismo mensaje venga ya el siguiente', () => {
    together(3, 4);
    const reached = (...packets: DuoPacket[]) => (b.duel.exchange(packets), b.box('reached'));
    expect([reached(syncPacket(0, 2)), reached(syncPacket(1, 2), syncPacket(0, 3)), reached(syncPacket(1, 3))]).toEqual([1, 2, 3]);
  });

  test('al ganar, cada uno cobra y se queda con lo suyo', () => {
    together(3, 4);
    a.endBattle(1, [mon({ pid: 1, level: 11, exp: 1400 }), mon({ pid: 2, level: 5 })]);
    b.endBattle(1, [mon({ pid: 3, level: 8, exp: 600 })]);
    run(20);
    expect(a.duel.outcome()).toEqual({ result: 'won', trainers: [3, 4], names: ['T3', 'T4'], prize: 500, levels: [{ name: 'Fénix', level: 11 }], exp: [{ name: 'Fénix', exp: 400, level: 11 }] });
    expect(b.duel.outcome()).toMatchObject({ result: 'won', prize: 500, levels: [], exp: [{ exp: 88 }] });
    expect([a.paid, b.paid, a.team()[0].level]).toEqual([[500], [500], 11]);
    expect([a.duel.phase(), b.duel.phase(), a.clean(), b.clean()]).toEqual(['idle', 'idle', true, true]);
  });

  test('nadie cobra hasta que los dos saben cómo ha acabado', () => {
    together(3, 4);
    b.endBattle(1);
    run(20);
    expect([b.paid, b.duel.phase()]).toEqual([[], 'fighting']);
    a.endBattle(0);
    run(20);
    // El juego del compañero creía haber ganado: pierde lo que toca a su más fuerte sin medallas, y va a curarse.
    expect([a.paid, b.paid, a.wentHome, b.wentHome]).toEqual([[-80], [-64], 1, 1]);
    expect([a, b].map((g) => g.duel.outcome())).toMatchObject([{ result: 'lost', prize: 0 }, { result: 'lost', prize: 0 }]);
  });

  test('al perder en una escena, es su guion quien lleva a curarse', () => {
    together(3, 4, { script: 0x0a90_0000 });
    a.endBattle(0);
    b.endBattle(0);
    run(20);
    expect([a.wentHome, b.wentHome]).toEqual([0, 1]);
  });

  test('si se gana sin nadie en pie, el primero que no es un huevo vuelve con 1 PS', () => {
    together(3, 4);
    a.endBattle(1, [mon({ pid: 9, level: 1, hp: 5, egg: true }), mon({ pid: 1, level: 10, hp: 0 }), mon({ pid: 2, level: 5, hp: 0 })]);
    b.endBattle(1);
    run(20);
    expect(a.team().map((m) => m.hp)).toEqual([5, 1, 0]);
  });
});

describe('contra un entrenador solo', () => {
  test('los dos puestos de enfrente son suyos, con su equipo entero; quien decide, además, mueve los dos', () => {
    together(2);
    for (const g of [a, b]) expect([g.side(1).map((m) => m.level), g.side(3)]).toEqual([[11, 12, 13], []]);
    const changed = (g: FakeDuo) => (['seats', 'mover', 'other', 'moves'] as const).map((piece) => [0xe3a03001, 0xe3a08002, 0xea000017, 0xe1a0300b].includes(g.battleWord(piece)));
    expect([changed(a), changed(b)]).toEqual([[true, true, true, true], [true, false, false, false]]);
    expect(a.heard).toHaveLength(2);
  });

  test('si solo lleva un Pokémon, se le presta otro parecido', () => {
    together(1);
    for (const g of [a, b]) expect([g.side(1).map((m) => m.species), g.side(3)]).toEqual([[504, 519], []]);
  });
});

describe('si el otro se va', () => {
  test('a mitad: el retado vuelve a tener su combate y lo pelea a solas; el compañero, a su mapa', () => {
    together(3, 4);
    a.duel.partnerGone();
    b.duel.partnerGone();
    expect([a, b].map((g) => g.duel.outcome()?.result)).toEqual(['void', 'void']);
    for (let i = 0; i < 4; i++) [a, b].forEach((g) => g.frame());
    expect([a.duel.phase(), a.setupByte(SETUP.linked), a.clean()]).toEqual(['busy', 0, true]);
    expect([b.duel.phase(), b.currentEvent, b.clean(), b.team().map((m) => m.pid)]).toEqual(['idle', 0, true, [3]]);
    a.endBattle(1);
    for (let i = 0; i < 6; i++) a.frame();
    expect(a.paid).toEqual([500]);
  });

  test('con el combate ya decidido no cambia nada', () => {
    together(3, 4);
    a.endBattle(1);
    for (let i = 0; i < 40 && a.box('settled') === 0; i++) a.frame();
    a.duel.partnerGone();
    for (let i = 0; i < 20; i++) a.frame();
    expect(a.duel.outcome()).toMatchObject({ result: 'won', prize: 500 });
  });

  test('si nunca llega a saludar, el retado no espera siempre', () => {
    a.challenge(3, 4);
    a.frame();
    a.duel.fightTogether();
    a.frame();
    a.now += 61_000;
    a.frame();
    expect(a.duel.outcome()).toMatchObject({ result: 'void' });
  });

  test('lo que manda y no es del juego no llega: se deja de jugar con él', () => {
    together(3, 4);
    a.frame([{ from: 1, type: 0x99, data: new Uint8Array(3) }]);
    expect(a.duel.outcome()).toMatchObject({ result: 'void' });
  });

  test.each([['un paquete que no se entiende', [20, 0xff, 9, 4]], ['más de lo que cabe', [0x20000]]])('si en lo que manda el juego hay %s, no se espera para siempre', (_, queue) => {
    together(3, 4);
    const [used, ...packet] = queue;
    a.w32(PLACES.out, used);
    packet.forEach((v, i) => a.w32(PLACES.out + 16 + i * 4, v));
    a.duel.exchange([]);
    expect(a.duel.outcome()).toMatchObject({ result: 'void' });
  });

  test('con un DllBattle que no se conoce, tampoco', () => {
    for (const g of [a, b]) g.otherBattle();
    together(2);
    expect([a, b].map((g) => g.duel.outcome()?.result)).toEqual(['void', 'void']);
  });

  test('sin poder volver atrás, no se empieza', () => {
    a.canCheckpoint = false;
    together(3, 4);
    expect([a.duel.outcome()?.result, a.setupByte(SETUP.linked)]).toEqual(['void', 0]);
  });
});

describe('quien se une', () => {
  test('desde que acepta no se le retiene otro combate, aunque le reten en ese mismo fotograma', () => {
    b.duel.join({ trainers: [3, 4], names: [] });
    b.challenge(2);
    b.frame();
    expect(b.box('phase')).toBe(PHASE.idle);
  });

  test('no entra con un entrenador que no existe', () => {
    for (const trainers of [[], [99], [0], [3, 4, 5]]) {
      b.duel.join({ trainers, names: [] });
      expect(b.duel.phase()).toBe('idle');
    }
  });

  test('espera a que su mapa quede libre, y puede arrepentirse', () => {
    b.event(true);
    b.duel.join({ trainers: [3, 4], names: [] });
    for (let i = 0; i < 10; i++) b.frame();
    expect(b.duel.phase()).toBe('joining');
    b.duel.cancel();
    expect([b.duel.phase(), b.duel.outcome()?.result]).toEqual(['idle', 'void']);
  });
});

describe('un estado guardado', () => {
  test('de antes de tener nuestra memoria: el combate no vale, y se vuelve a pedir', async () => {
    const other = new FakeDuo([mon({ pid: 1, level: 10 })]);
    const before = other.memory.checkpoint()!;
    await ready(other);
    other.challenge(3);
    other.frame();
    other.duel.fightTogether();
    other.frame();
    before.back();
    for (let i = 0; i < 10; i++) other.frame();
    // El compañero saluda cuando el combate retenido ya no está: no se toca lo que haya ahora en su sitio.
    other.frame([{ from: 1, type: OURS.hello, data: new Uint8Array(24) }]);
    for (let i = 0; i < 10; i++) other.frame();
    expect([other.duel.outcome()?.result, other.setupByte(SETUP.linked), other.clean()]).toEqual(['void', 0, true]);
  });

  test('de mitad de un combate en pareja que ya no se lleva: se devuelven las funciones del juego', async () => {
    together(3, 4);
    const back = a.memory.checkpoint()!;
    a.duel.partnerGone();
    for (let i = 0; i < 4; i++) a.frame();
    back.back();
    expect(a.clean()).toBe(false);
    a.endBattle(1);
    for (let i = 0; i < 6; i++) a.frame();
    expect([a.clean(), a.box('phase')]).toEqual([true, PHASE.idle]);
  });
});
