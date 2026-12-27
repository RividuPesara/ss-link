// Los jefes de X e Y que se saben leer (ADR 0030), en el orden de la historia: por ahora, los líderes, que son su medalla. Sus
// claves viajan a la pareja: no cambian. Lo que da cada uno y los demás jefes llegan con el resto de #452.
import type { StoryTexts } from '../texts';

export const BOSSES: readonly { key: keyof StoryTexts['bosses']; badge: { bit: number } }[] = [
  { key: 'gym-viola', badge: { bit: 0 } },
  { key: 'gym-grant', badge: { bit: 1 } },
  { key: 'gym-korrina', badge: { bit: 2 } },
  { key: 'gym-ramos', badge: { bit: 3 } },
  { key: 'gym-clemont', badge: { bit: 4 } },
  { key: 'gym-valerie', badge: { bit: 5 } },
  { key: 'gym-olympia', badge: { bit: 6 } },
  { key: 'gym-wulfric', badge: { bit: 7 } },
];
