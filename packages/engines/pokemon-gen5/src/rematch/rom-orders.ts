// Qué número llevan en esta ROM las órdenes de los guiones, leído una vez.
import type { RomReader } from '@ss-link/core';
import { program } from '../game';
import { romStore } from '../rom-files';
import type { VersionData } from '../versions';
import { type Orders, ordersIn } from './script';

/** `undefined` mientras se lee; null si no se reconocen, o si no se sabe dónde está nada en esta versión. */
export function romOrders(rom: RomReader, version: Pick<VersionData, 'ready'>): () => Orders | null | undefined {
  let orders: Orders | null | undefined;
  const read = async () => {
    const [known, file] = await Promise.all([version.ready ?? true, romStore(rom).file(program.archives.scripts, program.trainerScripts)]);
    return known && file ? ordersIn(file) : null;
  };
  read().then((found) => (orders = found), () => (orders = null));
  return () => orders;
}
