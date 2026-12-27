// Ajustes → Vídeo: cómo se ve el juego.
import type { Locale } from '@ss-link/core';
import { useMemo } from 'react';
import { RESOLUTIONS, type WideRatio } from '../engine/protocol';
import { texts } from '../texts';
import { canFilter, isShader, type ImageFilter } from './image-filter';

const FILTERS: (ImageFilter | null)[] = [null, 'smooth', 'xbrz', 'lcd'];
const SCALES = RESOLUTIONS.map((n): [number, string] => [n, `${n}×`]);
const WIDE: (WideRatio | null)[] = [null, '16:10', '16:9'];

/** `canWiden`: si el juego cargado puede; null si no hay ninguno. */
export interface VideoTabProps {
  resolution: number;
  /** La resolución que se pidió para el juego cargado y la que tiene; null si no hay ninguno. */
  opened: { wanted: number; shown: number } | null;
  filter: ImageFilter | null;
  wide: WideRatio | null;
  canWiden: boolean | null;
  locale: Locale;
  onChange(patch: { resolution: number } | { filter: ImageFilter | null } | { wide: WideRatio | null }): void;
}

export function VideoTab({ resolution, opened, filter, wide, canWiden, locale, onChange }: VideoTabProps) {
  const t = texts[locale].video;
  const needsGpu = isShader(filter);
  const missing = useMemo(() => needsGpu && !canFilter(), [needsGpu]);
  return (
    <>
      <fieldset className="video">
        <legend>{t.resolution}</legend>
        <Choices name="resolution" options={SCALES} value={resolution} onPick={(n) => onChange({ resolution: n })} />
        <p className="muted">
          {t.resolutionHint}
        </p>
        {opened && opened.wanted !== resolution && opened.shown !== resolution && <p>{t.nextTime}</p>}
        {opened && opened.wanted === resolution && opened.shown < resolution && <p>{t.noResolution}</p>}
      </fieldset>
      <fieldset className="video">
        <legend>{t.filter}</legend>
        <Choices name="filter" options={FILTERS.map((id) => [id, t.filters[id ?? 'pixels']])} value={filter} onPick={(id) => onChange({ filter: id })} />
        <p className="muted">
          {t.filterHint}
        </p>
        {missing && <p>{t.noFilter}</p>}
      </fieldset>
      <fieldset className="video">
        <legend>{t.wide}</legend>
        <Choices name="wide" options={WIDE.map((id) => [id, id ?? t.noWide])} value={wide} onPick={(id) => onChange({ wide: id })} />
        <p className="muted">
          {t.wideHint}
        </p>
        {canWiden === false && wide !== null && <p>{t.cannotWiden}</p>}
      </fieldset>
    </>
  );
}

function Choices<T extends string | number | null>({ name, options, value, onPick }: { name: string; options: [T, string][]; value: T; onPick(id: T): void }) {
  return (
    <div className="choices">
      {options.map(([id, label]) => (
        <label key={label}>
          <input type="radio" name={name} checked={value === id} onChange={() => onPick(id)} />
          {label}
        </label>
      ))}
    </div>
  );
}
