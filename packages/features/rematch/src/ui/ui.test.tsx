// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { act, type ComponentType } from 'react';
import type { UiChannel } from '@ss-link/core';
import { afterEach, expect, test } from 'vitest';
import type { RematchMsg, RematchRequest } from '../messages';
import { RematchQuestion, RematchSetting } from './index';

afterEach(cleanup);

function open(Ui: ComponentType<{ channel: UiChannel<RematchMsg | RematchRequest> }>) {
  const sent: unknown[] = [];
  let hear: (m: RematchMsg | RematchRequest) => void = () => {};
  render(<Ui channel={{ post: (m) => void sent.push(m), on: (cb) => ((hear = cb), { dispose() {} }) }} />);
  return { sent, hear: (m: Partial<RematchMsg>) => act(() => hear({ on: true, reason: null, ask: null, ...m })) };
}
const box = () => screen.getByLabelText<HTMLInputElement>('Revancha con entrenadores vencidos');

test('la casilla pregunta cómo está y manda lo elegido', () => {
  const s = open(RematchSetting);
  expect(s.sent).toEqual([{ t: 'get' }]);
  expect(box().disabled).toBe(true);
  s.hear({ on: false });
  fireEvent.click(box());
  expect(s.sent.at(-1)).toEqual({ t: 'set', on: true });
});

test('si no se puede, dice por qué y no deja elegir', () => {
  const s = open(RematchSetting);
  s.hear({ reason: 'Este juego no permite la revancha' });
  expect(box().disabled).toBe(true);
  expect(screen.getByText('Este juego no permite la revancha.')).toBeTruthy();
});

test('el diálogo solo sale mientras alguien espera, y contesta', () => {
  const s = open(RematchQuestion);
  s.hear({});
  expect(screen.queryByRole('dialog')).toBeNull();
  s.hear({ ask: { trainer: 51, leader: false } });
  expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe('¿Volver a combatir?');
  fireEvent.click(screen.getByText('Combatir'));
  expect(s.sent.at(-1)).toEqual({ t: 'answer', yes: true });
  fireEvent.click(screen.getByText('Ahora no'));
  expect(s.sent.at(-1)).toEqual({ t: 'answer', yes: false });
  s.hear({});
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('Esc es que no, y con un líder dice que no hay premios repetidos', () => {
  const s = open(RematchQuestion);
  s.hear({ ask: { trainer: 20, leader: true } });
  expect(screen.getByText(/ni la medalla ni la MT/)).toBeTruthy();
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
  expect(s.sent.at(-1)).toEqual({ t: 'answer', yes: false });
});
