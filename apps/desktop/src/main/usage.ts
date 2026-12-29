// Estadísticas de uso (ADR 0079, docs/estadisticas.md): al iniciar un juego, un aviso anónimo a PostHog. Lo que envía
// se le cuenta al jugador en Ajustes → Diagnóstico y en el README: si cambia aquí, cambia allí.
import { capture, type PosthogDeps } from './posthog';

export interface UsageDeps extends PosthogDeps {
  /** El último día que se envió algo, como lo dejó `remember`. */
  lastDay(): unknown;
  remember(day: string): void;
}

export class Usage {
  /** El día del aviso que está en camino como primero: el siguiente ya no lo es, aunque aún no haya respuesta. */
  private claimed: string | null = null;

  constructor(private readonly deps: UsageDeps) {}

  /** `game`: el id del juego, o null si no se reconoce. Nunca falla: jugar no depende de esto. */
  async started(game: string | null, now = Date.now()): Promise<void> {
    const { lastDay, remember } = this.deps;
    if (this.deps.key === null) return;
    const day = new Date(now).toISOString().slice(0, 10); // en UTC, como los días de PostHog
    const first = lastDay() !== day && this.claimed !== day;
    if (first) this.claimed = day;
    try {
      await capture(this.deps, 'game_started', { game: game ?? 'unknown', first_today: first });
      if (first) remember(day);
    } catch (err) {
      if (first) this.claimed = null;
      console.warn('No se pudo enviar el aviso de uso:', (err as Error).message);
    }
  }
}
