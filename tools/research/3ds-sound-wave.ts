// Investigación (#505): busca trozos de 0,4 s de una grabación en otras comparando la onda misma. 1 = las mismas muestras.
// Uso (desde tools/): tsx research/3ds-sound-wave.ts <con lo que se busca.wav> <otra.wav>…   Da el parecido y en qué segundo está.
import { readFileSync } from 'node:fs';
const BY = 4; // de 32 a 8 kHz: basta para la melodía y va 16 veces más deprisa
const RATE = 32728 / BY;
const read = (file: string) => {
  const b = readFileSync(file);
  return Float64Array.from({ length: Math.floor((b.length - 44) / 4 / BY) }, (_, i) => {
    let sum = 0;
    for (let k = 0; k < BY; k++) sum += b.readInt16LE(44 + (i * BY + k) * 4) + b.readInt16LE(46 + (i * BY + k) * 4);
    return sum / (2 * BY);
  });
};
const [from, ...others] = process.argv.slice(2);
const ref = read(from);
const targets = others.map(read);
const N = Math.round(0.4 * RATE);
for (let at = 0; at + N <= ref.length; at += Math.round(RATE / 4)) {
  const piece = ref.subarray(at, at + N);
  const own = piece.reduce((s, v) => s + v * v, 0);
  const found = targets.map((t) => {
    let [best, where, energy] = [0, 0, 0];
    for (let i = 0; i < N; i++) energy += t[i] * t[i];
    for (let i = 0; i + N < t.length; i++) {
      let dot = 0;
      for (let k = 0; k < N; k++) dot += t[i + k] * piece[k];
      const score = dot / Math.sqrt(own * energy + 1);
      if (score > best) [best, where] = [score, i];
      energy += t[i + N] * t[i + N] - t[i] * t[i];
    }
    return `${best.toFixed(2)}@${(where / RATE).toFixed(1)}`.padStart(10);
  });
  console.log((at / RATE).toFixed(2).padStart(5), String(Math.round(Math.sqrt(own / N))).padStart(6), ...found);
}
