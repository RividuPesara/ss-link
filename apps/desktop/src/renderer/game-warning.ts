// El aviso de arriba de la columna: solo cuando algo del juego cargado no va a funcionar, y por qué.
import type { EngineMatch, FeatureStatus, Locale } from '@ss-link/core';
import { featureName, texts } from '../texts';

const sentence = (text: string) => (/[.!?…]$/.test(text) ? text : `${text}.`);

/**
 * Las líneas del aviso: primero lo del juego, luego cada funcionalidad que no está. Sin nada que decir, ninguna. `now`: lo
 * que dice ahora alguna que está, por su id: por qué en este juego no puede (los amigos en el mapa, ADR 0048), o null.
 */
export function gameWarnings({
  level,
  features,
  now = {},
  locale,
}: {
  level: EngineMatch['level'] | null;
  features: FeatureStatus[];
  now?: Readonly<Record<string, string | null>>;
  locale: Locale;
}): string[] {
  const t = texts[locale].warning;
  const game = level === null ? t.unknownGame : level === 'exact' ? null : t.unverified;
  const missing = features.map((f) => {
    if (!f.available) return `${featureName(f, locale)}: ${f.reason ? sentence(f.reason) : t.unavailable}`;
    const reason = now[f.id];
    return reason ? `${featureName(f, locale)}: ${sentence(reason)}` : null;
  });
  return [...(game ? [game] : []), ...missing.filter((m): m is string => m !== null)];
}
