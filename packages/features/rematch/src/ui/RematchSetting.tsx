import type { UiChannel } from '@ss-link/core';
import type { RematchMsg, RematchRequest } from '../messages';
import { useRematch } from './useRematch';

/** Que los entrenadores vencidos pregunten si se vuelve a combatir. Va en Ajustes → Partida. */
export function RematchSetting({ channel }: { channel: UiChannel<RematchMsg | RematchRequest> }) {
  const msg = useRematch(channel);
  return (
    <section>
      <h3>Revancha</h3>
      <label>
        <input type="checkbox" checked={msg?.on ?? false} disabled={!msg || msg.reason !== null} onChange={(e) => channel.post({ t: 'set', on: e.target.checked })} />
        Revancha con entrenadores vencidos
      </label>
      {msg?.reason && <p>{msg.reason}.</p>}
      <p className="muted">Al hablar con un entrenador o un líder de gimnasio al que ya has vencido, te pregunta si quieres volver a combatir. Lleva su equipo de siempre y da experiencia y dinero.</p>
    </section>
  );
}
