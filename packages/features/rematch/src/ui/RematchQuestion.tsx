import type { UiChannel } from '@ss-link/core';
import { Dialog } from '@ss-link/family-pokemon/ui';
import type { RematchMsg, RematchRequest } from '../messages';
import { useRematch } from './useRematch';

/** La pregunta, encima del juego (también a pantalla completa). Mientras está, el entrenador espera. */
export function RematchQuestion({ channel }: { channel: UiChannel<RematchMsg | RematchRequest> }) {
  const ask = useRematch(channel)?.ask;
  if (!ask) return null;
  const answer = (yes: boolean) => channel.post({ t: 'answer', yes });
  return (
    <Dialog title="¿Volver a combatir?" onEscape={() => answer(false)}>
      <p>{ask.leader ? 'Ya has vencido a este líder. Lleva su equipo de siempre: ganas experiencia y dinero, pero no se repiten ni la medalla ni la MT.' : 'Ya has vencido a este entrenador. Lleva su equipo de siempre.'}</p>
      <div className="actions">
        <button type="button" onClick={() => answer(false)}>
          Ahora no
        </button>
        <button type="button" className="primary" onClick={() => answer(true)}>
          Combatir
        </button>
      </div>
    </Dialog>
  );
}
