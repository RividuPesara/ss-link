// El mando en los diálogos de las funcionalidades (`Dialog` de la familia, que lleva `data-pad`): mientras hay uno, sus
// botones son para él y no llegan al juego, como con el teclado.
import { JOYPAD } from './controls';

/**
 * Los diálogos salen mientras se juega: lo que se pulsa al salir uno iba para el juego. Hasta que no pase este rato sin
 * pulsar nada nuevo no se contesta, para que nadie lo haga machacando un botón.
 */
export const SETTLE_MS = 400;

const bits = (...buttons: number[]) => buttons.reduce((mask, b) => mask | (1 << b), 0);
const [A, B] = [bits(JOYPAD.A), bits(JOYPAD.B)];
const BACK = bits(JOYPAD.LEFT, JOYPAD.UP);
const FORWARD = bits(JOYPAD.RIGHT, JOYPAD.DOWN);
const CONTROLS = 'button:not(:disabled), input:not(:disabled), select:not(:disabled)';

export class DialogPad {
  private open: Element | null = null;
  /** Desde cuándo se le hace caso. */
  private from = 0;
  /** Lo que sigue pulsado desde antes: hasta soltarlo no cuenta, ni para el diálogo ni, al cerrarse, para el juego. */
  private held = 0;

  constructor(private readonly root: Document) {}

  /** Con lo pulsado en el mando (máscara libretro), lo que llega al juego. Se llama en cada refresco. */
  filter(buttons: number, now: number): number {
    this.held &= buttons;
    const dialog = Array.from(this.root.querySelectorAll<HTMLElement>('.modal[data-pad]')).filter((d) => !d.closest('[inert]')).at(-1) ?? null;
    if (dialog !== this.open) {
      this.open = dialog;
      this.from = now + SETTLE_MS;
      if (dialog) this.held = buttons;
    }
    if (!dialog) return buttons & ~this.held;
    const pressed = buttons & ~this.held;
    this.held = buttons;
    if (now >= this.from) this.press(dialog, pressed);
    else if (pressed) this.from = now + SETTLE_MS;
    return 0;
  }

  private press(dialog: HTMLElement, pressed: number): void {
    const controls = Array.from(dialog.querySelectorAll<HTMLElement>('*')).filter((e) => e.matches(CONTROLS));
    const at = controls.indexOf(this.root.activeElement as HTMLElement);
    if (pressed & A) (controls[at] ?? dialog.querySelector<HTMLElement>('button.primary:not(:disabled)'))?.click();
    else if (pressed & B) dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    else if (pressed & FORWARD) controls[(at + 1) % controls.length]?.focus();
    else if (pressed & BACK) controls.at(at < 0 ? -1 : at - 1)?.focus();
  }
}
