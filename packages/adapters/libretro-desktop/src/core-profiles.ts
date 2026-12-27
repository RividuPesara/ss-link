import type { MemoryRegion } from '@ss-link/core';
import { azaharMemory } from './azahar-memory';
import { AzaharSave } from './azahar-save';
import { CoreClock, msvcrtZone, SYNCED_CLOCK } from './core-clock';
import { BlockMemory, type GameMemory, MappedMemory } from './game-memory';
import { CartridgeSave, type GameSave } from './game-save';
import type { LibretroCore } from './libretro';

/** Lo que cambia de un núcleo a otro (ADR 0074). Lo demás es libretro, igual para todos. */
export interface CoreProfile {
  /** El archivo, dentro de la carpeta de los núcleos. */
  file: string;
  /** Las opciones que no van con su valor de serie. `resolution`: la que se va a dibujar de verdad. */
  options(resolution: number): Record<string, string>;
  /** Para dibujar a más resolución necesita que le abramos OpenGL (ADR 0070). */
  hiddenGl: boolean;
  /** Cómo se le pone la hora (ADR 0026), o null si aún no se sabe: va con la del PC. */
  clock(): CoreClock | null;
  memory(core: LibretroCore, region: MemoryRegion): GameMemory;
  /** Dónde está la partida guardada. `saveDir`: la carpeta de partidas que se le da al núcleo. */
  save(core: LibretroCore, saveDir: string): GameSave;
}

export const MELONDS: CoreProfile = {
  file: 'melondsds_libretro.dll',
  options: (resolution) => ({ ...SYNCED_CLOCK, ...(resolution === 1 ? {} : { melonds_render_mode: 'compute', melonds_opengl_resolution: String(resolution) }) }),
  hiddenGl: true,
  clock: () => new CoreClock(msvcrtZone()),
  memory: (core, region) => new BlockMemory(core, region),
  save: (core) => new CartridgeSave(core),
};

/** Abre Vulkan por su cuenta, sin ventana (ADR 0073). */
export const AZAHAR: CoreProfile = {
  file: 'azahar_libretro.dll',
  options: () => ({ citra_graphics_api: 'Vulkan' }),
  hiddenGl: false,
  clock: () => null,
  memory: (core, region) => new MappedMemory(azaharMemory(core), region),
  save: (_core, saveDir) => new AzaharSave(saveDir),
};
