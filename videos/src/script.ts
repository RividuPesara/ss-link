/** Una palabra del guion y los segundos en los que suena. */
export interface Word { readonly text: string; readonly start: number; readonly end: number }

/** Segundos de silencio detrás de una palabra, según cómo acaba. */
const pause = (word: string): number => (/[.?!]$/.test(word) ? 0.38 : /,$/.test(word) ? 0.2 : 0.04);

/** Los tiempos de un guion que aún no tiene voz, a ojo: sirven para montar mudo. Con la voz grabada se usan los suyos. */
export function estimate(text: string): Word[] {
  let now = 0;
  return text.split(/\s+/).filter(Boolean).map((word) => {
    const start = now;
    const end = start + 0.11 + 0.036 * word.replace(/[^\p{L}\p{N}]/gu, '').length;
    now = end + pause(word);
    return { text: word, start, end };
  });
}

/** Las frases del subtítulo: se parte en cada signo de puntuación. */
export function phrases(words: readonly Word[]): Word[][] {
  const out: Word[][] = [[]];
  for (const word of words) {
    out.at(-1)!.push(word);
    if (/[.,?!]$/.test(word.text)) out.push([]);
  }
  return out.filter((p) => p.length);
}

/** Un trozo de la voz: suena en el segundo `from` del vídeo, desde `skip` hasta `to` de la grabación. */
export interface VoiceCut { readonly from: number; readonly skip: number; readonly to: number }

/**
 * Deja segundos sin voz detrás de una palabra (`{ in: 3 }`, sin puntuación; la última que haya), para que se vea lo que pasa. La
 * voz se graba de un tirón: aquí se corta en mitad del silencio y se retrasa lo que sigue.
 */
export function hold(words: readonly Word[], pauses: Readonly<Record<string, number>>): { words: Word[]; voice: VoiceCut[] } {
  const at = new Map(Object.entries(pauses).map(([key, seconds]) => {
    const i = words.findLastIndex((w) => w.text.replace(/[.,?!]/g, '') === key);
    if (i < 0) throw new Error(`«${key}» no está en el guion`);
    return [i, seconds] as const;
  }));
  let late = 0;
  const voice: VoiceCut[] = [{ from: 0, skip: 0, to: Infinity }];
  const moved = words.map((word, i) => {
    const out = late ? { ...word, start: word.start + late, end: word.end + late } : word;
    const pause = at.get(i);
    const next = words[i + 1];
    if (pause && next) {
      const middle = (word.end + next.start) / 2;
      late += pause;
      voice.push({ ...voice.pop()!, to: middle }, { from: middle + late, skip: middle, to: Infinity });
    }
    return out;
  });
  return { words: moved, voice };
}
