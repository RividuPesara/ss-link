import { coreFile } from '@ss-link/adapter-libretro-desktop';
import { type Plugins, systemFor, type SystemPlugin } from '@ss-link/core';
import { join } from 'node:path';
import { missingCoreMessage } from './missing-core';

/**
 * La consola de una ROM, con el núcleo de su emulador comprobado (ADR 0074). Se elige por la extensión, antes de leer el
 * archivo: el núcleo es del proceso entero y se abre antes que la ROM.
 */
export function consoleFor(romPath: string, plugins: Pick<Plugins, 'systems'>, coresDir: string, at: { release: boolean; exists: (path: string) => boolean }): SystemPlugin {
  const system = systemFor(romPath, plugins);
  if (!system) throw new Error('Ningún sistema reconoce esta ROM');
  const dll = join(coresDir, coreFile(system.id));
  if (!at.exists(dll)) throw new Error(missingCoreMessage(dll, at));
  return system;
}
