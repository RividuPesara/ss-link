import { Composition } from 'remotion';
import { FPS, HEIGHT, WIDTH } from './theme.ts';
import { INTRO_SECONDS, Intro } from './videos/intro.tsx';
import { at } from './words.ts';

/** Los vídeos que hay: uno por cada archivo de `videos/`. */
export function Root() {
  return <Composition id="intro" component={Intro} fps={FPS} width={WIDTH} height={HEIGHT} durationInFrames={at(INTRO_SECONDS)} />;
}
