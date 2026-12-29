// Las versiones de Blanco y Negro como datos (ADR 0008). Para añadir una: un JSON en versions/ y una línea aquí.
import { games } from '../game';
import { hex } from '../num';
import blackEs from '../../versions/black-es.json';
import whiteEn from '../../versions/white-en.json';
import whiteEs from '../../versions/white-es.json';

export interface GameVersion {
  id: string;
  label: string;
  sha1: string;
  gameId: string;
  gameCode: string;
  language: string;
  /** Dirección fija con el puntero a lo que gestiona la partida guardada. Lo hay desde que arranca. */
  savePointer: number;
  /** Dirección fija con el puntero a los datos del juego en marcha. Nulo en el título y en la introducción. */
  gamePointer: number;
  /** Dirección fija con el puntero al combate en marcha. Es del trozo de código 93: fuera de un combate puede haber cualquier cosa. */
  battlePointer: number;
  /** Dirección fija con los botones que se están pulsando. No está en nada de lo que señalan los punteros. */
  heldButtons: number;
  /** Los enjambres, en el orden del juego: el mapa y la especie. */
  outbreaks: [map: number, species: number][];
}

const ADDRESSES = ['savePointer', 'gamePointer', 'battlePointer', 'heldButtons'] as const;
type Address = (typeof ADDRESSES)[number];
type VersionJson = Omit<GameVersion, Address | 'outbreaks'> & Record<Address, string> & { outbreaks: number[][] };

/** Convierte los JSON en datos validados. Lanza si alguno está mal o sin rellenar. */
export function parseVersions(raw: VersionJson[]): GameVersion[] {
  return raw.map((v) => {
    if (!games.find((g) => g.id === v.gameId)?.prefixes.some((p) => v.gameCode.startsWith(p))) throw new Error(`Datos del juego: ${v.id}.gameId no es el de su código`);
    const addresses = Object.fromEntries(ADDRESSES.map((a) => [a, hex(v[a], `${v.id}.${a}`)])) as Record<Address, number>;
    const outbreaks = v.outbreaks.map((pair): [number, number] => {
      if (pair.length !== 2 || !pair.every(Number.isInteger)) throw new Error(`Datos del juego: ${v.id}.outbreaks no son parejas de mapa y especie`);
      return [pair[0], pair[1]];
    });
    return { ...v, ...addresses, outbreaks, sha1: v.sha1.toLowerCase() };
  });
}

export const loadVersions = (): GameVersion[] => parseVersions([whiteEs, blackEs, whiteEn]);
