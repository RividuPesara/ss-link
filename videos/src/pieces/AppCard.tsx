import { Img, interpolate, useCurrentFrame } from 'remotion';
import { at, ease } from '../words.ts';

/** Una captura de la app (`src/assets/app/`) y el segundo del vídeo en el que aparece. */
export interface Shot { readonly src: string; readonly from: number }

/** Un ajuste o un aviso de la app, con capturas suyas de verdad: la primera entra en su segundo y las demás la cambian en el sitio, como al tocarla. Sale en `to`. */
export function AppCard({ shots, to, top, width = 900, tint }: { shots: readonly Shot[]; to: number; top: number; width?: number; tint: string }) {
  const frame = useCurrentFrame();
  const t = ease(frame, at(shots[0]!.from) - 4, 28);
  const out = interpolate(frame, [at(to) - 9, at(to)], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  if (frame < at(shots[0]!.from) - 4 || out === 0) return null;
  const touch = Math.max(0, ...shots.slice(1).map(({ from }) => interpolate(frame, [at(from) - 5, at(from) + 3, at(from) + 26], [0, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })));
  return (
    <div style={{ position: 'absolute', left: (1080 - width) / 2, top, width, borderRadius: 34, overflow: 'hidden', boxShadow: `0 0 0 4px ${tint}, 0 0 ${34 + touch * 80}px ${tint}${touch > 0.02 ? '88' : '33'}, 0 24px 60px #0009`, opacity: t * out, transform: `translateY(${(1 - t) * 60}px) scale(${1 + touch * 0.035})`, filter: `blur(${(1 - t) * 8}px)` }}>
      {shots.map(({ src, from }, i) => <Img key={src} src={src} style={{ display: 'block', width: '100%', ...(i && { position: 'absolute', inset: 0, opacity: interpolate(frame, [at(from) - 3, at(from) + 3], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) }) }} />)}
    </div>
  );
}
