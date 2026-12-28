import { Audio, Sequence, staticFile } from 'remotion';
import type { VoiceCut } from '../script.ts';
import { at } from '../words.ts';

/** La voz grabada (`public/voice/<file>`), a trozos si el guion pide pausas. Sin voz, nada: el vídeo se monta mudo. */
export function Voice({ file, cuts }: { file: string | null; cuts: readonly VoiceCut[] }) {
  if (!file) return null;
  return cuts.map((cut) => (
    <Sequence key={cut.from} from={at(cut.from)} layout="none">
      <Audio src={staticFile(`voice/${file}`)} trimBefore={at(cut.skip)} trimAfter={Number.isFinite(cut.to) ? at(cut.to) : undefined} />
    </Sequence>
  ));
}
