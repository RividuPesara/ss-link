// La historia de una partida de X o Y (ADR 0030): dónde está cada dato. De momento solo se lee; por eso el motor aún no ofrece
// `STORY`, y emparejarse no se puede. Lo usan las herramientas (`testing.ts`).
import { unavailable } from '@ss-link/core';
import { decodeName6, type StoryReading, type StoryRun, storyReader } from '@ss-link/family-pokemon';
import { mapItems, program } from '../game';
import { bytes, follow, type Game, running } from '../readers';
import { hasBlocks } from '../save-file';
import { BOSSES } from './bosses';
import { TRAINERS } from './trainers';

const { blocks, id: storyId, profile, badges, vars, flags, trainerFlag, pockets } = program.story;
type Name = keyof typeof blocks;
const NAMES = Object.keys(blocks) as Name[];

class Reading implements StoryReading {
  private readonly parts: Record<Name, DataView>;

  /** `part`: cada bloque, entero. */
  constructor(part: (name: Name) => Uint8Array) {
    this.parts = Object.fromEntries(NAMES.map((name) => {
      const raw = part(name);
      return [name, new DataView(raw.buffer, raw.byteOffset, raw.byteLength)];
    })) as Record<Name, DataView>;
  }

  run(): StoryRun | null {
    const { trainer } = this.parts;
    const name = decodeName6(Uint16Array.from({ length: profile.nameChars }, (_, i) => trainer.getUint16(profile.name + i * 2, true)));
    return name ? { story: storyId, name, trainerId: trainer.getUint32(profile.trainerId, true) } : null;
  }

  badges = () => this.parts.misc.getUint8(badges);
  flag = (flag: number) => flag > 0 && flag < mapItems.flags.count && ((this.parts.events.getUint8(flags + (flag >> 3)) >> (flag & 7)) & 1) === 1;
  hasBeaten = (trainer: number) => this.flag(trainerFlag + trainer);
  variable = (id: number) => this.parts.events.getUint16(2 * (id - vars.first), true);
  hasItem = (item: number) => [pockets.key, pockets.machines].some(({ at, slots }) => Array.from({ length: slots }, (_, i) => this.parts.bag.getUint16(at + i * 4, true)).includes(item));
}

/** `file`: el archivo de la partida, con lo último que ha guardado el juego (`Emulator.saveRam`). */
export function readStory(game: Game, file: () => Uint8Array | null) {
  const { cannotRead, notStarted, story } = game.texts;
  return storyReader({ bosses: BOSSES.map((b) => ({ ...b, name: story.bosses[b.key] })), trainers: TRAINERS }, {
    open() {
      const at = running(game);
      if (typeof at !== 'number') return at;
      const data = follow(game, at + program.gameData);
      const parts = data && NAMES.map((name) => bytes(game, data + blocks[name].memory, blocks[name].size));
      if (!parts || parts.includes(null)) return unavailable(cannotRead);
      const save = new Reading((name) => parts[NAMES.indexOf(name)]!);
      return save.run() ? { save } : unavailable(notStarted);
    },
    saved() {
      const now = file();
      if (!now) return unavailable(cannotRead);
      if (!hasBlocks(now, Object.values(blocks))) return null;
      return new Reading((name) => now.subarray(blocks[name].at, blocks[name].at + blocks[name].size));
    },
  });
}
