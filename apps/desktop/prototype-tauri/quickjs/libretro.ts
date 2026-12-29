// PROTOTIPO (#544). La misma clase que packages/adapters/libretro-desktop/src/libretro.ts, con el anfitrión en Rust.
// Es lo único del emulador que cambia: lo de encima (emulator.ts, game-memory.ts, los perfiles) es el código de siempre.
import type { AvInfo, CoreCallbacks } from '../../../../packages/adapters/libretro-desktop/src/libretro';
import type { CoreOptions } from '../../../../packages/adapters/libretro-desktop/src/core-options';
import { native } from './globals';
export type { AvInfo, CoreCallbacks };

/** La imagen no pasa por JavaScript: va de Rust a la ventana. Aquí solo hay esta marca, que sigue el camino de siempre. */
export const FRAME = { frame: 'en Rust' } as unknown as ArrayBuffer;
const picture = { slice: () => ({ buffer: FRAME }) } as unknown as Uint8ClampedArray<ArrayBuffer>;
const no = () => { throw new Error('Esto no está en el prototipo del motor en Rust'); };
export const readNative = no;
export const writeNative = no;

export class LibretroCore {
  readonly func = no;
  readonly mapped = [];
  private readonly info: { name: string; version: string; needFullpath: boolean };
  constructor(dll: string, dirs: { system: string; save: string }, private readonly cb: CoreCallbacks, options: CoreOptions) {
    const chosen = (options as unknown as { chosen: Record<string, string> }).chosen;
    this.info = JSON.parse(native.open(dll, dirs.system, dirs.save, Object.entries(chosen).flat()));
  }
  systemInfo() { return this.info; }
  loadGame(path: string, data?: Uint8Array): AvInfo {
    const av = native.load(path, data ?? null);
    if (!av) throw new Error(native.message() ?? 'El núcleo no carga la ROM');
    const [fps, sampleRate, width, height] = av;
    return { fps, sampleRate, width, height };
  }
  runFrame(draw = true): void {
    const { input } = this.cb;
    let buttons = 0;
    for (let id = 0; id < 12; id++) buttons |= input(0, 1, 0, id) << id;
    native.input(buttons, input(0, 6, 0, 0), input(0, 6, 0, 1), input(0, 6, 0, 2), input(0, 5, 0, 0), input(0, 5, 0, 1));
    const size = native.run(draw);
    const samples = native.audio();
    if (samples) this.cb.audio(samples);
    if (size) this.cb.video(picture, size[0], size[1]);
  }
  memory(id: 0 | 2, part?: { offset: number; length: number }): Uint8Array | null { return native.memory(id, part?.offset ?? 0, part?.length ?? -1) ?? null; }
  writeMemory(id: 0 | 2, data: Uint8Array, offset = 0): boolean { return native.writeMemory(id, data, offset); }
  serialize(): Uint8Array | null { return native.serialize() ?? null; }
  unserialize(data: Uint8Array): boolean { return native.unserialize(data); }
  unload(): void { native.unload(); }
}
