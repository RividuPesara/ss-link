import type { MonMove, PartyMon, StatSet } from '../mon';
import { checksum, crypt, shuffle, STAT_ORDER } from '../pk45';

const BLOCK_SIZE = 56;
const BOX_SIZE = 8 + 4 * BLOCK_SIZE;
export const MAX_SPECIES_GEN6 = 721;
/** El sexo: 0, macho; 2, no tiene. */
const FEMALE = 1;
export const PK6_PARTY_SIZE = 260;

export type PartyMon6 = PartyMon & { generation: 6 };

export function decodePartyPk6(raw: Uint8Array): PartyMon6 | null {
  if (raw.length !== PK6_PARTY_SIZE) return null;
  const buf = new Uint8Array(raw);
  const dv = new DataView(buf.buffer);
  const u16 = (at: number) => dv.getUint16(at, true);
  const key = dv.getUint32(0, true);
  // Ambos tramos empiezan con la misma clave, independiente del PID.
  crypt(buf, 8, BOX_SIZE, key);
  if (checksum(buf, BOX_SIZE) !== u16(6)) return null;
  shuffle(buf, key, true, BLOCK_SIZE);
  const species = u16(8);
  const nature = buf[0x1c];
  if (species < 1 || species > MAX_SPECIES_GEN6 || nature > 24) return null;

  // La suma no cubre el combate. En RAM hay copias con solo este tramo en claro.
  crypt(buf, BOX_SIZE, PK6_PARTY_SIZE, key);
  const level = buf[0xec];
  const hp = u16(0xf0);
  const maxHp = u16(0xf2);
  if (dv.getUint32(0xe8, true) > 0xfff || level < 1 || level > 100 || maxHp < 1 || maxHp > 999 || hp > maxHp) return null;

  let nickname = '';
  for (let i = 0; i < 12; i++) {
    const unit = u16(0x40 + i * 2);
    if (!unit) break;
    nickname += String.fromCharCode(unit);
  }
  const moves: MonMove[] = [];
  for (let i = 0; i < 4; i++) {
    const id = u16(0x5a + i * 2);
    if (id) moves.push({ id, pp: buf[0x62 + i] });
  }
  const ivWord = dv.getUint32(0x74, true);
  const stats = {} as StatSet;
  const evs = {} as StatSet;
  const ivs = {} as StatSet;
  STAT_ORDER.forEach((stat, i) => {
    stats[stat] = u16(0xf2 + i * 2);
    evs[stat] = buf[0x1e + i];
    ivs[stat] = (ivWord >>> (5 * i)) & 31;
  });
  return {
    generation: 6,
    pid: dv.getUint32(0x18, true),
    species, nickname, level, hp, maxHp, nature, stats, evs, ivs, moves,
    item: u16(0x0a),
    ability: buf[0x14],
    ...(buf[0x15] === 4 ? { hiddenAbility: true } : {}),
    ...((buf[0x1d] >>> 1 & 3) === FEMALE ? { female: true } : {}),
    form: buf[0x1d] >>> 3,
    egg: !!(ivWord & (1 << 30)),
  };
}
