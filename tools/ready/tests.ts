// Cómo se lanza cada prueba de `choose.ts`.
import { join } from 'node:path';

export interface Launch {
  cli: string;
  args: string[];
}

/** Las herramientas que valen tal cual para probar un cambio: acaban solas y dicen si algo ha ido mal. */
const TOOLS: Record<string, (rom: string, sav: string, out: string) => [cli: string, ...args: string[]]> = {
  battle: (rom, sav) => ['battle/cli.ts', rom, sav],
  names: (rom) => ['names/cli.ts', rom],
  overworld: (rom, sav) => ['overworld/cli.ts', rom, sav, '--dialogo', '--interaccion'],
  saves: (rom, sav) => ['story/saves.ts', rom, sav],
  sprites: (rom, sav, out) => ['sprites/cli.ts', rom, sav, out],
  states: (rom, sav) => ['states/cli.ts', rom, sav],
  story: (rom, sav) => ['story/cli.ts', rom, sav],
  wild: (rom) => ['wild/cli.ts', rom],
  // `ganar`, con el texto instantáneo.
  texto: (rom, sav) => ['duo-battle/cli.ts', rom, sav, '--casos', 'ganar', '--texto', 'A'],
};

export const codeOf = (id: string) => id.slice(0, id.indexOf(':'));

/** `out`: una carpeta temporal, para lo que esa prueba deje. */
export function launch(id: string, rom: string, sav: string, out: string): Launch {
  const name = id.slice(id.indexOf(':') + 1);
  const [cli, ...args] = Object.hasOwn(TOOLS, name) ? TOOLS[name](rom, sav, out) : ['duo-battle/cli.ts', rom, sav, '--casos', name];
  return { cli: join(__dirname, '..', cli), args };
}
