import table from '../../data/text3.json';

/** Tablas de caracteres de la 3.ª generación (de PKHeX, GPLv3), un byte por letra: la de los juegos occidentales y la japonesa. */
const { int: INT, jp: JP } = table as Record<'int' | 'jp', (string | null)[]>;
const TERMINATOR = 0xff;
const INVALID = 0xac; // '?'

const REVERSE = new Map<string, number>();
INT.forEach((ch, i) => {
  if (ch !== null && !REVERSE.has(ch)) REVERSE.set(ch, i);
});

/** `japanese`: el texto es de un juego japonés (de otro idioma, los mismos bytes son otras letras). */
export function decodeText3(bytes: Uint8Array, japanese = false): string {
  let s = '';
  for (const b of bytes) {
    if (b === TERMINATOR) break;
    s += (japanese ? JP : INT)[b] ?? '?';
  }
  return s;
}

/** Con la tabla occidental, y con su terminador. */
export const encodeText3 = (s: string): Uint8Array => Uint8Array.from([...Array.from(s, (c) => REVERSE.get(c) ?? INVALID), TERMINATOR]);
