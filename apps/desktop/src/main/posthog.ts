// Lo que comparten los avisos que la app envía a PostHog (ADR 0079).
import { randomUUID } from 'node:crypto';

export interface PosthogDeps {
  /** La clave del proyecto de PostHog, que solo lleva la versión publicada; null: no se envía nada. */
  key: string | null;
  version: string;
  send(url: string, init: RequestInit): Promise<Response>;
}

/** Envía un evento. Falla si no llega. */
export async function capture({ key, version, send }: PosthogDeps, event: string, properties: Record<string, unknown>): Promise<void> {
  if (key === null) return;
  const res = await send('https://eu.i.posthog.com/i/v0/e/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(10_000),
    body: JSON.stringify({
      api_key: key,
      event,
      distinct_id: randomUUID(), // uno por envío: PostHog lo exige, pero no sirve para seguir a nadie
      properties: { ...properties, app_version: version, $process_person_profile: false, $geoip_disable: true },
    }),
  });
  if (!res.ok) throw new Error(`respuesta ${res.status}`);
}
