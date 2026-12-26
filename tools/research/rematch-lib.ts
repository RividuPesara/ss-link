// El juego de una sonda de la revancha (issue #396): una copia de la partida, el motor como lo usa la app y las órdenes de prueba.
import { JOYPAD, LibretroEmulator } from '@ss-link/adapter-libretro-desktop';
import { CapabilityRegistry, EventBus, identifyRom, isUnavailable, MEMORY, PortRegistry, ROM, type CoreEvents, type VideoFrame } from '@ss-link/core';
import { BATTLE, DUO_BATTLE, PARTY } from '@ss-link/family-pokemon';
import { ndsSystem } from '@ss-link/system-nds';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { plugins } from '../../apps/desktop/src/plugins';
import { testing } from '../engines';
import { png } from '../headless/png';
import { toTheMap } from '../story/save-game';

export type Key = keyof typeof JOYPAD;
export async function open(romPath: string, savPath: string, shots: string) {
  mkdirSync(shots, { recursive: true });
  const work = mkdtempSync(join(tmpdir(), 'sslink-revancha-'));
  process.on('exit', () => rmSync(work, { recursive: true, force: true }));
  const rom = new Uint8Array(readFileSync(romPath));
  const id = await identifyRom(rom, romPath, plugins);
  if (!id?.match) throw new Error('Ningún motor reconoce la ROM');
  const { gameCommands, testData } = testing(id.match, 'gameCommands', 'testData');
  const data = testData(id.match);
  const emu = new LibretroEmulator(resolve(__dirname, '..', '..', 'cores', 'melondsds_libretro.dll'), { system: work, save: work }, ndsSystem.memoryMap);
  let image: VideoFrame | null = null;
  emu.onVideo((f) => (image = { ...f, rgba: f.rgba.slice() }));
  emu.load(rom, romPath);
  emu.writeSaveRam(new Uint8Array(readFileSync(savPath)));
  const ports = new PortRegistry();
  ports.set(MEMORY, emu);
  ports.set(ROM, { read: async (o, l) => rom.slice(o, o + l) });
  const capabilities = new CapabilityRegistry();
  const engine = plugins.engines.find((e) => e.id === id.match?.engineId)!;
  engine.activate({ ...id, match: id.match, capabilities, ports, events: new EventBus<CoreEvents>(), memory: (r, p) => emu.read(r ?? 'main', p) }, id.match);
  toTheMap(emu, data.toTheMap);
  const commands = gameCommands(emu, capabilities, id.match);
  const still = { x: 0, y: 0, pressed: false };
  let each: () => void = () => {};
  const run = (n: number, keys: Key[] = []) => {
    emu.setInput({ buttons: keys.reduce((m, k) => m | (1 << JOYPAD[k]), 0), pointer: still });
    for (let i = 0; i < n; i++) {
      each();
      emu.runFrame(false);
    }
    emu.setInput({ buttons: 0, pointer: still });
  };
  return {
    emu, data, run, gen: engine.id === 'pokemon-gen5' ? 5 : 4, label: id.match.label,
    ask: (o: object) => commands.obey(o as never) as never,
    onFrame: (f: () => void) => (each = f),
    shot: (name: string) => (emu.runFrame(true), image) && png(join(shots, `${name}.png`), image),
    battle: () => { const b = capabilities.get(BATTLE); if (isUnavailable(b)) return null; const now = b.read(); return isUnavailable(now) ? null : now; },
    why: () => { const b = capabilities.get(BATTLE); return JSON.stringify(isUnavailable(b) ? b : b.read()); },
    party: () => { const p = capabilities.get(PARTY); if (isUnavailable(p)) return []; const now = p.read(); return isUnavailable(now) ? [] : now.mons; },
    duel: () => { const d = capabilities.get(DUO_BATTLE); if (isUnavailable(d)) throw new Error(d.reason); return d; },
    u8: (a: number) => emu.read('main', { address: a, length: 1 })?.u8(a) ?? 0,
    u16: (a: number) => emu.read('main', { address: a, length: 2 })?.u16(a) ?? 0,
    u32: (a: number) => emu.read('main', { address: a, length: 4 })?.u32(a) ?? 0,
    w16: (a: number, v: number) => emu.write('main', a, new Uint8Array(Uint16Array.of(v).buffer)),
    w32: (a: number, v: number) => emu.write('main', a, new Uint8Array(Uint32Array.of(v).buffer)),
    bytes: (a: number, l: number) => emu.read('main', { address: a, length: l })?.raw.slice() ?? new Uint8Array(l),
  };
}
export type Game = Awaited<ReturnType<typeof open>>;
