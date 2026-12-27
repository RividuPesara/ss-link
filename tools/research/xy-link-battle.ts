// Prototipo de investigación (docs/research/xy-combates.md): dos juegos, uno por proceso, en el combate de conexión de dos
// consolas contra dos entrenadores de Pokémon X e Y, con el conector de xy-link-game.ts en lugar de la red del juego.
// Uso: pnpm --filter @ss-link/tools exec tsx research/xy-link-battle.ts <romA> <savA> <romB> <savB> <carpeta-capturas> [opciones]
// --entrenadores=27,31 · --equipo=2 · --movimiento=157 · --caso=normal|gana|perder|irse · --rival=1 (cómo se declara: 1 entrenador, 2 conexión)
// --rivales=0 (cuántos lleva cada uno; 0, los suyos) · --reparto=100,0 (la experiencia de los que no combaten, en cada juego)
// --escena=262,2,16509:1 (mapa, guion de la casilla y variables) · --repartir=1 (con cuántos se queda el primer lado; 0, los dos enteros; sin ella, no se rehace la preparación)
// --cambiados=1 (el X es el compañero) · --convertir=0 (cada uno juega el suyo) · --cerrar=8 (con `irse`, el paso del evento del compañero) · --marcas=0 (del evento)
// --fotogramas=12000 (el límite) · --cada=600 (entre capturas) · --paso=2 (fotogramas entre entregas)
import { type ChildProcess, fork } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Order, Step } from './xy-link-game';

const from = process.env.INIT_CWD ?? process.cwd();
const all = process.argv.slice(2).filter((a) => a !== '--');
const [romA, savA, romB, savB, shots] = all.filter((a) => !a.startsWith('--')).map((a) => resolve(from, a));
const option = (name: string, or: string) => all.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? or;
const trainers = option('entrenadores', '27,31').split(',').map(Number) as [number, number];
const scene = option('caso', 'normal');
const [STEP, LIMIT, EVERY] = [option('paso', '2'), option('fotogramas', '12000'), option('cada', '600')].map(Number);
const RESULT = 0x11c;
const MONEY = 0x118;
const ALL = 0xff;

class Game {
  private readonly child: ChildProcess;
  private next = 0;
  private readonly wait = new Map<number, { ok(v: never): void; no(e: Error): void }>();
  readonly ready: Promise<unknown>;
  setup = 0;
  inbox: string[] = [];
  seen = '';
  state = '';
  money?: number;
  weakened = false;
  ms = 0;
  constructor(readonly name: string, readonly id: number, rom: string, sav: string) {
    this.child = fork(join(__dirname, 'xy-link-game.ts'), [rom, sav, shots], { execArgv: process.execArgv, stdio: ['ignore', 'ignore', process.env.XY_DEBUG ? 'inherit' : 'ignore', 'ipc'] });
    this.ready = new Promise((ok, no) => this.wait.set(0, { ok: ok as never, no }));
    this.child.on('message', (a: { id: number; result?: unknown; error?: string }) => {
      const w = this.wait.get(a.id);
      this.wait.delete(a.id);
      if (a.error) w?.no(new Error(`${name}: ${a.error}`));
      else w?.ok(a.result as never);
    });
    this.child.on('exit', (code) => this.wait.forEach((w) => w.no(new Error(`${name} se ha cerrado (${code})`))));
  }
  ask<T = unknown>(order: Order): Promise<T> {
    const id = ++this.next;
    return new Promise<T>((ok, no) => {
      this.wait.set(id, { ok: ok as never, no });
      this.child.send({ id, order });
    });
  }
  read = async (at: number, length: number) => Buffer.from(await this.ask<string>({ op: 'read', at, length }), 'hex');
  shot = (name: string) => this.ask({ op: 'shot', name: `${name}-${this.name}` });
  kill = () => this.child.kill();
}

/** `--reparto=100,0`: la parte de la experiencia para los demás del equipo, en cada juego. */
const shares = option('reparto', '').split(',').filter(Boolean).map(Number);

async function main() {
  mkdirSync(shots, { recursive: true });
  const games = option('cambiados', '') ? [new Game('A', 0, romB, savB), new Game('B', 1, romA, savA)] : [new Game('A', 0, romA, savA), new Game('B', 1, romB, savB)];
  const each = <T>(f: (g: Game) => Promise<T>) => Promise.all(games.map(f));
  const words = (b: Buffer) => b.toString('hex').replace(/(.{8})/g, '$1 ');
  try {
    console.time('hasta el mapa');
    await each((g) => g.ready);
    console.timeEnd('hasta el mapa');
    console.log(JSON.stringify(await each((g) => g.ask({ op: 'boot', team: { size: Number(option('equipo', '2')), move: Number(option('movimiento', '157')), weak: scene === 'perder', swap: g.id === 1 } }))));
    console.log(JSON.stringify(await each((g) => g.ask({ op: 'install', id: g.id, share: shares[g.id] }))));
    const [map, tile, ...vars] = option('escena', '').split(',');
    const began = { op: 'start', trainers, foes: Number(option('rivales', '0')), flags: Number(option('marcas', '0')) } as const;
    // Con --escena, el de A es un combate de la historia con su guion, y a B se le crea el mismo.
    const story = map ? await games[0].ask<{ event: number; setup: number; trainer: string }>({ op: 'scene', map: Number(map), tile: Number(tile), vars: vars.map((v) => v.split(':').map(Number) as [number, number]) }) : null;
    if (story) console.log('el de la historia', JSON.stringify(story));
    const events = story ? [story, await games[1].ask<typeof story>(began)] : await each((g) => g.ask<{ event: number; setup: number }>(began));
    games.forEach((g, i) => (g.setup = events[i].setup));
    const held = await each((g) => g.ask<Step>({ op: 'step', frames: 120 }));
    console.log('retenido', held.map((s, i) => `${s.event.toString(16)}/${events[i].event.toString(16)} paso ${s.eventStep}`));
    console.log('antes  ', words(await games[0].read(games[0].setup, 0xb0)));
    if (scene === 'irse') await each((g) => g.ask({ op: 'save' }));
    const split = Number(option('repartir', '-1'));
    if (split >= 0) await each((g) => g.ask({ op: 'pair', trainers, split }));
    // Con --convertir=0, cada uno juega el suyo, como sin la app: para comparar.
    if (option('convertir', '1') === '1') await each((g) => g.ask({ op: 'convert', seat: g.id * 2, kind: Number(option('rival', '1')) }));
    console.log('después', words(await games[0].read(games[0].setup, 0xb0)));
    const parties = async (g: Game) => {
      const at = await g.read(g.setup + 0x4c, 16);
      return Promise.all([0, 1, 2, 3].map(async (i) => (at.readUInt32LE(i * 4) ? (await g.read(at.readUInt32LE(i * 4), 0x1c)).readUInt32LE(0x18).toString(16) : '-')));
    };
    console.log('cuántos lleva cada equipo', JSON.stringify(await each(parties)));
    await each((g) => g.shot('retenido'));
    console.log(JSON.stringify(await each((g) => g.ask({ op: 'team' }))));
    await each((g) => g.ask({ op: 'go', step: 0 }));
    let synced: number | undefined;
    let asked = '';
    const log = new Map<string, number>();
    let fought = false;
    let quiet = 0;
    let told = false;
    for (let f = 0; f < LIMIT; f += STEP) {
      const keys = f % 24 < 4 ? ['A'] : [];
      const steps = await each((g) => g.ask<Step>({ op: 'step', frames: STEP, keys, packets: g.inbox.splice(0), synced }));
      synced = undefined;
      const gone = scene === 'irse' && f >= 3000;
      // Al cortarse, los dos vuelven a como estaban con el combate retenido: A lo pelea a solas y el de B se da por acabado.
      if (scene === 'irse' && f === 3000) {
        const from = Date.now();
        await each((g) => g.ask({ op: 'load' }));
        console.log(`  f3000 se corta la conexión; vuelven en ${Date.now() - from} ms`);
        await each((g) => g.ask({ op: 'go', step: g.id ? Number(option('cerrar', '8')) : 0 }));
        fought = false;
        told = true;
        continue;
      }
      steps.forEach((s, i) => {
        games[i].ms += s.ms;
        for (const p of s.out) {
          const head = Buffer.from(p.slice(0, 32), 'hex');
          const [to, cmd, size] = [head.readUInt32LE(0), head.readUInt32LE(4), head.readUInt32LE(8)];
          const kind = `${games[i].name} orden ${cmd} a ${to}`;
          if (!log.has(kind) || process.env.XY_LOG) console.log(`  f${f} ${kind}, ${size} bytes`);
          log.set(kind, (log.get(kind) ?? 0) + 1);
          head.writeUInt32LE(i, 0);
          for (const g of games) if (!gone && (to === ALL || to & (1 << g.id))) g.inbox.push(head.toString('hex') + p.slice(32));
        }
      });
      const waits = steps.map((s) => s.asked).join('/');
      if (waits !== asked) console.log(`  f${f} espera ${(asked = waits)}`);
      if (steps[0].asked && steps[0].asked === steps[1].asked) synced = steps[0].asked;
      // El resultado solo lo sabe quien decide: al acabar, el compañero se lo copia.
      if (fought && steps.some((s) => !s.battling) && !told && option('convertir', '1') === '1') {
        told = true;
        const result = await games[0].read(games[0].setup + RESULT, 1);
        console.log(`  f${f} resultado de A ${result[0]}, de B ${(await games[1].read(games[1].setup + RESULT, 1))[0]}`);
        await games[1].ask({ op: 'write', at: games[1].setup + RESULT, hex: result.toString('hex') });
        // Sin guion que se ocupe de la derrota, esta marca hace que el evento abra el del juego que lleva al Centro Pokémon.
        // El dinero que se gana o se pierde (con signo) también lo ha calculado como si hubiera ganado.
        if (result[0] === 0) await games[1].ask({ op: 'write', at: games[1].setup + MONEY, hex: (await games[0].read(games[0].setup + MONEY, 4)).toString('hex') });
        if (result[0] === 0) for (const g of story ? [games[1]] : games) await g.ask({ op: 'write', at: g.setup - 0x2c + 0x29, hex: '01' });
      }
      for (const [i, g] of games.entries()) {
        const s = steps[i];
        const result = s.eventStep && s.event && f % 20 === 0 ? (await g.read(g.setup + RESULT, 1))[0] : -1;
        if (s.battling && f % 60 === 0) {
          const team = JSON.stringify(await g.ask({ op: 'team' }));
          const bytes = await g.read(g.setup, 0x204);
          const state = `${team} resultado ${bytes[RESULT]} ${words(bytes.subarray(0x11c, 0x160))}`;
          if (state !== g.state) console.log(`  f${f} ${g.name} ${(g.state = state).replaceAll('"', '')}`);
        }
        if (s.battling && f % 500 === 0) console.log(`  f${f} ${g.name} equipos ${await parties(g)}`);
        if (fought && !s.battling && quiet === 0) {
          const { money } = await g.ask<{ money: number }>({ op: 'team' });
          if (money !== g.money) console.log(`  f${f} ${g.name} dinero ${g.money ?? '-'} → ${money}`);
          g.money = money;
        }
        if (fought && !s.battling && s.eventStep < 6 && quiet === 0 && process.env.XY_LOG) {
          const bytes = await g.read(g.setup, 0x204);
          console.log(`  f${f} ${g.name} paso ${s.eventStep} resultado ${bytes[RESULT]} dinero ${(await g.ask<{ money: number }>({ op: 'team' })).money} ${words(bytes.subarray(0x138, 0x160))}`);
        }
        if (s.battling && scene === 'gana' && !g.weakened && f >= 1000) g.weakened = await g.ask({ op: 'weaken' });
        const now = `evento ${s.event.toString(16)} paso ${s.eventStep} combate ${s.battling} mapa ${s.map}`;
        if (now !== g.seen) console.log(`  f${f} ${g.name} ${(g.seen = now)}${result >= 0 ? ` resultado ${result}` : ''}`);
      }
      if (f % EVERY === 0 || (fought && steps.some((s) => !s.battling) && f % 10 === 0)) await each((g) => g.shot(String(f).padStart(5, '0')));
      fought ||= gone ? steps[0].battling : steps.every((s) => s.battling);
      quiet = fought && steps.every((s) => !s.event && !s.battling) ? quiet + STEP : 0;
      if (quiet > 300) {
        console.log(`  f${f} los dos libres en el mapa`);
        break;
      }
    }
    await each((g) => g.shot('final'));
    if (quiet <= 300) {
      console.log('Se han acabado los fotogramas sin que los dos queden libres en el mapa');
      process.exitCode = 1;
    }
    console.log(JSON.stringify(await each((g) => g.ask({ op: 'team' }))), games.map((g) => Math.round(g.ms)));
    console.log(Object.fromEntries(log));
  } finally {
    games.forEach((g) => g.kill());
  }
}
void main().then(() => process.exit(), (e: Error) => (console.error(e.message), process.exit(1)));
