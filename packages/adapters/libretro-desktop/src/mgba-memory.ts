import type { MappedAccess } from './game-memory';
import { type LibretroCore, readNative, writeNative } from './libretro';

/** Lo que se ofrece de una GBA: los 256 KB, los 32 KB y la ROM. mGBA da más (imagen, registros…), que nadie necesita. */
const RAM = [0x0200_0000, 0x0300_0000];
const ROM = 0x0800_0000;
/** La partida guardada en el cartucho. No se ofrece como memoria: va por `saveRam`. */
const SAVE = 0x0e00_0000;

/**
 * La memoria del juego en mGBA, por el mapa que anuncia. No la hay hasta el primer fotograma: antes, todo es un hueco.
 * Escribir vale también para código, en la RAM y en la ROM: mGBA no guarda ninguna traducción (ADR 0074).
 */
export function mgbaMemory(core: Pick<LibretroCore, 'mapped'>): MappedAccess {
  const used = (addresses: readonly number[]) => addresses.flatMap((address) => core.mapped.find((z) => z.address === address) ?? []);
  const zoneOf = (address: number, length: number) => used([...RAM, ROM]).find((z) => address >= z.address && address + length <= z.address + z.length);
  return {
    read(address, length) {
      const zone = zoneOf(address, length);
      return zone ? readNative(zone.ptr, length, zone.at + address - zone.address) : null;
    },
    write(address, bytes) {
      const zone = zoneOf(address, bytes.length);
      if (zone) writeNative(zone.ptr, bytes, zone.at + address - zone.address);
      return !!zone;
    },
    zones: () => used([...RAM, ROM]).map(({ address, length }) => ({ address, length })),
    keepOutside() {
      const kept = used([ROM, SAVE]).map((zone) => ({ zone, bytes: readNative(zone.ptr, zone.length, zone.at) }));
      return () => kept.forEach(({ zone, bytes }) => writeNative(zone.ptr, bytes, zone.at));
    },
  };
}
