import gen3 from '../data/items-gen3-es.json';
import gen4 from '../data/items-es.json';
import gen5 from '../data/items-gen5-es.json';
import gen6 from '../data/items-gen6-es.json';
import type { Generation } from './generation';

const NAMES = gen4 as string[];
/** Lo que cambia en Blanco y Negro: los objetos nuevos y los pocos números que significan otra cosa (vacío: no se usa). */
const GEN5 = gen5 as Record<string, string>;

const MAX: Record<Generation, number> = { 3: gen3.length - 1, 4: NAMES.length - 1, 5: Math.max(...Object.keys(GEN5).map(Number)), 6: gen6.length - 1 };

/** El último objeto de Esmeralda, HeartGold y SoulSilver, Blanco y Negro o X e Y. */
export const itemMax = (generation: Generation): number => MAX[generation];

/** Nombre en español de un objeto, por su número en los juegos de esa generación, o null si no lo es. */
export function itemName(id: number, generation: Generation = 4): string | null {
  if (!Number.isInteger(id) || id <= 0) return null;
  if (generation === 3) return gen3[id] || null;
  if (generation === 6) return gen6[id] || null;
  return (generation === 5 ? (GEN5[id] ?? NAMES[id]) : NAMES[id]) || null;
}

/** Las que tienen su propia numeración: la de Blanco y Negro sigue la de la 4.ª, salvo unos pocos números. */
const apart = (generation: Generation) => generation === 3 || generation === 6;

/** Si ese número puede ser otro objeto en la otra generación: siempre, si una de las dos numera a su manera; entre la 4.ª y la 5.ª, los que cambian (la 4.ª puede no usarlos). */
export const itemDiffers = (id: number, a: Generation, b: Generation): boolean => a !== b && (apart(a) || apart(b) || (id <= MAX[4] && id in GEN5));
