import type { MemoryView } from '@ss-link/core';
import { decodePartyPk6, type PartyMon6, PK6_PARTY_SIZE } from './pk6';

/** El motor da la dirección del primer PK6 y la cantidad. Una copia a medias invalida el equipo entero. */
export function readParty6(view: MemoryView, addr: number, count: number): PartyMon6[] | null {
  if (!Number.isInteger(count) || count < 1 || count > 6) return null;
  const team: PartyMon6[] = [];
  for (let i = 0; i < count; i++) {
    const bytes = view.bytes(addr + i * PK6_PARTY_SIZE, PK6_PARTY_SIZE);
    const mon = bytes && decodePartyPk6(bytes);
    if (!mon) return null;
    team.push(mon);
  }
  return team;
}
