import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { placeSave } from './azahar-save';

test('pone la partida donde la busca Azahar, con la ficha sin la que el juego empezaría de cero', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sslink-azahar-'));
  try {
    const main = placeSave(dir, '0004000000055e00', Uint8Array.of(1, 2, 3));
    const zeros = '0'.repeat(32);
    const data = join(dir, 'Azahar', 'sdmc', 'Nintendo 3DS', zeros, zeros, 'title', '00040000', '00055e00', 'data');
    expect(main).toBe(join(data, '00000001', 'main'));
    expect([...readFileSync(main)]).toEqual([1, 2, 3]);
    expect(readdirSync(data).sort()).toEqual(['00000001', '00000001.metadata']);
    expect(readFileSync(join(data, '00000001.metadata')).toString('hex')).toBe('00000400010000000100000001000000');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
