// Lee la traza de un error y la pasa al código fuente con los mapas que lleva la app dentro (build.mjs). Así no hay que
// subírselos a PostHog en cada versión, y de la traza no salen las rutas del equipo (ADR 0079).
import { SourceMap } from 'node:module';

/** Un paso de la traza, como lo pide PostHog a quien no usa su biblioteca. */
export interface Frame {
  platform: 'custom';
  lang: 'javascript';
  function: string;
  filename: string;
  lineno: number;
  colno: number;
  resolved: true;
  in_app: boolean;
}

const LINE = /^\s+at (?:(?:async )?(.+?) \()?(?:async )?(.+?):(\d+):(\d+)\)?$/;
/** Los archivos que hace build.mjs: lo demás es de Node o de Electron. */
const OURS = /[\\/]dist[\\/]((?:main|engine|renderer|preload|speakers)\.js)$/;
const MAX_FRAMES = 30;

const maps = new Map<string, SourceMap | null>();

function mapOf(name: string, read: (name: string) => string | null): SourceMap | null {
  const known = maps.get(name);
  if (known !== undefined) return known;
  let map: SourceMap | null = null;
  try {
    const json = read(name);
    if (json !== null) map = new SourceMap(JSON.parse(json));
  } catch {
    // sin mapa, la traza sale con el archivo compilado
  }
  maps.set(name, map);
  return map;
}

/** Un archivo del código, igual se compile donde se compile: el mapa lo da relativo a la carpeta de salida. */
export const sourceName = (source: string): string =>
  source
    .replace(/^(?:\.\.?\/)+/, '')
    .replace(/^(?:.*?\/)?apps\/desktop\/(?=src\/)/, '')
    .replace(/^.*?\/(?=packages\/|node_modules\/)/, '');

/** `read`: el mapa de uno de nuestros archivos compilados, o null si no está. */
export function frames(stack: string, read: (name: string) => string | null): Frame[] {
  const out: Frame[] = [];
  for (const line of stack.split('\n')) {
    const m = LINE.exec(line);
    if (!m) continue;
    const [, fn = '?', path = '', row, col] = m;
    const frame = { platform: 'custom', lang: 'javascript', function: fn, resolved: true } as const;
    const ours = OURS.exec(path)?.[1];
    const entry = ours && mapOf(ours, read)?.findEntry(Number(row) - 1, Number(col) - 1);
    if (entry && 'originalSource' in entry) {
      const filename = sourceName(entry.originalSource);
      out.push({ ...frame, filename, lineno: entry.originalLine + 1, colno: entry.originalColumn + 1, in_app: !filename.includes('node_modules/') });
    } else {
      const filename = path.startsWith('node:') ? path : path.split(/[\\/]/).pop()!;
      out.push({ ...frame, filename, lineno: Number(row), colno: Number(col), in_app: ours !== undefined });
    }
    if (out.length === MAX_FRAMES) break;
  }
  return out;
}
