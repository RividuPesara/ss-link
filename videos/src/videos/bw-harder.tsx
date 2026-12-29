import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import harder from '../assets/app/difficulty-harder.png';
import normal from '../assets/app/difficulty-normal.png';
import levelCap from '../assets/app/level-cap.png';
import matchLevels from '../assets/app/match-levels.png';
import rematch from '../assets/app/rematch.png';
import { AppCard } from '../pieces/AppCard.tsx';
import { Backdrop } from '../pieces/Backdrop.tsx';
import { Captions } from '../pieces/Captions.tsx';
import { EndCard } from '../pieces/EndCard.tsx';
import { GameWindow, between, type Place } from '../pieces/GameWindow.tsx';
import { HelpCard } from '../pieces/HelpCard.tsx';
import { Take } from '../pieces/Take.tsx';
import { Title } from '../pieces/Title.tsx';
import { estimate, hold } from '../script.ts';
import { color, type Player } from '../theme.ts';
import { at, ease } from '../words.ts';

const SCRIPT = "Pokémon too easy? Not anymore. Black and White, now in co-op. Here, N has one Pokémon. Set it to Harder. Now you face six. Match their levels to yours. Cap your own. Ask for a rematch. And it's open source. Come build it with us.";
/** Las pausas dejan ver el encuentro, el único Pokémon de N, el ajuste, los seis de después y lo que dice cada tarjeta. */
const words = hold(estimate(SCRIPT), { anymore: 0.1, 'co-op': 0.5, Pokémon: 0.35, Harder: 0.5, six: 1.5, yours: 1, own: 0.5, rematch: 0.7 });
/** Lo que dura el vídeo, en segundos: detrás de la última palabra, el cierre. */
export const BW_SECONDS = words.at(-1)!.end + 3.3;

/** Los segundos de las tomas en los que pasa algo que tiene que caer con una palabra. */
const SLASH = 4; // n-ataque: el golpe de Dewott
const MEET = 1.5; // parque: ya están juntos
const ONE = 2; // n-uno: la fila de N, con una sola Poké Ball
const PURRLOIN = 5.2; // n-uno: sale Purrloin
const SIX = 1.6; // n-seis: la fila de N, con las seis
const TWO = 7.3; // n-seis: salen los dos primeros
const STILL = 0.5; // n-siete y n-veinte: la cámara se queda quieta, igual en las dos
/** Lo que Ana va por detrás de Leo en una toma, donde se nota. */
const late = (who: Player, seconds: number) => (who === 'Ana' ? seconds : 0);

type Pair = Record<Player, Place>;
const rows = 192; // en un combate hay texto en toda la pantalla
const COVER: Pair = { Leo: { x: 60, y: 478, w: 700, tilt: -1.5, rows }, Ana: { x: 320, y: 975, w: 700, tilt: 1.5, rows } };
const MAP: Pair = { Leo: { x: 120, y: 458, w: 840 }, Ana: { x: 120, y: 992, w: 840 } };
const ALONE: Pair = { Leo: { x: 60, y: 490, w: 960, rows }, Ana: { x: 420, y: 1240, w: 600, rows } };
const EASY: Pair = { Leo: { x: 130, y: 470, w: 820, rows }, Ana: ALONE.Ana };
const BATTLE: Pair = { Leo: { x: 165, y: 458, w: 750, rows: 176 }, Ana: { x: 165, y: 992, w: 750, rows: 176 } };
const SETTING: Pair = { Leo: { x: 60, y: 470, w: 600 }, Ana: { x: 420, y: 1130, w: 590 } };
const HERS: Pair = { Leo: { x: 60, y: 470, w: 600 }, Ana: { x: 150, y: 470, w: 780, rows } };
const SMALL: Pair = { Leo: { x: 60, y: 482, w: 470 }, Ana: { x: 550, y: 482, w: 470 } };
/** Los niveles de los de N, en su esquina. */
const LEVELS = { x: 0, y: -6, scale: 1.7 };

/** Blanco y Negro en cooperativo, y tan difícil como quieras: dificultad, niveles, tope y revanchas; y es abierto, ven a ayudar. */
export function BwHarder() {
  const frame = useCurrentFrame();
  const start = (i: number) => words[i]!.start;
  const [black, here, set, now, match, cap, ask, and] = [5, 11, 16, 20, 24, 29, 32, 36].map(start) as [number, number, number, number, number, number, number, number];
  const end = words.at(-1)!.end + 0.9;
  const out = start(15) + 0.35; // sale el único Pokémon de N
  const turned = start(19) + 0.25; // el ajuste pasa a «Harder»
  const two = start(23) + 1.15; // salen los dos primeros de seis
  const level = start(28) + 0.2; // del nivel 7 al 20
  const pop = (s: number) => interpolate(frame, [at(s), at(s) + 6, at(s) + 38], [0, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const glow = Math.max(pop(turned), pop(start(23)), pop(level));
  const scenes: [number, Pair][] = [[black, MAP], [here, ALONE], [set, EASY], [now, BATTLE], [match, SETTING], [ask, HERS], [and, SMALL]];
  const gone = ease(frame, at(end) - 4, 26);
  const place = (who: Player): Place => {
    const spot = scenes.reduce((from, [when, pair]) => between(from, pair[who], ease(frame, at(when) - 8, 38)), COVER[who]);
    return { ...spot, y: spot.y + Math.sin(frame / 50 + (who === 'Leo' ? 0 : 2)) * 5 };
  };
  /** Con quién se queda la escena: Leo ante N, a solas; Ana, en su revancha. */
  const away: Record<Player, number> = {
    Leo: ease(frame, at(ask) - 10, 20) - ease(frame, at(and) - 4, 26),
    Ana: ease(frame, at(here) - 10, 20) - ease(frame, at(now) + 3, 24),
  };
  const skip = (moment: number, from: number, word: number) => Math.max(0, moment - (word - from));
  return (
    <AbsoluteFill>
      <Backdrop glow={glow} />
      {(['Leo', 'Ana'] as const).map((who) => (
        <GameWindow key={who} who={who} place={place(who)} flash={glow} opacity={(1 - gone) * (1 - away[who])}>
          <Take name="n-ataque" who={who} from={0} to={black} skip={skip(SLASH, 0, start(4) + 0.1) + late(who, 0.4)} />
          <Take name="parque" who={who} from={black} to={here} skip={skip(MEET, black, start(10))} />
          {who === 'Leo' && <Take name="n-uno" who="Leo" from={here} to={out} skip={skip(ONE, here, start(14))} />}
          {who === 'Leo' && <Take name="n-uno" who="Leo" from={out} to={set} skip={PURRLOIN} />}
          {who === 'Leo' && <Take name="n-facil" who="Leo" from={set} to={now} />}
          <Take name="n-seis" who={who} from={now} to={two} skip={skip(SIX, now, start(23))} />
          <Take name="n-seis" who={who} from={two} to={match} skip={TWO} />
          <Take name="n-siete" who={who} from={match} to={level} skip={STILL} zoom={LEVELS} />
          <Take name="n-veinte" who={who} from={level} to={cap} skip={STILL + level - match} zoom={{ ...LEVELS, still: true }} />
          <Take name="n-nivel" who={who} from={cap} to={ask + 0.3} skip={23.4 + late(who, 0.25)} />
          {who === 'Ana' && <Take name="camila" who="Ana" from={ask} to={and} skip={7.4} />}
          <Take name="parque" who={who} from={and} to={end + 0.6} skip={0.4} />
        </GameWindow>
      ))}
      <AppCard shots={[{ src: normal, from: set }, { src: harder, from: turned }]} to={now} top={1150} tint={color.gold} />
      <AppCard shots={[{ src: matchLevels, from: match }]} to={cap} top={884} tint={color.gold} />
      <AppCard shots={[{ src: levelCap, from: cap }]} to={ask} top={908} tint={color.gold} />
      <AppCard shots={[{ src: rematch, from: ask }]} to={and} top={1110} width={960} tint={color.silver} />
      <div style={{ opacity: 1 - gone }}>
        <HelpCard verb="Test it." text="Try your game and tell us how it runs" tint={color.gold} from={and + 0.6} top={850} />
        <HelpCard verb="Translate it." text="English and Spanish so far. Add yours" tint={color.silver} from={and + 1.05} top={1052} />
        <HelpCard verb="Code it." text="It's all on GitHub. Pick an issue" tint={color.gold} from={and + 1.5} top={1254} />
      </div>
      <Title to={black} lines={[{ text: 'Pokémon *too easy?*', tint: color.gold, from: 0 }, { text: 'Not *anymore.*', tint: color.silver, from: 0 }]} />
      <Title to={here} lines={[{ text: '*Black & White.*', tint: color.gold, from: black }, { text: 'Now in *co-op.*', tint: color.silver, from: start(8) }]} />
      <Title to={set} lines={[{ text: 'N has *one*', tint: color.gold, from: here }, { text: 'Pokémon.', from: here + 0.15 }]} />
      <Title to={match} lines={[{ text: 'Set it to *Harder.*', tint: color.gold, from: set }, { text: 'Now he has *six.*', tint: color.silver, from: now }]} />
      <Title to={cap} lines={[{ text: 'Levels that', from: match }, { text: '*keep up.*', tint: color.gold, from: match + 0.15 }]} />
      <Title to={and} lines={[{ text: '*Level cap.*', tint: color.gold, from: cap }, { text: '*Rematches.*', tint: color.silver, from: ask }]} />
      <Title to={end} lines={[{ text: "It's *open source.*", tint: color.gold, from: and }, { text: 'Come *help.*', tint: color.silver, from: start(40) }]} />
      <Captions words={words} tint={{ easy: color.gold, anymore: color.silver, Black: color.gold, White: color.gold, 'co-op': color.silver, one: color.gold, Harder: color.gold, six: color.silver, yours: color.gold, own: color.gold, rematch: color.silver, open: color.gold, source: color.gold, us: color.silver }} />
      <EndCard from={end} offer="Free & open source, for Windows" />
    </AbsoluteFill>
  );
}
