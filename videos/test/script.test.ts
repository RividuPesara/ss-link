import assert from 'node:assert/strict';
import { test } from 'node:test';
import { estimate, hold, phrases } from '../src/script.ts';

test('sin voz, cada palabra va detrás de la anterior y a un ritmo de voz en off', () => {
  const words = estimate('Two friends. Two saves. One Pokémon world.');
  assert.deepEqual(words.map((w) => w.text), ['Two', 'friends.', 'Two', 'saves.', 'One', 'Pokémon', 'world.']);
  assert.equal(words[0]!.start, 0);
  words.forEach((w, i) => { assert.ok(w.end > w.start); if (i) assert.ok(w.start >= words[i - 1]!.end); });
  const rate = words.length / words.at(-1)!.end;
  assert.ok(rate > 1.6 && rate < 3.2, `${rate} palabras por segundo`);
});

test('tras un punto se para más que tras una coma, y tras una coma más que entre dos palabras', () => {
  const gap = (text: string) => { const [a, b] = estimate(text); return b!.start - a!.end; };
  assert.ok(gap('one. two') > gap('one, two'));
  assert.ok(gap('one, two') > gap('one two'));
});

test('el subtítulo se parte en cada signo de puntuación', () => {
  assert.deepEqual(phrases(estimate('With ss-link, you play. Jump in')).map((p) => p.map((w) => w.text).join(' ')), ['With ss-link,', 'you play.', 'Jump in']);
});

test('una pausa pedida retrasa lo que viene detrás y parte la voz por el silencio', () => {
  const words = [{ text: 'Jump', start: 0, end: 0.3 }, { text: 'in.', start: 0.3, end: 0.6 }, { text: 'They', start: 1, end: 1.2 }, { text: 'win.', start: 1.2, end: 1.5 }];
  const cut = hold(words, { in: 3 });
  assert.deepEqual(cut.words.map((w) => w.start), [0, 0.3, 4, 4.2]);
  // La voz se corta en mitad del silencio (0,8 s) y el segundo trozo suena tres segundos más tarde.
  assert.deepEqual(cut.voice, [{ from: 0, skip: 0, to: 0.8 }, { from: 3.8, skip: 0.8, to: Infinity }]);
});

test('sin pausas, la voz va de un tirón', () => {
  const words = estimate('Two friends.');
  assert.deepEqual(hold(words, {}), { words, voice: [{ from: 0, skip: 0, to: Infinity }] });
});

test('una pausa detrás de una palabra que no está en el guion es un error', () => {
  assert.throws(() => hold(estimate('Jump in.'), { out: 1 }), /out/);
});
