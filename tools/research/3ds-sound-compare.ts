// Investigación (#505): cuánto se parece cada grabación a la de 1× (1 = igual) y si tiene cortes.
// Uso (desde tools/): tsx research/3ds-sound-compare.ts <referencia.wav> <otra.wav>…
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { similarity } from '../sound/similarity';

function read(file: string) {
  const b = readFileSync(file);
  return { rate: b.readUInt32LE(24), mono: Float64Array.from({ length: (b.length - 44) >> 2 }, (_, i) => (b.readInt16LE(44 + i * 4) + b.readInt16LE(46 + i * 4)) / 2) };
}
/** Tramos de más de 20 ms sin que cambie la muestra, y saltos bruscos que no estaban en el entorno (chasquidos). */
function cuts({ mono, rate }: ReturnType<typeof read>) {
  let [flat, flats, clicks, energy] = [0, 0, 0, 0];
  for (let i = 1; i < mono.length; i++) {
    const step = Math.abs(mono[i] - mono[i - 1]);
    if (step === 0) flat++;
    else {
      if (flat > rate * 0.02) flats++;
      flat = 0;
    }
    if (step > 3000 && step > 12 * energy) clicks++;
    energy += (step - energy) / 200;
  }
  return `${(mono.length / rate).toFixed(1)} s, ${flats} silencios, ${clicks} chasquidos`;
}
const [reference, ...others] = process.argv.slice(2);
const ref = read(reference);
console.log(basename(reference).padEnd(34), cuts(ref));
for (const file of others) {
  const wav = read(file);
  console.log(basename(file).padEnd(34), cuts(wav), 'parecido', similarity(ref.mono, wav.mono, ref.rate).toFixed(3));
}
