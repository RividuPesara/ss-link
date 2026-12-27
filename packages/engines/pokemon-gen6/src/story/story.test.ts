import { isUnavailable } from '@ss-link/core';
import { expect, test } from 'vitest';
import { FakeGame, GAME_DATA } from '../test/fake-game';
import { FakeStory } from '../test/fake-story';
import { texts } from '../texts';
import { loadVersions } from '../versions';
import { readStory } from './story';

function open(code = 'EK2A') {
  const game = new FakeGame();
  let file: Uint8Array | null = null;
  const version = loadVersions().find((v) => v.gameCode === code)!;
  const story = readStory({ memory: game.memory, region: 'main', version, texts: texts.es }, () => file);
  const keys = () => {
    const now = story.beaten();
    return isUnavailable(now) ? now.reason : now.map((b) => b.key);
  };
  return { game, story, keys, play: (s: FakeStory) => s.play(game, GAME_DATA), save: (s: FakeStory | Uint8Array | null) => void (file = s instanceof FakeStory ? s.file() : s) };
}

test('X e Y son la misma historia, y la partida es de su entrenador', () => {
  for (const code of ['EKJA', 'EK2A']) {
    const { story, play } = open(code);
    play(new FakeStory('Lía', 0xfedc_ba98));
    expect(story.run()).toEqual({ story: 'xy', name: 'Lía', trainerId: 0xfedc_ba98 });
  }
});

test('un nombre de doce letras se lee entero', () => {
  const { story, play } = open();
  play(new FakeStory('ABCDEFGHIJKL'));
  expect(story.run()).toMatchObject({ name: 'ABCDEFGHIJKL' });
});

test('los símbolos propios de la consola que lleva un nombre se leen como los de siempre', () => {
  const { story, play } = open();
  play(new FakeStory('\ue08fUU\ue08e'));
  expect(story.run()).toMatchObject({ name: '♀UU♂' });
});

test('sin partida, sin entrenador o en otro programa no se sabe', () => {
  const { game, story, play } = open();
  play(new FakeStory(''));
  expect(story.run()).toMatchObject({ unavailable: true });
  play(new FakeStory());
  game.otherProgram();
  expect(story.beaten()).toMatchObject({ unavailable: true });
  game.reset();
  expect(story.saved()).toMatchObject({ unavailable: true, reason: expect.stringContaining('título') });
});

test('los líderes vencidos son sus medallas, en el orden de la historia', () => {
  const { story, keys, play } = open();
  play(new FakeStory());
  expect(keys()).toEqual([]);
  play(new FakeStory().badge(2).badge(0));
  expect(story.beaten()).toEqual([{ key: 'gym-viola', name: 'Violeta' }, { key: 'gym-korrina', name: 'Corelia' }]);
  const all = new FakeStory();
  for (let bit = 0; bit < 8; bit++) all.badge(bit);
  play(all);
  expect(keys()).toEqual(['gym-viola', 'gym-grant', 'gym-korrina', 'gym-ramos', 'gym-clemont', 'gym-valerie', 'gym-olympia', 'gym-wulfric']);
});

test('de los entrenadores vencidos, solo los corrientes', () => {
  const { story, play } = open();
  // 6 es Violeta, y 508 solo sale después de la Liga.
  play(new FakeStory().trainer(1).trainer(6).trainer(39).trainer(508).trainer(603));
  expect(story.trainers()).toEqual([1, 39, 603]);
});

test('lo guardado es lo del archivo, y tras guardar otra vez, lo último', () => {
  const { story, play, save } = open();
  play(new FakeStory().badge(0).badge(1).trainer(39));
  save(new FakeStory().badge(0));
  expect(story.saved()).toEqual({ beaten: [{ key: 'gym-viola', name: 'Violeta' }], trainers: [] });
  save(new FakeStory().badge(0).badge(1).trainer(39));
  expect(story.saved()).toMatchObject({ beaten: [{ key: 'gym-viola' }, { key: 'gym-grant' }], trainers: [39] });
});

test('guardado por otro entrenador, vacío o a medias, no hay nada; sin archivo, no se sabe', () => {
  const { story, play, save } = open();
  play(new FakeStory().badge(0));
  const nothing = { beaten: [], trainers: [] };
  save(new FakeStory('Teo').badge(0));
  expect(story.saved()).toEqual(nothing);
  save(new Uint8Array(0x65600));
  expect(story.saved()).toEqual(nothing);
  const half = new FakeStory().badge(0).file();
  half[0x4210] ^= 1; // otro byte del bloque de las medallas: su suma ya no cuadra
  save(half);
  expect(story.saved()).toEqual(nothing);
  save(null);
  expect(story.saved()).toMatchObject({ unavailable: true });
});
