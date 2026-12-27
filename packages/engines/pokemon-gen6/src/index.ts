import { type EnginePlugin, MEMORY, unavailable, WIDE_VIEW } from '@ss-link/core';
import {
  BATTLE, DUO_BATTLE, EXP_SHARE, FRIEND_INTERACTION, GAME_TEXT, INSTANT_TEXT, LEARNSETS, LEVEL_CAP, MAP_ITEMS, ON_SCREEN, OVERWORLD, PARTY, PARTY_CARE,
  PLAYER_BATTLE, POKEDEX, POSITION, REMATCH, REPEL, SPRITES, STORY, WILD_ENCOUNTERS,
} from '@ss-link/family-pokemon';
import { games } from './game';
import { ENGINE_ID, identifyGen6 } from './identify';
import { partyReader, positionReader } from './readers';
import { texts } from './texts';
import { loadVersions } from './versions';

export { identifyGen6 } from './identify';
export { type GameVersion, loadVersions } from './versions';

const versions = loadVersions();

/** Lo que aún no hace este motor. */
const NOT_YET = [
  BATTLE, DUO_BATTLE, EXP_SHARE, FRIEND_INTERACTION, GAME_TEXT, INSTANT_TEXT, LEARNSETS, LEVEL_CAP, MAP_ITEMS, ON_SCREEN, OVERWORLD, PARTY_CARE,
  PLAYER_BATTLE, POKEDEX, REMATCH, REPEL, SPRITES, STORY, WIDE_VIEW, WILD_ENCOUNTERS,
];

/** Motor Pokémon (6.ª generación): X e Y. Solo lee el juego: en la 3DS todavía no se escribe (ADR 0074). */
export const gen6Engine: EnginePlugin = {
  kind: 'engine',
  games,
  id: ENGINE_ID,
  name: 'Pokémon (6.ª generación)',
  systemId: '3ds',
  familyId: 'pokemon',
  identify: (rom) => identifyGen6(rom, versions),
  activate(ctx, match) {
    const t = texts[ctx.locale];
    const version = versions.find((v) => v.id === match.versionId);
    const memory = ctx.ports.get(MEMORY);
    const region = memory?.regions()[0]?.name;
    // El equipo tampoco se busca por su contenido, como en DS: la memoria no se puede recorrer entera.
    const game = !version ? unavailable(t.cannotRead) : memory && region !== undefined ? { memory, region, version, texts: t } : unavailable(t.noMemory);
    const provided = [
      ctx.capabilities.provide(PARTY, 'version' in game ? partyReader(game) : game, 'engine'),
      ctx.capabilities.provide(POSITION, 'version' in game ? positionReader(game) : game, 'engine'),
      ...NOT_YET.map((key) => ctx.capabilities.provide<unknown>(key, unavailable(t.notYet), 'engine')),
    ];
    return { dispose: () => provided.forEach((p) => p.dispose()) };
  },
};
