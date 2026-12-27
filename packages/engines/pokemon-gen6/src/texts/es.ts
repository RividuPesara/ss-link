// Lo que lee el jugador, en español: de aquí sale la forma de los demás idiomas (ADR 0075).
/** Los jefes de la historia, por su clave. */
export interface StoryTexts {
  bosses: Record<'gym-viola' | 'gym-grant' | 'gym-korrina' | 'gym-ramos' | 'gym-clemont' | 'gym-valerie' | 'gym-olympia' | 'gym-wulfric', string>;
}

export interface Texts {
  noMemory: string;
  cannotRead: string;
  notStarted: string;
  noParty: string;
  noBattle: string;
  noMap: string;
  noRom: string;
  noWild: string;
  readingWild: string;
  noItems: string;
  readingItems: string;
  notYet: string;
  noInstantText: string;
  alreadyWide: string;
  lumioseStuck: string;
  story: StoryTexts;
}

export const es: Texts = {
  noMemory: 'La memoria del juego no está disponible',
  cannotRead: 'No se sabe leer esta versión del juego',
  notStarted: 'La partida aún no ha empezado (¿estás en la pantalla de título?)',
  noParty: 'Todavía no hay equipo',
  noBattle: 'No hay combate en curso',
  noMap: 'Aún no has entrado en el mapa',
  noRom: 'No se puede leer la ROM',
  noWild: 'No se pueden leer los salvajes de este mapa',
  readingWild: 'Leyendo los salvajes del mapa',
  noItems: 'No se pueden leer los objetos de este mapa',
  readingItems: 'Leyendo los objetos del mapa',
  notYet: 'Todavía no se puede en Pokémon X e Y',
  noInstantText: 'Esta versión del juego no permite el texto instantáneo',
  alreadyWide: 'Pokémon X e Y ya se ven en panorámica',
  lumioseStuck:
    'Es un fallo conocido de Pokémon X e Y 1.0 al guardar en las calles de Ciudad Luminalia. Tu partida no se ha perdido: puedes seguir dentro de un edificio de esa misma calle, con tu equipo y todo lo demás como estaba.',
  story: {
    bosses: {
      'gym-viola': 'Violeta',
      'gym-grant': 'Lino',
      'gym-korrina': 'Corelia',
      'gym-ramos': 'Amaro',
      'gym-clemont': 'Lem',
      'gym-valerie': 'Valeria',
      'gym-olympia': 'Ástrid',
      'gym-wulfric': 'Édel',
    },
  },
};
