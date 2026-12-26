import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** La ficha que la consola guarda junto a cada partida: cómo se creó. Es la de Pokémon X e Y; otro juego puede tener otra. */
const METADATA = Buffer.from('00000400010000000100000001000000', 'hex');

/**
 * Deja una partida de 3DS donde la busca Azahar, que imita la tarjeta SD de la consola, y devuelve su archivo: el juego
 * guarda en él. Sin la ficha, el juego empieza de cero sin avisar. `save`: la carpeta de partidas del emulador.
 */
export function placeSave(save: string, titleId: string, bytes: Uint8Array): string {
  const console = '0'.repeat(32);
  const data = join(save, 'Azahar', 'sdmc', 'Nintendo 3DS', console, console, 'title', titleId.slice(0, 8), titleId.slice(8), 'data');
  mkdirSync(join(data, '00000001'), { recursive: true });
  writeFileSync(join(data, '00000001.metadata'), METADATA);
  const main = join(data, '00000001', 'main');
  writeFileSync(main, bytes);
  return main;
}
