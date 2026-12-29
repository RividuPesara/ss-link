import type { MemoryView } from '@ss-link/core';
import { decodePartyPk3, isBadEgg3, type PartyMon3, PK3_PARTY_SIZE } from './pk3';

const CAPACITY = 6;

/**
 * Lee el equipo de la 3.ª generación: `count` Pokémon seguidos desde `addr`. El juego guarda la cantidad en otro sitio, así que la
 * da el motor. Null si la cantidad es imposible o el equipo se sale de la memoria.
 *
 * Como en las demás generaciones, el juego descifra cada Pokémon en su sitio: uno a medias sigue como estaba en `before`, la
 * lectura anterior (se reconoce por su PID, que no va cifrado), y si no estaba se omite.
 */
export function readParty3(view: MemoryView, addr: number, count: number, before: readonly PartyMon3[] = []): PartyMon3[] | null {
  if (!Number.isInteger(count) || count < 0 || count > CAPACITY || !view.contains(addr, CAPACITY * PK3_PARTY_SIZE)) return null;
  const mons: PartyMon3[] = [];
  for (let i = 0; i < count; i++) {
    const at = addr + i * PK3_PARTY_SIZE;
    const raw = view.bytes(at, PK3_PARTY_SIZE);
    const mon = raw && (decodePartyPk3(raw) ?? (isBadEgg3(raw) ? null : before.find((m) => m.pid === view.u32(at))));
    if (mon) mons.push(mon);
  }
  return mons;
}
