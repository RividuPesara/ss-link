// Quita de un mensaje de error lo que diría quién es el jugador o qué archivos tiene (ADR 0079). Ante la duda, quita de más.

const MAX = 500;

/** `user`: el nombre de usuario de Windows. */
export function scrub(message: string, user: string): string {
  const clean = message
    // Hasta el final de la línea: las rutas llevan espacios y apóstrofos, y no se sabe dónde acaban.
    .replace(/(?:file:\/\/|\b[A-Za-z]:[\\/]|\\\\).*/g, '<ruta>')
    .replace(/\b[a-z]+:\/\/\S+/gi, '<url>')
    .replace(/\b(saves|states)[\\/].*/g, '$1/<archivo>')
    .replace(/[^\n:«"'(<]*\.(?:nds|3ds|cci|cxi|cia|gba|sav|state)\b/gi, '<archivo>');
  return (user.length >= 3 ? clean.replaceAll(user, '<usuario>') : clean).slice(0, MAX);
}
