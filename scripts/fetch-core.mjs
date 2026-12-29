// Deja en cores/ (raíz del repositorio) la versión fijada de cada núcleo: el de DS, el de 3DS y el de GBA. No se versionan: son de terceros.
import { fileURLToPath } from 'node:url';
import { CORES, ensureCore } from '../tools/core/pinned-core.mjs';

const dir = fileURLToPath(new URL('../cores', import.meta.url));
for (const core of CORES) {
  const done = await ensureCore({ dir, core });
  console.log(done === 'present' ? `${core.name} ${core.version} ya está en ${dir}.` : `Listo: ${core.name} ${core.version} en ${dir}.`);
}
