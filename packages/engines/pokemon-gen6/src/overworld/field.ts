// El mapa en marcha y sus personajes, leídos de la memoria (`program.map`).
import type { ActorLook } from '@ss-link/family-pokemon';
import type { Vec3 } from '@ss-link/system-3ds';
import { program } from '../game';
import { bytes, type Game, modules, playerCopy } from '../readers';

const { player: PLAYER, controller: CONTROLLER, map: MAP } = program;
const C = MAP.character;

export interface MapCharacter {
  at: number;
  id: number;
  /** El número y la zona, juntos: con ello se sabe si ese hueco sigue siendo el mismo personaje. */
  tag: number;
  model: number;
  /** Ya está montado: antes no se le puede mover. */
  ready: boolean;
  unsaved: boolean;
  /** Le falta su modelo: no se dibuja. */
  bare: boolean;
  position: Vec3;
  /** Lo que lleva de cómo está puesto, para devolvérselo con otra posición. */
  transform: Uint8Array;
  facing: number;
  action: number;
  finished: boolean;
}

export interface Field {
  map: number;
  /** Hay un evento en marcha: el jugador no puede moverse. */
  busy: boolean;
  manager: number;
  /** Cuántos huecos hay libres para otro personaje. */
  free: number;
  characters: MapCharacter[];
  player: { position: Vec3; facing: number; look: ActorLook | null; running: boolean; form: number };
  /** La matriz con la que se dibuja el mapa. */
  camera: Float32Array | null;
}

const viewOf = (raw: Uint8Array | null) => raw && new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
const vector = (view: DataView, at: number): Vec3 => [view.getFloat32(at, true), view.getFloat32(at + 4, true), view.getFloat32(at + 8, true)];
/** Más huecos de los que hay en X e Y (32): si dice más, no es el gestor. */
const MAX_SLOTS = 64;

/** Null: no hay mapa, o el jugador aún no está puesto en él. */
export function readField(game: Game): Field | null {
  const at = modules(game).get(program.fieldModule);
  const copy = at === undefined ? null : playerCopy(game, at);
  if (!copy) return null;
  const position = vector(copy.view, PLAYER.position);
  // Al volver de un combate está todo a cero, y en las calles de Luminalia puede quedarse en la esquina (#445).
  if (!position.every(Number.isFinite) || position[0] < program.tile || position[2] < program.tile) return null;

  const controller = viewOf(bytes(game, copy.controller, CONTROLLER.form + 1));
  const manager = controller?.getUint32(CONTROLLER.manager, true);
  const head = manager ? viewOf(bytes(game, manager, MAP.slotCount + 2)) : null;
  if (!controller || !manager || !head) return null;
  const [slots, count] = [head.getUint32(MAP.slots, true), head.getUint16(MAP.slotCount, true)];
  const pool = slots && count > 0 && count <= MAX_SLOTS ? viewOf(bytes(game, slots, count * C.size)) : null;
  if (!pool) return null;

  const characters: MapCharacter[] = [];
  let look: ActorLook | null = null;
  for (let i = 0; i < count; i++) {
    const [o, address] = [i * C.size, slots + i * C.size];
    const status = pool.getUint32(o + C.status, true);
    if (!(status & C.used)) continue;
    const model = pool.getUint16(o + C.model, true);
    if (address === copy.character) look = MAP.looks[model] ?? null;
    const more = pool.getUint32(o + C.more, true);
    characters.push({
      at: address,
      id: pool.getUint16(o + C.id, true),
      tag: pool.getUint32(o + C.id, true),
      model,
      ready: (status & C.ready) !== 0,
      unsaved: (more & C.unsaved) !== 0,
      bare: pool.getUint32(o + C.drawing, true) === 0,
      position: vector(pool, o + C.transform + C.position),
      transform: new Uint8Array(pool.buffer, pool.byteOffset + o + C.transform, C.transformSize),
      facing: pool.getUint16(o + C.facing, true),
      action: pool.getUint16(o + C.action, true),
      finished: pool.getUint32(o + C.actionState, true) === C.finished,
    });
  }

  // Sin poder leerlo, mejor creer que lo hay: entonces no se crea a nadie.
  const events = copy.view.getUint32(PLAYER.event, true);
  const event = events ? viewOf(bytes(game, events, 4)) : null;
  const camera = head.getUint32(MAP.camera, true);
  const matrix = camera ? viewOf(bytes(game, camera + MAP.matrix, 64)) : null;
  return {
    map: copy.view.getUint16(PLAYER.map, true),
    busy: event?.getUint32(0, true) !== 0,
    manager,
    free: count - characters.length,
    characters,
    player: {
      position,
      facing: copy.view.getUint16(PLAYER.facing, true),
      look,
      running: (controller.getUint32(CONTROLLER.flags, true) & CONTROLLER.running) !== 0,
      form: controller.getUint8(CONTROLLER.form),
    },
    camera: matrix && Float32Array.from({ length: 16 }, (_, i) => matrix.getFloat32(i * 4, true)),
  };
}
