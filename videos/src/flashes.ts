/** Lo más que dura un parpadeo, en fotogramas: un negro más largo es del juego (un fundido, una puerta). */
const LONGEST = 4;

/** Los fotogramas negros sueltos de una toma, según su luz media: el juego da uno o dos al cargar el dibujo del amigo que aparece. */
export function flashes(light: readonly number[]): number[] {
  const out: number[] = [];
  for (let i = 1; i < light.length; i++) {
    const before = light[i - 1]!;
    if (light[i]! >= before * 0.5) continue;
    const back = light.findIndex((l, j) => j > i && l > before * 0.8);
    if (back < 0 || back - i > LONGEST) continue;
    for (; i < back; i++) out.push(i);
  }
  return out;
}
