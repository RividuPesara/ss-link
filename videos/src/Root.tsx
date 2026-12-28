import { Composition, staticFile } from 'remotion';
import { estimate, hold, type Word } from './script.ts';
import { FPS, HEIGHT, WIDTH } from './theme.ts';
import { Intro, PAUSES, SCRIPT, TAIL, type VideoProps } from './videos/intro.tsx';
import { at } from './words.ts';

export function Root() {
  return (
    <Composition
      id="intro"
      component={Intro}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
      durationInFrames={FPS}
      defaultProps={{ voice: null, words: [], cuts: [] } as VideoProps}
      calculateMetadata={async ({ props }) => {
        // Los tiempos de la voz, si ya está (`public/voice/<nombre>.json`, junto al audio); si no, a ojo.
        const spoken = props.voice ? ((await (await fetch(staticFile(`voice/${props.voice.replace(/\.\w+$/, '')}.json`))).json()) as Word[]) : estimate(SCRIPT);
        const { words, voice: cuts } = hold(spoken, PAUSES);
        return { durationInFrames: at(words.at(-1)!.end + TAIL), props: { ...props, words, cuts } };
      }}
    />
  );
}
