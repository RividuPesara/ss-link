// Los equipos de los entrenadores, de la ROM del jugador (a/0/9/2 y a/0/9/3): para que uno con un solo Pokémon saque otro
// parecido, porque en un combate en pareja hacen falta dos, y para la dificultad.
import type { RomReader } from '@ss-link/core';
import { openNarc, romFiles } from '@ss-link/system-nds';
import { program } from '../game';
import type { Previous } from './difficulty';

export interface TrainerMon {
  species: number;
  level: number;
  form: number;
}
export interface TrainerTeam {
  trainerClass: number;
  /** Sus Pokémon llevan movimientos propios, y no los de su nivel. */
  moves: boolean;
  mons: TrainerMon[];
}

/** Un Pokémon ocupa 8 bytes: calidad, marcas, nivel, especie y forma; y detrás, si el tipo lo dice, el objeto y los movimientos. */
const MON = { size: 8, level: 2, species: 4, form: 6 };

/** `data`: tipo (bit 0, con movimientos; bit 1, con objeto), clase, qué combate es y cuántos lleva. */
export function parseTeam(data: Uint8Array, team: Uint8Array): TrainerTeam | null {
  if (data.length < 4) return null;
  const size = MON.size + (data[0] & 1 ? 8 : 0) + (data[0] & 2 ? 2 : 0);
  if (data[3] * size > team.length) return null;
  const dv = new DataView(team.buffer, team.byteOffset, team.byteLength);
  const mons = Array.from({ length: data[3] }, (_, i) => {
    const at = i * size;
    return { species: dv.getUint16(at + MON.species, true), level: dv.getUint16(at + MON.level, true), form: dv.getUint16(at + MON.form, true) };
  });
  return { trainerClass: data[1], moves: (data[0] & 1) !== 0, mons };
}

/** Los de todos, por su número, o null si la ROM no los tiene donde debe. */
export async function loadTeams(rom: RomReader): Promise<(TrainerTeam | null)[] | null> {
  const files = await romFiles(rom);
  const { trainers, teams } = program.archives;
  const [data, mons] = await Promise.all([trainers, teams].map(async (path) => {
    const file = files.open(path);
    return file && openNarc(file);
  }));
  if (!data || !mons || data.count !== mons.count) return null;
  return Promise.all(Array.from({ length: data.count }, async (_, i) => {
    const [one, team] = await Promise.all([data.file(i), mons.file(i)]);
    return one && team && parseTeam(one, team);
  }));
}

/** Hasta cuántos niveles de diferencia se prefiere a uno de la misma clase. */
const CLASS_REACH = 5;

/**
 * A quién se le pide prestado el segundo: al Pokémon de nivel más cercano, de otra especie, que lleve alguien de la misma
 * clase; y si nadie de esa clase tiene otro a `CLASS_REACH` niveles, de cualquiera. No sirve uno que a ese nivel aún no habría
 * evolucionado (un Lilligant en la Ruta 2, #415), salvo que no haya otro: sin segundo no hay combate en pareja.
 */
export function spareFor(teams: readonly (TrainerTeam | null)[], previous: Previous, trainer: number): { trainer: number; slot: number } | null {
  const own = teams[trainer];
  const only = own?.mons[0];
  if (!own || !only) return null;
  let best: { trainer: number; slot: number; rank: number; off: number } | null = null;
  for (const [t, team] of teams.entries()) {
    if (!team || t === trainer) continue;
    for (const [slot, mon] of team.mons.entries()) {
      if (mon.species === 0 || mon.species === only.species) continue;
      const off = Math.abs(mon.level - only.level);
      const tooEvolved = only.level < (previous.get(mon.species)?.level ?? 0);
      const rank = tooEvolved ? 2 : team.trainerClass === own.trainerClass && off <= CLASS_REACH ? 0 : 1;
      if (!best || rank < best.rank || (rank === best.rank && off < best.off)) best = { trainer: t, slot, rank, off };
    }
  }
  return best && { trainer: best.trainer, slot: best.slot };
}
