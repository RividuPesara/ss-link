// Uno de los dos juegos de xy-link-battle.ts, en su propio proceso (ADR 0005). Mete en el juego el conector del combate por
// conexión y obedece al coordinador. Es un prototipo de investigación (docs/research/xy-combates.md): las direcciones son las
// de las ROMs europeas 1.0, iguales en X y en Y, y el motor las buscará por su huella.
import { isUnavailable, type Memory } from '@ss-link/core';
import { EXP_SHARE, REPEL } from '@ss-link/family-pokemon';
import { ArmFinder, assemble, controlMemory, GameCaller, loadedModules, moduleSegment, OwnMemory, programTails } from '@ss-link/system-3ds';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { program } from '../../packages/engines/pokemon-gen6/src/game';
import { loadVersions } from '../../packages/engines/pokemon-gen6/src/versions';
import { editTeamXY, fillTeamXY, progressXY, scenesXY } from '../engines';
import { inputState } from '../headless/input';
import { png } from '../headless/png';
import { closeGame, play } from '../n3ds/play';

/** Las funciones de la conexión que usa DllBattle (`gflnet_NetGame.c`), y las que miran si se ha cortado. */
const NET = {
  send: 0x408240, sendTo: 0x408324, receive: 0x408348, receiveAny: 0x40809c, wait: 0x407c9c, waited: 0x407c4c,
  begin: 0x407a0c, ready: 0x407dd8, count: 0x4082b8, close: 0x408830, create: 0x408b08, myId: 0x408850, busy: 0x4088b4,
  sendScreen: 0x408a3c, receiveScreen: 0x4088c4, brokenA: 0x3fceb4, brokenB: 0x12be30,
} as const;
/** Lo que se le pide al juego al preparar el combate. */
const GAME = {
  trainerEvent: 0x3bc1e0, heap: 0x12b284, reserve: 0x122920, reserveRaw: 0x1228ec, release: 0x2ff520, newParty: 0x11294c, newProfile: 0x436c10, emptySetup: 0x1ccd7c, againstTwo: 0x1cd0b4,
} as const;
/** Dónde empieza el código de una pieza en su archivo. */
const CRO_CODE = 0x180;
const CLEAR_MON = 0x39bb18;
const EVENT = { step: 0x18, setup: 0x2c } as const;
/** Un paso que el evento no tiene: ni hace nada ni acaba. */
const HELD = 100;
const BASE = 0x0f10_0000;
const [BOX, RED, VTABLE, CODE, DATA, OUT, IN] = [0x10, 0x100, 0x700, 0x800, 0x1800, 0x2000, 0x12000].map((at) => BASE + at);
const QUEUE = 0x10000;
const SIZE = 0x22000;
const box = { asked: 0, synced: 4, broken: 8, id: 12, screen: 16 };

const SOURCE = `
send:
  push {r4-r7, lr}
  mov r12, #0xff
  b queue
send_to:
  push {r4-r7, lr}
  ldr r12, [sp, #20]
queue:
  ldr r4, =out
  ldr r5, [r4]
  add r6, r4, r5
  add r6, r6, #16
  str r12, [r6]
  str r3, [r6, #4]
  str r2, [r6, #8]
  mov r0, #0
  str r0, [r6, #12]
  add r6, r6, #16
  mov r7, #0
copy_out:
  cmp r7, r2
  bhs copied_out
  ldrb r0, [r1, r7]
  strb r0, [r6, r7]
  add r7, r7, #1
  b copy_out
copied_out:
  add r2, r2, #19
  bic r2, r2, #3
  add r5, r5, r2
  str r5, [r4]
  mov r0, #1
  pop {r4-r7, pc}
receive_any:
  push {r4-r9, lr}
  mvn r8, #0
  b scan
receive:
  push {r4-r9, lr}
  ldr r8, [sp, #28]
scan:
  ldr r9, [sp, #32]
  ldr r4, =in
  ldr r5, [r4]
  add r4, r4, #16
  add r5, r4, r5
next:
  cmp r4, r5
  movhs r0, #0
  pophs {r4-r9, pc}
  ldr r6, [r4, #8]
  ldr r0, [r4, #12]
  cmp r0, #0
  bne skip
  cmn r8, #1
  beq found
  ldr r0, [r4, #4]
  cmp r0, r8
  beq found
skip:
  add r6, r6, #19
  bic r6, r6, #3
  add r4, r4, r6
  b next
found:
  mov r0, #1
  str r0, [r4, #12]
  ldr r0, [r4]
  str r0, [r1]
  cmp r9, #0
  strhne r6, [r9]
  cmn r8, #1
  bne take
  ldr r0, [sp, #28]
  ldr r1, [r4, #4]
  strb r1, [r0]
take:
  add r4, r4, #16
  mov r7, #0
copy_in:
  cmp r7, r6
  movhs r0, #1
  pophs {r4-r9, pc}
  ldrb r0, [r4, r7]
  strb r0, [r2, r7]
  add r7, r7, #1
  b copy_in
wait:
  ldr r2, =box
  str r1, [r2, #asked]
  bx lr
waited:
  ldr r2, =box
  ldr r0, [r2, #synced]
  cmp r0, r1
  moveq r0, #1
  movne r0, #0
  bx lr
broken_now:
  ldr r0, =box
  ldr r0, [r0, #broken]
  bx lr
my_id:
  ldr r0, =box
  ldr r0, [r0, #id]
  bx lr
zero:
  mov r0, #0
  bx lr
one:
  mov r0, #1
  bx lr
two:
  mov r0, #2
  bx lr
screen_net:
  ldr r2, =box
  ldr r3, [r2, #screen]
  add r3, r3, #1
  str r3, [r2, #screen]
  ldr r1, =vtable
  str r1, [r0]
  bx lr
; (gestor del juego, datos del guion): el evento de un combate contra entrenadores, ya retenido.
start:
  push {r4, lr}
  ldr r12, =trainerEvent
  blx r12
  mov r1, #${HELD}
  str r1, [r0, #${EVENT.step}]
  pop {r4, pc}
; (evento, gestor, entrenador, otro): vuelve a hacer su preparación, contra dos y en doble, con el sitio, la música y las marcas que tenía.
pair:
  push {r4-r10, lr}
  sub sp, sp, #48
  mov r4, r0
  mov r5, r1
  mov r6, r2
  mov r7, r3
  add r8, r4, #${EVENT.setup}
  ldr r0, [r8, #44]
  str r0, [sp, #16]
  ldr r0, [r8, #48]
  str r0, [sp, #20]
  ldr r0, [r8, #52]
  str r0, [sp, #24]
  ldr r0, [r8, #56]
  str r0, [sp, #28]
  ldr r0, [r8, #60]
  str r0, [sp, #32]
  ldr r0, [r8, #64]
  str r0, [sp, #36]
  ldr r9, [r8, #0xa8]
  ldr r10, [r8, #0xac]
  mov r0, r8
  ldr r12, =emptySetup
  blx r12
  mov r0, #8
  ldr r12, =heap
  blx r12
  str r0, [sp, #8]
  mov r0, #1
  str r0, [sp, #4]
  add r0, r4, #0x230
  str r0, [sp]
  mov r0, r8
  mov r1, r5
  mov r2, r6
  mov r3, r7
  ldr r12, =againstTwo
  blx r12
  ldr r0, [sp, #16]
  str r0, [r8, #44]
  ldr r0, [sp, #20]
  str r0, [r8, #48]
  ldr r0, [sp, #24]
  str r0, [r8, #52]
  ldr r0, [sp, #28]
  str r0, [r8, #56]
  ldr r0, [sp, #32]
  str r0, [r8, #60]
  ldr r0, [sp, #36]
  str r0, [r8, #64]
  str r9, [r8, #0xa8]
  str r10, [r8, #0xac]
  add sp, sp, #48
  pop {r4-r10, pc}
; (preparación, puesto): la de un jugador contra dos entrenadores pasa a ser la de dos consolas.
convert:
  push {r4-r6, lr}
  mov r4, r0
  mov r5, r1
  mov r0, #8
  ldr r12, =heap
  blx r12
  mov r6, r0
  mov r1, r6
  mov r0, #0x1c
  ldr r12, =reserve
  blx r12
  mov r1, r6
  ldr r12, =newParty
  blx r12
  str r0, [r4, #0x54]
  mov r1, r6
  mov r0, #0x180
  ldr r12, =reserve
  blx r12
  mov r1, r6
  ldr r12, =newProfile
  blx r12
  str r0, [r4, #0x64]
  ldr r0, [r4, #0x120]
  cmp r0, #0
  bne recorded
  mov r1, r6
  mov r0, #0xc00
  ldr r12, =reserveRaw
  blx r12
  str r0, [r4, #0x120]
recorded:
  ldr r0, =red
  str r0, [r4, #0x44]
  mov r0, #1
  strb r0, [r4, #1]
  strb r0, [r4, #0x48]
  mov r0, #2
  strb r0, [r4, #0x49]
  strb r5, [r4, #0x4a]
  pop {r4-r6, pc}`;

export type Order =
  | { op: 'boot'; team: { size: number; move: number; weak?: boolean; swap?: boolean } }
  | { op: 'install'; id: number; share?: number }
  | { op: 'start'; trainers: [number, number]; foes?: number; flags?: number }
  /** Va a un mapa y pisa la casilla de un guion, con la historia en ese momento, y espera a su combate, que se queda retenido. */
  | { op: 'scene'; map: number; tile: number; vars: [number, number][] }
  | { op: 'pair'; trainers: [number, number]; split: number }
  | { op: 'convert'; seat: number; kind: number }
  | { op: 'go'; step: number }
  | { op: 'step'; frames: number; keys?: string[]; packets?: string[]; synced?: number }
  | { op: 'read'; at: number; length: number }
  | { op: 'write'; at: number; hex: string }
  | { op: 'broken' }
  /** Los rivales del combate en marcha, a un PS. */
  | { op: 'weaken' }
  | { op: 'team' }
  | { op: 'save' }
  | { op: 'load' }
  | { op: 'shot'; name: string };
export interface Step {
  /** Lo que ha mandado: `[para quién][orden][tamaño][0]…`, en hexadecimal. */
  out: string[];
  asked: number;
  battling: boolean;
  /** El evento en marcha, y su paso. */
  event: number;
  eventStep: number;
  map: number;
  ms: number;
}

const [romPath, savPath, shots] = process.argv.slice(2);
const work = mkdtempSync(join(tmpdir(), 'sslink-xy-'));
process.on('exit', () => rmSync(work, { recursive: true, force: true }));
const hex = (b: Uint8Array) => Buffer.from(b).toString('hex');
const raw = (h: string) => new Uint8Array(Buffer.from(h, 'hex'));
const words = (...v: number[]) => new Uint8Array(Uint32Array.from(v.map((x) => x >>> 0)).buffer);
/** `ldr pc, [pc, #-4]` y la dirección: cabe hasta en las funciones de dos instrucciones. */
const jump = (to: number) => words(0xe51ff004, to);

async function main() {
  const version = loadVersions()[0];
  const { cap, onFrame, press, run, emu, image, party, position, rom } = await play(romPath, readFileSync(savPath), work);
  const memory: Memory = emu;
  const u32 = (at: number) => memory.read('main', { address: at, length: 4 })?.u32(at) ?? 0;
  const u8 = (at: number) => memory.read('main', { address: at, length: 1 })?.bytes(at, 1)?.[0] ?? 0;
  const put = (at: number, bytes: Uint8Array) => {
    if (!memory.write('main', at, bytes)) throw new Error(`No se puede escribir en ${at.toString(16)}`);
  };
  const holder = u32(version.gamePointer);
  const block = (await programTails(rom))!.code.from;
  const place = { site: version.loopSite, to: version.loopStep, block };
  const caller = new GameCaller(memory, 'main', place);
  let labels: Record<string, number> = {};
  let event = 0;
  /** El segundo entrenador no lleva a nadie: el primero mueve los dos puestos (solo en quien decide). */
  let bothSeats = false;
  let pending: string[] = [];
  let state: Uint8Array | null = null;

  const call = async (func: number, ...args: number[]) => {
    for (let i = 0; i < 60 && !caller.start({ func, args }); i++) await run(1);
    for (let i = 0; i < 60 && caller.running(); i++) await run(1);
    const result = caller.result();
    if (result === null) throw new Error(`El juego no ha hecho la llamada ${func.toString(16)}`);
    return result >>> 0;
  };
  /** Vacía los huecos de detrás: al mandar un equipo, el juego cuenta los que no están vacíos. */
  const shrink = async (party: number, size: number) => {
    for (let i = size; i < program.partySize; i++) await call(CLEAR_MON, u32(party + i * 4));
    put(party + program.partyCount, Uint8Array.of(Math.min(size, u8(party + program.partyCount))));
  };
  const modules = () => loadedModules(memory, 'main', version.modulesPointer);
  const current = () => {
    const field = modules().get(program.fieldModule);
    const data = field && moduleSegment(memory, 'main', field, 'data');
    const manager = data && u32(data.address + program.player.at + program.player.event);
    return manager ? u32(manager) : 0;
  };
  const team = () => party().map((m) => ({ species: m.species, level: m.level, hp: m.hp, exp: 0 }));
  const exps = () => {
    const all: number[] = [];
    editTeamXY(memory, (m) => void all.push(m.exp()));
    return all;
  };

  const obey = async (o: Order): Promise<unknown> => {
    switch (o.op) {
      case 'boot':
        fillTeamXY(memory, o.team.size);
        editTeamXY(memory, (mon) => {
          mon.strong(o.team.move);
          if (o.team.weak) mon.hurt();
        });
        {
          const party = u32(u32(holder + program.running) + program.party);
          // El del compañero empieza por el segundo, para distinguirlos.
          if (o.team.swap) put(party, words(u32(party + 4), u32(party)));
          await shrink(party, o.team.size);
        }
        await run(10);
        return { position: position(), team: team() };
      case 'install': {
        const exp = cap.get(EXP_SHARE);
        if (o.share !== undefined) onFrame(() => void (isUnavailable(exp) || exp.share(o.share!)));
        const reserve = controlMemory(new ArmFinder(memory.read('main', { address: program.start, length: block - program.start })!))!;
        const own = new OwnMemory(memory, 'main', place, { at: BASE, size: SIZE, func: reserve });
        for (let i = 0; i < 200 && !own.ready(); i++) await run(1);
        if (!own.ready()) throw new Error('La consola no da la memoria');
        const code = assemble(SOURCE, CODE, { ...box, ...GAME, box: BOX, red: RED, vtable: VTABLE, out: OUT, in: IN });
        if (CODE + code.bytes.length > DATA) throw new Error('No cabe el código');
        labels = code.labels;
        put(BOX, words(0, 0, 0, o.id, 0));
        put(VTABLE, words(...Array.from({ length: 16 }, () => GAME.release)));
        const to: Record<keyof typeof NET, string> = {
          send: 'send', sendTo: 'send_to', receive: 'receive', receiveAny: 'receive_any', wait: 'wait', waited: 'waited', begin: 'zero', ready: 'one', count: 'two',
          close: 'zero', create: 'screen_net', myId: 'my_id', busy: 'zero', sendScreen: 'one', receiveScreen: 'zero', brokenA: 'broken_now', brokenB: 'zero',
        };
        const ok = memory.writeCode('main', [
          { address: CODE, bytes: code.bytes },
          ...Object.entries(NET).map(([name, address]) => ({ address, bytes: jump(labels[to[name as keyof typeof NET]]) })),
        ]);
        if (!ok) throw new Error('No se ha podido escribir el conector');
        return { code: code.bytes.length };
      }
      case 'start': {
        const data = new Uint8Array(0x14);
        const view = new DataView(data.buffer);
        view.setUint16(4, o.trainers[0], true);
        view.setUint16(6, o.trainers[1], true);
        view.setUint32(8, o.flags ?? 0, true);
        put(DATA, data);
        bothSeats = false;
        event = await call(labels.start, holder, DATA);
        for (const at of o.foes ? [0x50, 0x58] : []) await shrink(u32(event + EVENT.setup + at), o.foes!);
        return { event, setup: event + EVENT.setup };
      }
      case 'scene': {
        const [scenes, progress] = [scenesXY(memory), progressXY(memory)];
        const repel = cap.get(REPEL);
        const quiet = onFrame(() => void (isUnavailable(repel) || repel.apply('all')));
        const at = () => position() ?? { mapId: -1, x: 0, y: 0 };
        const held = async (buttons: string[], until: () => boolean, most: number) => {
          emu.setInput(inputState(buttons));
          for (let i = 0; i < most && !until(); i++) await run(1);
          emu.setInput(inputState([]));
        };
        // De la Ruta 2 a la tienda de Pueblo Acuarela, y su puerta lleva a donde se quiera (tools/story/xy-scenes.ts).
        await held(['DOWN', 'B'], () => at().mapId !== 259, 600);
        await held(['DOWN', 'B'], () => at().y >= 531, 400);
        await held(['RIGHT', 'B'], () => at().x >= 468, 200);
        await run(20);
        progress.put({ vars: o.vars });
        const from = at().mapId;
        if (!scenes.doorsTo(o.map)) throw new Error(`No hay puertas en ${JSON.stringify(at())}`);
        for (let i = 0; i < 6 && at().mapId === from; i++) {
          await held(['DOWN'], () => at().mapId !== from, 14);
          await held(['RIGHT'], () => at().mapId !== from, 20);
          await run(60);
        }
        if (at().mapId !== o.map) throw new Error(`No llega: ${JSON.stringify(at())}`);
        await run(200);
        // Todos los combates nacen ya retenidos: su primer paso es otro registro, que lleva una dirección.
        memory.writeCode('main', [{ address: 0x4f3828, bytes: words(0xe5803018) }]);
        for (const way of ['UP', 'LEFT', 'RIGHT', 'DOWN', 'UP']) {
          await held([way], () => false, 30);
          await run(20);
          if (scenes.busy()) break;
          if (!scenes.bringTile(o.tile)) throw new Error('No está la casilla');
          await press(way, 10, 20);
          await run(30);
          if (scenes.busy()) break;
        }
        const isBattle = (e: number) => e !== 0 && u32(e) === 0x59911c;
        const battle = () => (isBattle(current()) ? current() : 0);
        for (let i = 0; i < 200 && !battle(); i++) await press('A', 14, 2);
        quiet();
        event = battle();
        if (!event) throw new Error(`No empieza ningún combate: ${JSON.stringify(at())}, evento ${current().toString(16)}, ocupado ${scenes.busy()}`);
        const trainer = u32(event + EVENT.setup + 0x70);
        return { event, setup: event + EVENT.setup, trainer: hex(memory.read('main', { address: trainer, length: 0x38 })!.raw) };
      }
      case 'pair': {
        await call(labels.pair, event, holder, ...o.trainers);
        // Un entrenador solo: el primer lado lleva los de delante, y el segundo, los demás.
        const [first, second] = [0x50, 0x58].map((at) => u32(event + EVENT.setup + at));
        if (o.split) {
          const slots = Array.from({ length: program.partySize }, (_, i) => u32(second + i * 4));
          put(second, words(...slots.slice(o.split), ...slots.slice(0, o.split)));
          const count = u8(second + program.partyCount);
          await shrink(second, Math.max(0, count - o.split));
          bothSeats = count <= o.split;
          await shrink(first, o.split);
        }
        return null;
      }
      case 'convert':
        await call(labels.convert, event + EVENT.setup, o.seat);
        put(event + EVENT.setup, Uint8Array.of(o.kind));
        return null;
      case 'go': return put(event + EVENT.step, words(o.step));
      case 'broken': return put(BOX + box.broken, words(1));
      case 'step': {
        const began = performance.now();
        if (o.synced !== undefined) put(BOX + box.synced, words(o.synced));
        pending.push(...(o.packets ?? []));
        if (pending.length) {
          // Lo que el juego ya ha cogido se quita, y lo demás se queda delante.
          const used = u32(IN);
          const old = memory.read('main', { address: IN + 16, length: Math.max(4, used) })!.raw.slice();
          const view = new DataView(old!.buffer);
          const keep: string[] = [];
          for (let i = 0; i < used; ) {
            const size = 16 + ((view.getUint32(i + 8, true) + 3) & ~3);
            if (!view.getUint32(i + 12, true)) keep.push(hex(old.subarray(i, i + size)));
            i += size;
          }
          const all = raw([...keep, ...pending].join(''));
          if (all.length + 16 <= QUEUE) {
            put(IN + 16, all);
            put(IN, words(all.length));
            pending = [];
          }
        }
        emu.setInput(inputState(o.keys ?? []));
        const loaded = bothSeats && modules().get(program.battle.module);
        const code = loaded && moduleSegment(memory, 'main', loaded, 'code');
        if (code) {
          // La tabla de puestos da el cuarto sitio al participante 3, que no existe: con esto, al 1. Y quien decide crea al 1
          // para mover dos sitios, y al 3 no lo crea.
          const at = (offset: number) => code.address - CRO_CODE + offset;
          const seats = [[0x15080, 0xe3a03003, 0xe3a03001]];
          const foe = [[0x1849c, 0xe2880002, 0xe3a08002], [0x184a0, 0xe2008003, 0xe3a0a002], [0x18518, 0xe5941000, 0xea000017], [0x18584, 0xe1a0300a, 0xe1a0300b]];
          const pieces = u32(BOX + box.id) ? seats : [...seats, ...foe];
          if (pieces.some(([offset, game]) => u32(at(offset)) !== game)) throw new Error('DllBattle no es la que se espera');
          if (!memory.writeCode('main', pieces.map(([offset, , ours]) => ({ address: at(offset), bytes: words(ours) })))) throw new Error('No se ha podido cambiar DllBattle');
          bothSeats = false;
        }
        await run(o.frames);
        const used = u32(OUT);
        const out: string[] = [];
        if (used) {
          const all = memory.read('main', { address: OUT + 16, length: used })!.raw.slice();
          const view = new DataView(all!.buffer);
          for (let i = 0; i < used; ) {
            const size = 16 + ((view.getUint32(i + 8, true) + 3) & ~3);
            out.push(hex(all.subarray(i, i + size)));
            i += size;
          }
          put(OUT, words(0));
        }
        const now = current();
        return { out, asked: u32(BOX + box.asked), battling: modules().has(program.battle.module), event: now, eventStep: event ? u8(event + EVENT.step) : 0, map: position()?.mapId ?? -1, ms: performance.now() - began } satisfies Step;
      }
      case 'read': return hex(memory.read('main', { address: o.at, length: o.length })?.raw ?? new Uint8Array());
      case 'write': return put(o.at, raw(o.hex));
      case 'weaken': {
        const data = moduleSegment(memory, 'main', modules().get(program.battle.module)!, 'data')!.address;
        const layout = program.battle;
        const context = u32(data + layout.context);
        let any = false;
        for (const group of [1, 3]) {
          const slots = context + layout.slots + (group % 2) * layout.perSide + Math.floor(group / 2) * program.partySize * 4;
          for (let i = 0; i < program.partySize; i++) {
            const mon = u32(slots + i * 4);
            if (mon) any = memory.write('main', mon + layout.mon.hp, Uint8Array.of(1, 0));
          }
        }
        return any;
      }
      case 'team': return { team: team().map((m, i) => ({ ...m, exp: exps()[i] })), screen: u32(BOX + box.screen), money: u32(u32(u32(holder + program.running) + program.gameData) + program.story.blocks.misc.memory + 8) };
      case 'save': return void (state = emu.saveState());
      case 'load': return emu.loadState(state!);
      case 'shot': {
        await run(1);
        const frame = image();
        if (frame) png(join(shots, `${o.name}.png`), frame);
        return null;
      }
    }
  };
  process.on('message', ({ id, order }: { id: number; order: Order }) => {
    obey(order).then((result) => process.send!({ id, result: result ?? null }), (e: Error) => process.send!({ id, error: e.message }));
  });
  process.on('disconnect', () => (closeGame(), process.exit()));
  process.send!({ id: 0, result: { rom: romPath, holder, shots } });
}
void main().catch((e: Error) => process.send!({ id: 0, error: e.stack }));
