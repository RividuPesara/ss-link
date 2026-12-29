import koffi from 'koffi';

/** `retro_memory_descriptor`: un trozo de la memoria de la consola y dónde lo tiene el núcleo. */
export const MapDescriptor = koffi.struct('retro_memory_descriptor', {
  flags: 'uint64_t',
  ptr: 'void *',
  offset: 'size_t',
  start: 'size_t',
  select: 'size_t',
  disconnect: 'size_t',
  len: 'size_t',
  addrspace: 'const char *',
});

/** `retro_memory_map`: la lista de trozos. */
export const MemoryMapInfo = koffi.struct('retro_memory_map', { descriptors: 'void *', count: 'unsigned int' });

/** Un trozo de la memoria de la consola: por la dirección que ve el juego, en `ptr` a partir de `at`. */
export interface MappedZone {
  address: number;
  length: number;
  ptr: any;
  at: number;
}

/** Más trozos que estos no los tiene ninguna consola: con un número disparatado no se sigue leyendo memoria. */
const MAX_ZONES = 256;

/** Los trozos que anuncia un núcleo (`SET_MEMORY_MAPS`). Se copian: la lista solo vale durante la llamada. */
export function readMemoryMap(data: any): MappedZone[] {
  if (!data) return [];
  const { descriptors, count } = koffi.decode(data, MemoryMapInfo) as { descriptors: any; count: number };
  if (!descriptors || count > MAX_ZONES) return [];
  const size = koffi.sizeof(MapDescriptor);
  return Array.from({ length: count }, (_, i) => koffi.decode(descriptors, i * size, MapDescriptor) as any)
    .filter((d) => d.ptr && Number(d.len) > 0)
    .map((d) => ({ address: Number(d.start), length: Number(d.len), ptr: d.ptr, at: Number(d.offset) }));
}
