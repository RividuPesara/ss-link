// Saca un vídeo. `draft`: a media resolución y con una hoja de fotogramas, para revisarlo. `final`: el de publicar.
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const [mode, name] = process.argv.slice(2);
if (!name || !['draft', 'final'].includes(mode)) {
  console.error('Uso: pnpm draft <nombre> · pnpm final <nombre>');
  process.exit(1);
}
const run = (command, args) => {
  const { status } = spawnSync(command, args, { stdio: 'inherit' });
  if (status !== 0) process.exit(status ?? 1);
};
mkdirSync('out', { recursive: true });
const file = mode === 'draft' ? `out/${name}-borrador.mp4` : `out/${name}.mp4`;
run(process.execPath, ['node_modules/@remotion/cli/remotion-cli.js', 'render', 'src/index.ts', name, file, '--muted', '--crf=18', '--log=error', ...(mode === 'draft' ? ['--scale=0.5'] : [])]);
if (mode === 'draft') run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-vf', 'fps=2,scale=230:-1,tile=10x5:padding=5', '-frames:v', '1', `out/${name}-hoja.png`]);
console.log(file);
