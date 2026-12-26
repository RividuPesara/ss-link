import { MemoryView } from '@ss-link/core';
import { expect, test } from 'vitest';
import { crypt } from '../pk45';
import { readParty6 } from './party';
import { decodePartyPk6 } from './pk6';

// Datos sintéticos. La clave elige BCDA, mientras que el PID elegiría ABCD.
function pk6(species = 653, plainBattle = false) {
  const key = 0x12001;
  const buf = new Uint8Array(260);
  const dv = new DataView(buf.buffer);
  const put = (at: number, value: number) => dv.setUint16(at, value, true);
  dv.setUint32(0, key, true);
  put(8, species);
  put(10, 17);
  buf.set([66, 4], 0x14);
  dv.setUint32(0x18, 123, true);
  buf.set([14, 16, 1, 2, 3, 4, 5, 6], 0x1c);
  'Fénix'.split('').forEach((c, i) => put(0x40 + i * 2, c.charCodeAt(0)));
  put(0x5a, 10);
  put(0x5e, 52);
  buf.set([33, 0, 20], 0x62);
  dv.setUint32(0x74, 31 | (7 << 15) | (1 << 30), true);
  let sum = 0;
  for (let i = 8; i < 232; i += 2) sum += dv.getUint16(i, true);
  put(6, sum);
  const a = buf.slice(8, 64);
  buf.copyWithin(8, 64, 232);
  buf.set(a, 176);
  crypt(buf, 8, 232, key);
  buf[0xec] = 5;
  [18, 20, 10, 9, 13, 12, 10].forEach((v, i) => put(0xf0 + i * 2, v));
  if (!plainBattle) crypt(buf, 232, 260, key);
  return buf;
}

function viewOf(...mons: Uint8Array[]) {
  const raw = new Uint8Array(3 + 260 * mons.length);
  mons.forEach((mon, i) => raw.set(mon, 3 + 260 * i));
  return new MemoryView({ name: 'equipo', base: 100, size: raw.length }, raw);
}

test('lee solo la cantidad pedida desde el primer PK6 sin modificar la memoria', () => {
  const view = viewOf(pk6(), pk6(656), pk6(650));
  const before = view.raw.slice();
  const team = readParty6(view, 103, 2);
  expect(team?.map((mon) => mon.species)).toEqual([653, 656]);
  expect(team?.[0]).toEqual({
    generation: 6, species: 653, pid: 123, item: 17, ability: 66, hiddenAbility: true,
    nickname: 'Fénix', level: 5, nature: 14, form: 2, egg: true, hp: 18, maxHp: 20,
    moves: [{ id: 10, pp: 33 }, { id: 52, pp: 20 }],
    stats: { hp: 20, atk: 10, def: 9, spe: 13, spa: 12, spd: 10 },
    ivs: { hp: 31, atk: 0, def: 0, spe: 7, spa: 0, spd: 0 },
    evs: { hp: 1, atk: 2, def: 3, spe: 4, spa: 5, spd: 6 },
  });
  expect(view.raw).toEqual(before);
});

test('descarta el equipo entero si solo la zona de combate del segundo está en claro', () => {
  expect(readParty6(viewOf(pk6(), pk6(656, true)), 103, 2)).toBeNull();
});

test('rechaza cantidades inválidas y equipos truncados', () => {
  const view = viewOf(pk6());
  for (const count of [0, -1, 1.5, 2, 7]) expect(readParty6(view, 103, count)).toBeNull();
});

test('rechaza una caja sin datos de combate, especie imposible, suma incorrecta y PS imposibles', () => {
  expect(decodePartyPk6(pk6().slice(0, 232))).toBeNull();
  expect(decodePartyPk6(pk6(722))).toBeNull();
  for (const offset of [64, 0xf1, 0xf3]) {
    const bad = pk6();
    bad[offset] ^= 0x80;
    expect(decodePartyPk6(bad)).toBeNull();
  }
});
