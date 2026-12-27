// Lo que lee el jugador, en español: de aquí sale la forma de los demás idiomas (ADR 0075).
export interface Texts {
  noMemory: string;
  cannotRead: string;
  notStarted: string;
  noParty: string;
  noBattle: string;
  noMap: string;
  noRom: string;
  notYet: string;
}

export const es: Texts = {
  noMemory: 'La memoria del juego no está disponible',
  cannotRead: 'No se sabe leer esta versión del juego',
  notStarted: 'La partida aún no ha empezado (¿estás en la pantalla de título?)',
  noParty: 'Todavía no hay equipo',
  noBattle: 'No hay combate en curso',
  noMap: 'Aún no has entrado en el mapa',
  noRom: 'No se puede leer la ROM',
  notYet: 'Todavía no se puede en Pokémon X e Y',
};
