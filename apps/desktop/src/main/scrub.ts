// Quita de un mensaje de error lo que diría quién es el jugador o qué archivos tiene (ADR 0079). Ante la duda, quita de más.

const MAX = 500;

/** `user`: el nombre de usuario de Windows. */
export function scrub(message: string, user: string): string {
  const clean = message
    .slice(0, 4 * MAX) // antes de buscar: con un texto enorme, el patrón de los archivos tardaría
    // Hasta el final de la línea: las rutas llevan espacios y apóstrofos, y no se sabe dónde acaban.
    .replace(/(?:file:\/\/|\b[A-Za-z]:[\\/]|\\\\).*/g, '<ruta>')
    .replace(/\b[a-z]+:\/\/\S+/gi, '<url>')
    .replace(/\b(saves|states)[\\/].*/g, '$1/<archivo>')
    .replace(/[^\n:«"'(<]*\.(?:nds|3ds|cci|cxi|cia|gba|sav|state)\b/gi, '<archivo>');
  // Windows no distingue mayúsculas en el usuario.
  const escaped = user.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const name = new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'giu');
  return (user.length >= 3 ? clean.replace(name, '<usuario>') : clean).slice(0, MAX);
}
