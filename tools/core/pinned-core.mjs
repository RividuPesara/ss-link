// Los núcleos de los emuladores, cada uno en una versión fija (ADR 0016): desarrolladores, integración continua y amigos usan los mismos.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const RELEASES = 'https://github.com/SamuelFriasNieto/ss-link/releases';
const DS_TAG = 'core-1.4.0-sslink.1';
const N3DS_TAG = 'core-azahar-2127.1.1-sslink.2';
const GBA_TAG = 'core-mgba-0.11-0756cfb-sslink.1';
const GPL = 'GNU GPL, versión 3 o posterior';

/**
 * El de DS: el núcleo propio (ADR 0032), que publica `.github/workflows/core.yml` desde `tools/core/melonds`.
 * Para cambiarla: la release nueva, las huellas de su zip y de sus archivos, y probarla con una copia de una partida real.
 * `license` y `source` van tal cual en el aviso de licencias del instalador: cuál es, si lleva cambios y dónde está su código.
 */
export const CORE = {
  name: 'melonDS DS',
  tag: DS_TAG,
  version: '1.4.0-sslink.1',
  license: GPL,
  url: `${RELEASES}/download/${DS_TAG}/melondsds_libretro-sslink-win64.zip`,
  zipSha256: '709e47a59505cb05d4a1bd1a1d9270c753bf7e86b9c55d243b8a7f02c8da9501',
  source:
    'Con cambios de ss-link (no dibuja el 2D de los fotogramas que no se ven, ADR 0032). Código y cambios: ' +
    `${RELEASES}/tag/${DS_TAG} (FUENTES.txt, dentro del zip), sobre ` +
    'https://github.com/JesseTG/melonds-ds/tree/v1.4.0',
  files: {
    'melondsds_libretro.dll': {
      from: 'melondsds_libretro.dll',
      sha256: 'e45022a4d396a02304d481f1e8c6fe1aa19249ae5f118b780d5a41328df28dcc',
    },
    'melondsds-LICENSE.txt': {
      from: 'melondsds-LICENSE.txt',
      sha256: '03567229d97e95c45251ab1b0603e9e9489a042a9bf87f07f582e12ea454221c',
    },
  },
};

/** El de 3DS (ADR 0073), que publica `core-azahar.yml` desde `tools/core/azahar`. */
export const CORE_3DS = {
  name: 'Azahar',
  tag: N3DS_TAG,
  version: '2127.1.1-sslink.2',
  license: GPL,
  url: `${RELEASES}/download/${N3DS_TAG}/azahar_libretro-sslink-win64.zip`,
  zipSha256: 'f6e1dfe780abcf0d3c5841559350b5ee03a61793d2a6a4ddd539891f2d88555c',
  source:
    'Con cambios de ss-link (Vulkan dentro del núcleo, lectura de la memoria y la hora, ADR 0073). Código y cambios: ' +
    `${RELEASES}/tag/${N3DS_TAG} (FUENTES.txt, dentro del zip), sobre https://github.com/azahar-emu/azahar/tree/2127.1.1`,
  files: {
    'azahar_libretro.dll': { from: 'azahar_libretro.dll', sha256: 'ca0c73c07a0ca31dc5611a21337928c21c6312da7a9fd3c6530fdeda97b8c802' },
    'azahar-LICENSE.txt': { from: 'azahar-LICENSE.txt', sha256: '52b66866c785f554207a4685d3d6f5f067938050f61c4cdc0a05b4bf20c6e037' },
  },
};

/** El de GBA (ADR 0080), que publica `core-mgba.yml` desde `tools/core/mgba`. */
export const CORE_GBA = {
  name: 'mGBA',
  tag: GBA_TAG,
  version: '0.11-0756cfb-sslink.1',
  license: 'Mozilla Public License 2.0',
  url: `${RELEASES}/download/${GBA_TAG}/mgba_libretro-sslink-win64.zip`,
  zipSha256: '6bf796c5990ae402746de9eab0f3979165f2518bd2eed574fe4396c50368b3b3',
  source:
    'Sin cambios, compilado por ss-link (ADR 0080). Código: ' +
    'https://github.com/libretro/mgba/tree/0756cfb071bf1031b60777cfa02efa360a015c32. Cómo se compila: ' +
    `${RELEASES}/tag/${GBA_TAG} (FUENTES.txt, dentro del zip)`,
  files: {
    'mgba_libretro.dll': { from: 'mgba_libretro.dll', sha256: 'a2fae08b7935ef3f391767bded2bbfd7a5b5c5032fa10f3bffa7c54620ca2658' },
    'mgba-LICENSE.txt': { from: 'mgba-LICENSE.txt', sha256: 'f7b6f65be605bdfcca7fb3e6dcf6237d9d70d711a37a092be7a352d839e12221' },
  },
};

/** Todos: los que baja `pnpm fetch-core` y lleva el instalador. */
export const CORES = [CORE, CORE_3DS, CORE_GBA];

/** El tar de Windows abre zips; el de Git Bash, que puede ir antes en el PATH, no. */
export const TAR = process.platform === 'win32' ? join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe') : 'tar';

export const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

const matches = (path, hash) => existsSync(path) && sha256(readFileSync(path)) === hash;

/** ¿Están en `dir` exactamente los archivos de esta versión? */
export const hasCore = (dir, core = CORE) => Object.entries(core.files).every(([name, f]) => matches(join(dir, name), f.sha256));

async function fetchBytes(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Descarga fallida de ${url}: HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

/**
 * Deja en `dir` la versión fijada del núcleo. Todo se comprueba en una carpeta aparte antes de sustituir nada: si algo
 * no cuadra, lo que hubiera sigue como estaba.
 * @returns {Promise<'present' | 'installed'>}
 */
export async function ensureCore({ dir, core = CORE, download = fetchBytes }) {
  if (hasCore(dir, core)) return 'present';
  const zip = await download(core.url);
  if (sha256(zip) !== core.zipSha256) throw new Error(`La huella de ${core.url} no es la esperada: no se instala.`);
  mkdirSync(dir, { recursive: true });
  const tmp = mkdtempSync(join(dir, '.tmp-'));
  try {
    writeFileSync(join(tmp, 'core.zip'), zip);
    execFileSync(TAR, ['-xf', 'core.zip'], { cwd: tmp, stdio: 'inherit' });
    for (const [name, f] of Object.entries(core.files)) {
      if (!matches(join(tmp, f.from), f.sha256)) throw new Error(`El zip no contiene el ${name} esperado.`);
    }
    for (const [name, f] of Object.entries(core.files)) renameSync(join(tmp, f.from), join(dir, name));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  return 'installed';
}
