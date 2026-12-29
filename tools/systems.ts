// Las consolas que conocen las herramientas: las de la app y la GBA, que la app publicada todavía no ofrece (#486). Cuando la
// ofrezca, este archivo sobra.
import { gbaSystem } from '@ss-link/system-gba';
import { plugins } from '../apps/desktop/src/plugins';

export const systems = [...plugins.systems, gbaSystem];
