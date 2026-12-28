// Saca de una grabación del juego el trozo que usa un vídeo: solo la pantalla de arriba, a cuatro aumentos y sin emborronar los píxeles.
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const [source, name, from, seconds] = process.argv.slice(2);
if (!seconds || !/^[a-z0-9-]+-(Leo|Ana)$/.test(name)) {
  console.error('Uso: node take.mjs <grabación.mkv> <toma>-<Leo|Ana> <desde> <segundos>');
  process.exit(1);
}
const folder = fileURLToPath(new URL('public/takes/', import.meta.url));
mkdirSync(folder, { recursive: true });
const color = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709'];
const filter = 'crop=256:192:0:0,scale=1024:-1:flags=neighbor:out_color_matrix=bt709:out_range=tv,setsar=1';
const { status } = spawnSync('ffmpeg', ['-v', 'error', '-y', '-ss', from, '-t', seconds, '-i', source, '-vf', filter, '-an', '-c:v', 'libx264', '-crf', '12', '-pix_fmt', 'yuv420p', ...color, '-g', '30', `${folder}${name}.mp4`], { stdio: 'inherit' });
process.exit(status ?? 1);
