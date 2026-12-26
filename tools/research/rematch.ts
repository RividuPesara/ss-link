// Sonda del issue #396: volver a combatir contra un entrenador vencido desviando el final de su frase a un guion nuestro, solo con
// escrituras de datos. Uso: tsx research/rematch.ts <rom> <copia.sav> <capturas> <nombre> <caso> [--cada n] [--otro entrenador,mapa,x,y,dirección] [--lider trainer,map,x,y,dir,script]
// Casos: ganar, perder, no, sin-app, estado, pareja, repetir, niveles (los ajustes a solas igualan los del rival).
import { appendFileSync, writeFileSync } from 'node:fs';
import { freeMemory } from '@ss-link/system-nds';
import { dataForMatch, watchField } from '@ss-link/engine-pokemon-gen4/testing';
import { program as bw } from '../../packages/engines/pokemon-gen5/src/game';
import { saveAt } from '../../packages/engines/pokemon-gen5/src/readers';
import { fieldOf, versionOf } from '../../packages/engines/pokemon-gen5/src/testing/travel';
import { battleButton } from '../battle/field';
import { open, type Key } from './rematch-lib';

const t0 = performance.now();
const args = process.argv.slice(2);
const opt = (n: string) => { const i = args.indexOf(n); return i < 0 ? null : args.splice(i, 2)[1]; };
const every = Number(opt('--cada') ?? 1);
const other = opt('--otro')?.split(',').map(Number) ?? null; // entrenador,mapa,x,y,dirección
const boss = opt('--lider')?.split(',').map(Number) ?? null;
const [rom, sav, out, name, mode] = args;
const tag = process.env.TAG ?? '';
const file = `${out}/../r-${name}-${mode}${tag}.txt`;
writeFileSync(file, '');
const log = (...x: unknown[]) => appendFileSync(file, `# ${name} ${mode} ${((performance.now() - t0) / 1000).toFixed(0)}s ${x.map((v) => (v instanceof Error ? v.stack : String(v))).join(' ')}\n`);
let bad = 0;
const check = (ok: boolean, what: string) => { log(ok ? 'bien' : 'MAL ', what); if (!ok) bad++; };

/** Los números de orden de cada familia de juegos. */
const G4 = {
  hgss: { wait: 0x32, close: 0x35, open: 0x34, setVar: 0x29, subVar: 0x28, battle: [0xd5], pad: [0, 0], won: 0xdc, out: 0xdb, music: 0xda, params: 0xd7, say: 0xd6, vars: 0x8c },
  sinnoh: { wait: 0x31, close: 0x34, open: 0x33, setVar: 0x28, subVar: 0x27, battle: [0xe5], pad: [], won: 0xec, out: 0xeb, music: 0xea, params: 0xe7, say: 0xe6, vars: 0x88 },
};
const [LEFT, ANSWER, TMP] = [8, 9, 10]; // variables especiales nuestras (0x8008…)
class Code {
  bytes: number[] = [];
  private labels = new Map<string, number>();
  private fix: { at: number; to: string | number }[] = [];
  constructor(private base: number) {}
  h(...v: number[]) { for (const x of v) this.bytes.push(x & 255, (x >> 8) & 255); return this; }
  b(...v: number[]) { this.bytes.push(...v); return this; }
  label(n: string) { this.labels.set(n, this.bytes.length); return this; }
  /** Salto relativo a lo que va detrás de él, a una etiqueta o a una dirección. */
  to(t: string | number) { this.fix.push({ at: this.bytes.length, to: t }); this.bytes.push(0, 0, 0, 0); return this; }
  done() {
    const u = Uint8Array.from(this.bytes);
    const dv = new DataView(u.buffer);
    for (const { at, to } of this.fix) dv.setInt32(at, typeof to === 'string' ? this.labels.get(to)! - at - 4 : to - (this.base + at + 4), true);
    return u;
  }
  at = (n: string) => this.base + this.labels.get(n)!;
}

void (async () => {
  const g = await open(rom, sav, out);
  const code = (await import('node:fs')).readFileSync(rom).subarray(12, 16).toString();
  const v4 = g.gen === 4 ? (code.startsWith('IP') ? G4.hgss : G4.sinnoh) : null;
  const { identifyRom } = await import('@ss-link/core');
  const { plugins } = await import('../../apps/desktop/src/plugins');
  const id = await identifyRom(new Uint8Array((await import('node:fs')).readFileSync(rom)), rom, plugins);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const p4 = g.gen === 4 ? (dataForMatch(id!.match!) as any) : null;
  const v5 = g.gen === 5 ? versionOf(id!.match!) : null;
  const watch = p4 && watchField(g.emu, 'main', p4);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const field = (): any => (p4 ? watch.read() : fieldOf(g.emu, v5!.gamePointer));
  const area = p4 ?? bw.map;
  const box = (freeMemory((a) => g.u32(a), area)!.from + 0x400) & ~15;
  /** Marcas y variables de la partida, para ver qué cambia. */
  const story = () => {
    if (p4) { const f = field(); const at = g.u32(f.at + p4.field.location) - p4.saveLayout.location + p4.varsFlags.at; return Buffer.from(g.bytes(at, p4.varsFlags.vars * 2 + (p4.varsFlags.flags >> 3))); }
    const at = saveAt(g.emu.read('main')!, v5!)!;
    return Buffer.from(g.bytes(at + 0x20100, 0x27c + 364));
  };
  // La variable 0x4010 la usa el propio guion de HG/SS, y se borra al cambiar de mapa.
  const diff = (a: Buffer, b: Buffer) => [...a].map((x, i) => (x === b[i] || (p4 && i >> 1 === 0x10) ? '' : `${i.toString(16)}:${x.toString(16)}>${b[i].toString(16)}`)).filter(Boolean);

  const DIR: Key[] = ['UP', 'DOWN', 'LEFT', 'RIGHT'];
  const a = (other ? { trainer: other[0], map: other[1], x: other[2], y: other[3], walk: DIR[other[4]] } : g.data.roles.approaching) as { trainer: number; map: number; x: number; y: number; walk?: Key };
  const trainer = boss ? boss[0] : a.trainer;
  const walk = boss ? DIR[boss[4]] : (a.walk ?? 'UP');
  g.ask({ op: 'prepare', evolution: false, solo: true });
  // Todas las medallas: obedecen, y los líderes están vencidos.
  if (p4) { const f = field(); const at = g.u32(f.at + p4.field.location) - p4.saveLayout.location + p4.profile.at; for (const b of p4.badges) g.emu.write('main', at + b, Uint8Array.of(255)); } else g.ask({ op: 'badges', bits: 255 });
  g.ask({ op: 'flag', id: (p4 ? 1360 : 1420) + trainer, value: true });
  if (mode !== 'perder') for (const s of [0, 1]) { if (p4) { g.ask({ op: 'set', slot: s, what: 161, value: 100 }); for (const what of [164, 163, 166, 168, 169]) g.ask({ op: 'set', slot: s, what, value: 900 }); } else g.ask({ op: 'exp', slot: s, exp: 512000 }); g.ask({ op: 'set', slot: s, what: 165, value: 999 }); g.ask({ op: 'set', slot: s, what: 167, value: 999 }); }
  else { g.ask({ op: 'set', slot: 0, what: 163, value: 1 }); g.ask({ op: 'set', slot: 0, what: 167, value: 1 }); g.ask({ op: 'set', slot: 1, what: 163, value: 0 }); }
  /** Para perder seguro: el combate lo da otro entrenador más fuerte. */
  const strong = mode === 'perder' ? (g.data.roles.defeat as { trainer: number }).trainer : null;
  const place = boss ? { map: boss[1], x: boss[2], y: boss[3] } : a;
  if (boss?.[6]) g.ask({ op: 'flag', id: boss[6], value: false });
  if (process.env.MARCA) g.ask({ op: 'flag', id: Number(process.env.MARCA), value: true });
  g.ask({ op: 'travel', map: place.map, x: place.x, y: place.y, facing: DIR.indexOf(walk) });
  g.run(420);
  for (let i = 0; i < 6; i++) g.run(16, [walk]);
  g.run(30);
  g.shot(`${name}-${mode}-0-delante`);
  const before = story();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  if (boss) log('personajes', field().characters.map((c: any) => `${c.id ?? c.uid}:${c.script ?? ''}@${c.x},${c.z}`).join(' '), 'yo', field().player?.x ?? field().location.x, field().player?.z ?? field().location.z);

  // --- Lo que haría la app ---
  let answer: boolean | null = null; // lo que contesta el jugador
  let app = true;
  let asked = 0, redirected = 0, seen = 0, wasBeaten = false;
  const env = (): { vm: number; ptr: number; vars: number; script: number } | null => {
    if (p4) {
      const f = field(); if (!f?.task) return null;
      const e = g.u32(f.task + 12);
      if (!e || g.u32(e) !== 222271) return null;
      const c = g.u32(e + 0x38);
      return { vm: c, ptr: c + 8, vars: e + v4!.vars, script: g.u16(e + 10) };
    }
    const f = field(); if (!f?.event) return null;
    let ev = f.event;
    let work = g.u32(ev + 12), s = g.u32(work);
    if (!s || g.u32(s) !== 0x3643f) { ev = g.u32(ev); work = ev ? g.u32(ev + 12) : 0; s = work ? g.u32(work) : 0; }
    if (!s || g.u32(s) !== 0x3643f) return null;
    const vm = g.u32(g.u32(work + 4) + 4);
    return vm ? { vm, ptr: vm + 0x14, vars: s + 0x7c, script: g.u32(s + 4) } : null;
  };
  /** `null` si el guion no está en el final de la frase; si lo está, a dónde vuelve al decir que no. */
  const tail = (ptr: number): number | null => {
    if (ptr < 0x02200000 || ptr >= 0x023e0000) return null;
    const [w, c] = v4 ? [v4.wait, v4.close] : [50, 62];
    let at = ptr;
    if (g.u16(at) === w) at += 2;
    return g.u16(at) === c && g.u16(at - 2) === w ? at + 2 : null;
  };
  const build = (back: number) => {
    const c = new Code(box);
    const intro = boss === null;
    if (v4) {
      const V = (n: number) => 0x8000 + n;
      const jump = (cond: number, t: string) => c.h(0x1c).b(cond).to(t);
      c.h(v4.setVar, V(LEFT), 60, v4.setVar, V(ANSWER), 0);
      c.label('loop').h(3, 1, V(TMP), 0x11, V(ANSWER), 0); jump(5, 'answered');
      c.h(v4.subVar, V(LEFT), 1, 0x11, V(LEFT), 0); jump(5, 'loop');
      c.h(0x16).to(back - 4);
      c.label('answered').h(0x11, V(ANSWER), 1); jump(1, 'fight');
      c.label('no').h(0x16).to(back - 2);
      c.label('fight').h(v4.close);
      if (intro) c.h(v4.music, V(4), v4.open, v4.params, V(0), V(1), V(2), v4.say, V(4), V(0), v4.close);
      c.h(...v4.battle, strong ?? (intro ? V(4) : trainer), 0).b(...v4.pad).h(v4.won, 0x800c, 0x11, 0x800c, 0); jump(1, 'lost');
      c.h(0x16).to(back);
      c.label('lost').h(v4.out, 0x61, 2);
    } else {
      const [L, A] = [0x8028, 0x8029];
      const jump = (cond: number, t: string) => c.h(31).b(cond).to(t);
      c.h(40, L, 60, 40, A, 0);
      c.label('loop').h(3, 1, 25, A, 0); jump(5, 'answered');
      c.h(39, L, 1, 25, L, 0); jump(5, 'loop');
      c.h(30).to(back - 4);
      c.label('answered').h(25, A, 1); jump(1, 'fight');
      c.label('no').h(30).to(back - 2);
      c.label('fight').h(62);
      if (intro) c.h(139, 0x8020, 136, 0x8021, 0x8022, 0x8023, 135, 0x8020, 0x8021, 0x8011, 62);
      c.h(133, strong ?? (intro ? 0x8020 : trainer), 0, 0, 141, 0x8010, 9, 0x8010, 8, 1, 17, 1).h(31).b(255).to('lost');
      c.h(142, 30).to(back);
      c.label('lost').h(140, 30).to(back);
    }
    return c;
  };
  let block: Code | null = null;
  let quiet = 0; // guion ya atendido
  let tick = 0;
  let all = 0;
  const poll = () => {
    all++;
    if (!app || tick++ % every) return;
    const e = env();
    if (!e) { seen = 0; quiet = 0; return; }
    if (!seen) { seen = e.script; wasBeaten = true; if (process.env.VER) log('guion', e.script); }
    const ptr = g.u32(e.ptr);
    const inOurs = block && ptr >= block.at('loop') && ptr < block.at('answered');
    if (inOurs) {
      if (!asked++) log(`preguntando, guion ${e.script}, fotograma ${tick}`);
      const [l, an] = v4 ? [LEFT, ANSWER] : [0x28, 0x29];
      g.w16(e.vars + l * 2, 60);
      if (answer !== null) { g.w16(e.vars + an * 2, answer ? 1 : 2); quiet = 1; }
      return;
    }
    if (quiet || !wasBeaten || (ptr >= box && ptr < box + 0x100)) return;
    if (boss ? e.script !== boss[5] : e.script < 3000 || e.script >= 7000) return;
    const back = tail(ptr);
    if (back === null) return;
    block = build(back);
    const bytes = block.done();
    g.emu.write('main', box, bytes);
    g.w32(e.ptr, box);
    redirected++;
    quiet = 0;
    log(`desviado en ${ptr.toString(16)} a ${box.toString(16)} (${bytes.length} bytes)`);
  };
  g.onFrame(poll);
  const waitFor = (what: string, ok: () => boolean, max: number, keys: Key[] = []) => {
    for (let i = 0; i < max; i += 20) { if (ok()) return true; g.run(4, keys); g.run(16); }
    if (ok()) return true;
    check(false, `espera agotada: ${what}`); g.shot(`${name}-${mode}-parado`); return false;
  };
  const free = () => { const f = field(); return !!f && !(p4 ? f.task || f.busy : f.busy); };
  const talk = () => { asked = 0; g.run(4, ['A']); g.run(60); };

  const fight = (win: boolean) => {
    if (!waitFor('empieza el combate', () => g.battle() !== null, 2400, ['B'])) { log('BATTLE dice', g.why()); return; }
    const b = g.battle()!;
    log('combate', b.kind, JSON.stringify(b.foes.map((x) => [x.trainer, x.mons.map((m) => [m.species, m.level])])));
    if (mode === 'niveles') check(b.foes[0].mons.some((m) => m.level === Math.max(...g.party().map((q) => q.level))), 'el rival sale con el nivel de tu equipo');
    check(b.kind === 'trainer' && b.foes[0].mons.length > 0, 'es un combate de entrenador, con su equipo');
    g.run(600); g.shot(`${name}-${mode}-2-combate`);
    const next = battleButton(60);
    let hp: number[] = b.foes.flatMap((x) => x.mons.map((m) => m.hp));
    let turns = 0, stuck = 0; const limit = Number(process.env.TOPE ?? 420);
    const from = tick;
    for (; turns < limit && !(g.battle() === null && field() !== null); turns++) {
      const now = g.battle(); if (process.env.TIRA && turns >= 60 && turns % 12 === 0 && turns < 300) g.shot(`tira-${String(turns).padStart(3, '0')}`); if (process.env.TIRA && turns === 300) process.exit(1);
      const old = hp.join();
      if (now) hp = now.foes.flatMap((x) => x.mons.map((m) => m.hp));
      stuck = hp.join() === old ? stuck + 1 : 0;
      const key = next(hp); g.run(8, [stuck % 60 > 45 ? 'B' : key]); g.run(8);
    }
    log('fotogramas de combate', tick - from, 'PS del rival', hp.join());
    if (turns === limit) { check(false, 'el combate no acaba'); g.shot(`${name}-${mode}-parado`); process.exit(1); }
    waitFor('vuelve al mapa libre', () => free(), 1500, ['B']);
    g.run(120);
    g.shot(`${name}-${mode}-3-despues`);
    log('después', JSON.stringify(field() && { map: field().map, x: field().player?.x ?? field().location?.x }), 'vencer', win);
  };

  if (mode === 'pareja') { const d = g.duel(); g.onFrame(() => { d.expect(true); poll(); d.exchange([]); }); g.run(20); await new Promise((r) => setTimeout(r, 1500)); g.run(120); log('disponible', JSON.stringify(d.available())); }
  if (mode === 'niveles') { const d = g.duel(); d.soloSettings!({ difficulty: 'Normal', bosses: 0, trainers: 0 }); g.onFrame(() => { poll(); d.exchange([]); if (d.phase() === 'challenged') d.fightAlone(); }); g.run(20); await new Promise((r) => setTimeout(r, 1500)); g.run(120); }
  const expBefore = g.party().map((m) => m.level);
  talk();
  if (!waitFor('la pregunta', () => asked > 3, 1500, ['A'])) process.exit(1);
  g.run(60); g.shot(`${name}-${mode}-1-pregunta`);
  const held = asked; g.run(300); check(asked > held && env() !== null, 'sigue esperando cinco segundos, parado');
  const map0 = field()?.map;
  if (mode === 'no') {
    answer = false; g.run(60);
    check(free(), 'al decir que no, el mapa queda libre');
    check(diff(before, story()).length === 0, `no cambia ninguna marca ni variable ${diff(before, story())}`);
    answer = null; talk(); check(waitFor('la pregunta otra vez', () => asked > 3, 1500, ['A']), 'se puede volver a preguntar');
  } else if (mode === 'sin-app') {
    app = false; for (let i = 0; i < 60 && env() && g.u32(env()!.ptr) >= box && g.u32(env()!.ptr) < box + 256; i++) g.run(10); log('caduca tras ', all, g.u32(env()?.ptr ?? box).toString(16)); g.run(20); check(!free(), 'sin la app, la frase espera al botón, como en el juego'); g.run(4, ['A']); g.run(40); check(free(), 'y al pulsarlo se suelta');
    check(diff(before, story()).length === 0, 'sin cambios en la partida');
  } else if (mode === 'estado') {
    const st = g.emu.saveState()!; g.run(200); answer = false; g.run(60); check(free(), 'contestado que no');
    answer = null; asked = 0; g.emu.loadState(st); g.run(30); check(asked > 3, 'al cargar el estado vuelve a preguntar');
    answer = true; fight(true);
  } else if (mode === 'pareja') {
    const d = g.duel();
    answer = true;
    log('fase', d.phase()); const got = waitFor('el combate retenido', () => d.phase() === 'challenged', 2400, ['B']);
    check(got, `el combate se ofrece a la pareja: ${JSON.stringify(d.challenge())?.slice(0, 200)}`);
    if (got) { d.fightAlone(); fight(true); }
  } else {
    answer = true; fight(mode !== 'perder'); if (bad) log("BATTLE", g.why());
    const now = field();
    if (mode === 'perder') check(now?.map !== map0, `al perder, al Centro (mapa ${map0} → ${now?.map})`);
    else check(now?.map === map0, 'sigue en el mismo mapa');
    const d = diff(before, story());
    log('cambios en marcas y variables', d.join(' ') || 'ninguno');
    log('niveles', expBefore.join(), '→', g.party().map((m) => m.level).join());
    if (mode === 'repetir') { answer = null; g.run(60, [walk]); talk(); check(waitFor('la segunda', () => asked > 3, 1500, ['A']), 'se le puede pedir otra revancha'); answer = true; fight(true); }
  }
  check(redirected > 0, `desviado ${redirected} veces`);
  log(bad ? `FALLOS ${bad}` : 'TODO BIEN');
  process.exit(bad ? 1 : 0);
})().catch((e) => { log(e); process.exit(1); });
