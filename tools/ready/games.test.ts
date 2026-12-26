import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { findRoms, findSaves } from './games';

let dir: string;
beforeEach(() => void (dir = mkdtempSync(join(tmpdir(), 'ready-'))));
afterEach(() => rmSync(dir, { recursive: true, force: true }));

/** Un cartucho de mentira: su código va en 0x0c. */
function rom(path: string, code: string) {
  mkdirSync(join(dir, path, '..'), { recursive: true });
  writeFileSync(join(dir, path), Buffer.concat([Buffer.alloc(12), Buffer.from(code), Buffer.alloc(16)]));
}

test('las ROMs se conocen por su código, se llamen como se llamen, también una carpeta más adentro', () => {
  rom('una.nds', 'IPGS');
  rom('Pokemon - Edicion Platino (Spain)/3787.NDS', 'CPUS');
  rom('a/b/c/lejos.nds', 'ADAS');
  writeFileSync(join(dir, 'rota.nds'), 'x');
  writeFileSync(join(dir, 'otra.zip'), 'IPGE');
  const found = findRoms([dir, join(dir, 'no-existe')]);
  expect([...found.keys()].sort()).toEqual(['CPUS', 'IPGS']);
  expect(found.get('IPGS')).toBe(join(dir, 'una.nds'));
});

test('las partidas fijas, por el código del juego', () => {
  writeFileSync(join(dir, 'IPGS.sav'), '');
  writeFileSync(join(dir, 'notas.txt'), '');
  expect([...findSaves(dir)]).toEqual([['IPGS', join(dir, 'IPGS.sav')]]);
  expect(findSaves(join(dir, 'no-existe')).size).toBe(0);
});
