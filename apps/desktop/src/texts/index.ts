import type { FeatureStatus, Locale } from '@ss-link/core';
import { en } from './en';
import { es, type Texts } from './es';

export type { Texts };

export const texts: Record<Locale, Texts> = { es, en };

/** Un texto por una clave que solo se sabe en marcha: undefined si no hay. */
export const lookup = (of: Readonly<Record<string, string>>, key: string): string | undefined => (Object.hasOwn(of, key) ? of[key] : undefined);

/** Cómo se llama una funcionalidad para el jugador (ADR 0075); si le faltara el nombre, el de su plugin. */
export const featureName = (f: Pick<FeatureStatus, 'id' | 'name'>, locale: Locale): string => lookup(texts[locale].features, f.id) ?? f.name;
