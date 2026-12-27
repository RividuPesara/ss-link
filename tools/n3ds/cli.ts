// Comprueba Pokémon X e Y (motor de la 6.ª generación) con el juego real y una COPIA de una partida: arranca hasta el mapa y mira
// el equipo, la posición y los nombres y el sitio en el idioma de esa partida; saca de la ROM los iconos de todas las
// especies y formas, y busca los de tu equipo, píxel a píxel, en la pantalla de guardar; vuelve a un estado; escribe
// datos y código en el juego y vuelve atrás; y guarda desde el
// menú, apaga y sigue con lo guardado. Con otra copia, apuntada en una calle de Luminalia, repara la partida (ADR 0077),
// sigue dentro del edificio y sale a esa calle.
// Uso (desde la raíz): pnpm --filter @ss-link/tools n3ds -- <rom> <copia del archivo main> <carpeta-salida>
// La partida: en el mapa, y donde no haya nadie ni nada delante (se pulsa A de más).
// Las capturas llevan dibujos del juego: no las subas al repositorio.
import { openEmulator } from '@ss-link/adapter-libretro-desktop';
import { identifyRom, isUnavailable, MEMORY, PortRegistry, ROM, SAVE_REPAIR, startSession, type VideoFrame } from '@ss-link/core';
import { abilityName, crc16, GAME_TEXT, lookOf, moveName, type NameKind, PARTY, POSITION, speciesName, SPRITES } from '@ss-link/family-pokemon';
import { n3dsSystem } from '@ss-link/system-3ds';
import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { plugins } from '../../apps/desktop/src/plugins';
import { romFile } from '../../apps/desktop/src/engine/rom-file';
import { saveFile, streets } from '../../packages/engines/pokemon-gen6/src/game';
import { inputState } from '../headless/input';
import { png } from '../headless/png';
import { findSprite } from '../sprites/compare';

const from = process.env.INIT_CWD ?? process.cwd();
const [romPath, savPath, outDir] = process.argv.slice(2).filter((a) => !a.startsWith('--')).map((a) => resolve(from, a));
if (!outDir) {
  console.error('Uso: pnpm --filter @ss-link/tools n3ds -- <rom> <copia del archivo main> <carpeta-salida>');
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });

/** Las especies de la 6.ª generación. */
const SPECIES = 721;
/** Más formas de las que tiene ninguna: de la que no existe sale el icono normal. */
const FORMS = 30;
/** Fotogramas hasta el título, y los que se dan para llegar de él al mapa. */
const TO_TITLE = 300;
const TO_MAP = 1500;
/** «Guardar» en el menú: dónde se toca, en la pantalla de abajo. */
const SAVE = [60, 180] as const;
/** Dónde está tu equipo en la pantalla de guardar, en la imagen entera. Los iconos caben justos. */
const TEAM = { x: 40, y: 345, width: 320, height: 55 };
/**
 * Para comprobar que se escribe código: el salto del bucle principal que el juego da una vez por fotograma, a dónde va, y
 * dónde se ponen el código de prueba y su contador. Que ese sitio esté libre no está demostrado: se vuelve atrás enseguida.
 */
const LOOP = { site: 0x106730, to: 0x15f860, code: 0x53bf00, counter: 0x661f00 };
/** Con esto, solo arranca y mira que sigue en ese sitio. */
const SAME = '--sigue-en=';
/** Con esto, repara la partida y sale del edificio en el que la deja. */
const REPAIR = '--reparar';
/** La calle de la prueba, la del fallo que se conoce (#445). */
const STREET = 64;
/** Los iconos se mueven: se mira un rato, hasta ver cada uno quieto. */
const LOOKS = 40;

let failures = 0;
function check(ok: boolean, what: string): void {
  if (!ok) failures++;
  console.log(`${ok ? 'bien' : 'MAL '} ${what}`);
}

/** Lo que hay que cerrar para que el proceso acabe: con un juego abierto, el núcleo no lo deja. */
let closeGame = () => {};
const plain = { ...plugins, features: [] };

/** El juego en marcha con esa partida, ya en el mapa. */
async function play(saved: Uint8Array) {
  const work = mkdtempSync(join(outDir, 'core-'));
  const rom = romFile(romPath);
  // Sin la huella, que obliga a leer la ROM entera: la versión se conoce igual por su código.
  const id = await identifyRom(rom, romPath, plain);
  if (!id?.match) throw new Error('Ningún motor reconoce la ROM');
  const emu = openEmulator(n3dsSystem, resolve(__dirname, '..', '..', 'cores'), { system: work, save: work });
  let frame: VideoFrame | null = null;
  emu.onVideo((f) => (frame = { ...f, rgba: f.rgba.slice() }));
  emu.load(null, romPath);
  if (!emu.writeSaveRam(saved)) throw new Error('El emulador no aceptó la partida');
  const ports = new PortRegistry();
  ports.set(MEMORY, emu);
  ports.set(ROM, rom);
  const session = startSession(id, plain, ports);
  const cap = session.ctx.capabilities;
  let frames = 0;
  const run = async (n: number) => {
    for (let i = 0; i < n; i++) {
      emu.runFrame(i === n - 1);
      session.ctx.events.emit('frame', ++frames);
    }
    await new Promise((r) => setImmediate(r));
  };
  const press = async (button: string, after: number) => {
    emu.setInput(inputState([button]));
    await run(6);
    emu.setInput(inputState([]));
    await run(after);
  };
  const touch = async (point: readonly [number, number], after: number) => {
    emu.setInput(inputState([], point, n3dsSystem.screens));
    await run(6);
    emu.setInput(inputState([]));
    await run(after);
  };
  const position = () => {
    const reader = cap.get(POSITION);
    const now = isUnavailable(reader) ? reader : reader.read();
    return isUnavailable(now) ? null : now;
  };
  const party = () => {
    const reader = cap.get(PARTY);
    const now = isUnavailable(reader) ? reader : reader.read();
    return isUnavailable(now) ? [] : now.mons;
  };
  const shot = (name: string) => void (frame && png(join(outDir, `${name}.png`), frame));
  closeGame = () => {
    closeGame = () => {};
    session.dispose();
    emu.unload();
    rmSync(work, { recursive: true, force: true, maxRetries: 5 });
  };

  await run(TO_TITLE);
  while (!position() && frames < TO_TITLE + TO_MAP) await press('A', 30);
  if (!position()) {
    shot('parado');
    throw new Error('No ha llegado al mapa: mira parado.png');
  }
  // Avisa de que la partida viene de otra consola, y hasta que se cierra el aviso el menú no se abre.
  await run(200);
  for (let i = 0; i < 4; i++) await press('A', 60);
  return { cap, emu, party, position, press, run, shot, touch, image: () => frame };
}

function part({ rgba, width }: VideoFrame, area: typeof TEAM) {
  const rows = Array.from({ length: area.height }, (_, y) => rgba.subarray(((area.y + y) * width + area.x) * 4, ((area.y + y) * width + area.x + area.width) * 4));
  const out = new Uint8ClampedArray(area.width * area.height * 4);
  rows.forEach((row, y) => out.set(row, y * area.width * 4));
  return { rgba: out, width: area.width, height: area.height };
}

const words = (...values: number[]) => new Uint8Array(Uint32Array.from(values).buffer);
/** Un salto de ARM: `b` (0xea) o `bl` (0xeb). */
const jump = (op: number, from: number, to: number) => ((op << 24) | (((to - from - 8) >> 2) & 0xffffff)) >>> 0;
/** Suma `step` al contador y sigue con lo que el juego iba a hacer. */
const counting = (step: number) =>
  // push {r0, r1}; ldr r0, =counter; ldr r1, [r0]; add r1, #step; str r1, [r0]; pop {r0, r1}; b to
  words(0xe92d0003, 0xe59f0010, 0xe5901000, 0xe2811000 | step, 0xe5801000, 0xe8bd0003, jump(0xea, LOOP.code + 24, LOOP.to), LOOP.counter);

/** Escribe datos y código en el juego, mira que lo ejecuta y vuelve atrás. */
async function writing({ emu, run }: Awaited<ReturnType<typeof play>>): Promise<void> {
  const read = (address: number, length = 4) => emu.read('main', { address, length });
  const count = () => read(LOOP.counter)?.u32(LOOP.counter) ?? NaN;
  const [site, block, counter] = [read(LOOP.site), read(LOOP.code, counting(1).length), read(LOOP.counter)];
  const free = (view: typeof block) => !!view?.raw.every((b) => !b);
  const known = site?.u32(LOOP.site) === jump(0xeb, LOOP.site, LOOP.to) && free(block) && free(counter);
  check(known, 'el bucle del juego y el sitio de la prueba, como se esperaba');
  if (!known || !site) return;

  const zones = emu.zones().sort((a, b) => a.address - b.address);
  const last = zones.find((zone, i) => zones[i + 1] && zones[i + 1].address > zone.address + zone.length);
  check(!!last, 'hay un hueco en la memoria');
  if (!last) return;
  const edge = last.address + last.length - 4;
  const before = read(edge)!.raw;
  check(!emu.write('main', edge, new Uint8Array(8).fill(0xaa)) && Buffer.compare(read(edge)!.raw, before) === 0, 'lo que cruza un hueco no se escribe');

  const moment = emu.checkpoint();
  check(!!moment, 'guardar el momento');
  if (!moment) return;
  check(emu.write('main', LOOP.counter, words(1000)) && count() === 1000, 'escribir y leer lo escrito');
  const hook = { address: LOOP.site, bytes: words(jump(0xeb, LOOP.site, LOOP.code)) };
  const put = emu.writeCode('main', [{ address: LOOP.code, bytes: counting(1) }, hook]);
  await run(60);
  check(put && count() === 1060, `el juego ejecuta código nuestro: ${count() - 1000} veces en 60 fotogramas`);
  const changed = emu.writeCode('main', [{ address: LOOP.code, bytes: counting(3) }]);
  await run(60);
  check(changed && count() === 1240, `y el nuevo, si se cambia: ${count() - 1060} en otros 60, de tres en tres`);
  const back = moment.back();
  const undone = Buffer.compare(read(LOOP.site)!.raw, site.raw) === 0 && free(read(LOOP.code, counting(1).length));
  await run(60);
  check(back && undone && count() === 0, 'volver atrás deja el juego como estaba, y sigue');
}

const where = (p: { mapId: number; x: number; y: number } | null) => (p ? `mapa ${p.mapId} (${p.x},${p.y})` : 'fuera del mapa');

async function main(): Promise<void> {
  const game = await play(readFileSync(savPath));
  const start = game.position();
  const team = game.party();
  game.shot('mapa');
  check(team.length > 0, `equipo: ${team.map((m) => `${speciesName(m.species)} nv. ${m.level} ${m.hp}/${m.maxHp}`).join(', ')}`);

  const text = game.cap.get(GAME_TEXT);
  if (isUnavailable(text)) throw new Error(text.reason);
  for (const kind of ['move', 'ability', 'item'] satisfies NameKind[]) {
    const names = await text.names(kind);
    check(!!names && names.length > 100, `${kind}: ${names?.length ?? 0} nombres (${names?.slice(1, 4).join(', ')})`);
  }
  const [moves, abilities] = [await text.names('move'), await text.names('ability')];
  for (const m of team) {
    const own = m.moves.filter((move) => move.id > 0).map((move) => moves?.[move.id]);
    const ability = abilities?.[m.ability];
    check(own.length > 0 && own.every(Boolean) && !!ability, `${m.nickname}: ${own.join(', ')} · ${ability} (la app: ${m.moves.map((move) => moveName(move.id)).filter(Boolean).join(', ')} · ${abilityName(m.ability)})`);
  }
  const place = start && (await text.place?.(start.mapId));
  check(!!place, `sitio: ${where(start)} → «${place}»`);

  const sprites = game.cap.get(SPRITES);
  if (isUnavailable(sprites)) throw new Error(sprites.reason);
  const looks = Array.from({ length: SPECIES * FORMS }, (_, i) => ({ species: Math.floor(i / FORMS) + 1, form: i % FORMS, egg: false }));
  const missing = (await Promise.all(looks.map((look) => sprites.icon(look)))).flatMap((icon, i) => (icon ? [] : [`${looks[i].species}-${looks[i].form}`]));
  check(!missing.length && !!(await sprites.icon({ species: 1, form: 0, egg: true })), `iconos de ${SPECIES} especies con sus formas, y el huevo${missing.length ? `: faltan ${missing.slice(0, 20).join(', ')}` : ''}`);

  const state = game.emu.saveState();
  await game.run(120);
  check(!!state && game.emu.loadState(state), 'volver a un estado');
  await game.run(200);
  check(where(game.position()) === where(start) && game.party().length === team.length, `tras volver: ${where(game.position())}, ${game.party().length} en el equipo`);
  await writing(game);

  await game.press('X', 120);
  await game.touch(SAVE, 200);
  game.shot('guardar');
  const icons = await Promise.all(team.map((m) => sprites.icon(lookOf(m))));
  const best = team.map(() => Infinity);
  for (let n = 0; n < LOOKS && best.some((missed) => missed > 0); n++, await game.run(3)) {
    const now = game.image();
    if (now) icons.forEach((icon, i) => icon && best[i] && (best[i] = Math.min(best[i], findSprite(part(now, TEAM), icon).missed)));
  }
  team.forEach((m, i) => check(best[i] === 0, `icono de ${speciesName(m.species)}, como lo pinta el juego${best[i] ? `: le faltan ${best[i]} píxeles` : ''}`));

  for (let i = 0; i < 6; i++) await game.press('A', 100);
  game.shot('guardado');
  const after = game.emu.saveRam();
  const saved = !!after && Buffer.compare(after, readFileSync(savPath)) !== 0;
  check(saved, 'guardar desde el menú del juego');
  const repair = game.cap.get(SAVE_REPAIR); // al cerrar ya no está
  closeGame();
  if (!saved) return;

  const repaired = isUnavailable(repair) ? null : repair.repair(onStreet(after));
  check(!!repaired, 'reparar una partida guardada en una calle de Luminalia');
  await Promise.all([again('guardada', after, `${SAME}${where(start)}`), ...(repaired ? [again('reparada', repaired, REPAIR)] : [])]);
}

/** Otro arranque, con esa partida. Cada uno necesita su proceso, como en la app. */
async function again(name: string, saved: Uint8Array, mode: string): Promise<void> {
  const path = join(outDir, `${name}.main`);
  writeFileSync(path, saved);
  const args = [...process.execArgv, __filename, romPath, path, outDir, mode];
  const { failed, stdout, stderr } = await new Promise<{ failed: boolean; stdout: string; stderr: string }>((done) =>
    execFile(process.execPath, args, { encoding: 'utf8' }, (err, stdout, stderr) => done({ failed: !!err, stdout, stderr })),
  );
  console.log(stdout.split(/\r?\n/).filter((line) => /^(bien|MAL )/.test(line)).join('\n'));
  if (failed) check(false, `seguir con la partida ${name}: ${stderr.trim()}`);
}

/** Una copia de la partida que dice estar en esa calle. Solo sirve para repararla: el sitio exacto no se cambia. */
function onStreet(saved: Uint8Array): Uint8Array {
  const { place, table, entrySize } = saveFile;
  const out = Uint8Array.from(saved);
  const v = new DataView(out.buffer);
  for (const { map } of place.copies) v.setUint16(place.at + map, STREET, true);
  v.setUint16(table + 4 + place.id * entrySize + 6, crc16(out.subarray(place.at, place.at + place.size)), true);
  return out;
}

/** El arranque con la partida reparada: dentro del edificio, se puede andar y se sale a la calle. */
async function goOut(): Promise<void> {
  const game = await play(readFileSync(savPath));
  const inside = game.position();
  game.shot('reparada');
  check(inside?.mapId === streets[STREET]?.map && game.party().length > 0, `la reparada sigue dentro de un edificio: ${where(inside)}, con ${game.party().map((m) => speciesName(m.species)).join(', ')}`);
  for (let i = 0; i < 8 && game.position()?.mapId !== STREET; i++) await game.press('DOWN', 60);
  await game.run(200);
  game.shot('calle');
  check(game.position()?.mapId === STREET, `y se sale a la calle: ${where(game.position())}`);
  closeGame();
}

/** El arranque con lo que se acaba de guardar. */
async function goOn(expected: string): Promise<void> {
  const game = await play(readFileSync(savPath));
  game.shot('otra-vez');
  check(where(game.position()) === expected && game.party().length > 0, `con lo guardado sigue en ${where(game.position())}, con ${game.party().map((m) => speciesName(m.species)).join(', ')}`);
  closeGame();
}

const same = process.argv.find((a) => a.startsWith(SAME));
(same ? goOn(same.slice(SAME.length)) : process.argv.includes(REPAIR) ? goOut() : main())
  .then(() => {
    console.log(failures ? `${failures} no están bien` : 'todo bien');
    process.exit(failures ? 1 : 0);
  })
  .catch((err: Error) => {
    console.error(err);
    closeGame();
    process.exit(1);
  });
