# 0075. Los textos, en un archivo tipado por idioma en cada paquete

- Fecha: 2026-12-26

## Contexto

La app solo está en español, con los textos dentro del código, y queremos traducirla, empezando por el inglés (#354).

- Los paquetes no pueden importar de la app (ADR 0003): un archivo único de textos en la app no les sirve.
- No todo sale de la interfaz. Los avisos y los motivos se escriben en el proceso del motor (ADR 0005), y muchos nacen en un motor de juego, que las funcionalidades no pueden importar.
- Los nombres de movimientos, habilidades y objetos ya salen de la ROM de cada jugador (ADR 0042): no se traducen.

## Decisión

- **Cada paquete guarda sus textos en `src/texts/`**: `es.ts`, `en.ts` e `index.ts`, que los junta en `texts: Record<Locale, Texts>`. Se usan con `texts[locale]`.
  - El español es la referencia: `Texts = typeof es`. Al otro idioma no le puede faltar ni sobrar un texto, porque no compila.
  - Un texto con variables o plurales es una función.
- **El núcleo define `Locale`**, la lista de idiomas, y tiene sus propios textos como un paquete más. No conoce los de los demás.
- **Lo que se escribe en el motor sale ya traducido**, con `ctx.locale` (`SessionContext`). La app se lo da al proceso del motor al arrancarlo (`EngineConfig.locale`) y no cambia durante la sesión.
  - `startSession` usa el español si no se le dice otra cosa, para las herramientas y los tests. Quien aloja una partida no puede olvidarlo: `EngineHostDeps.locale` es obligatorio.
- **Lo que se escribe antes de que haya sesión recibe el idioma**: `SystemPlugin.readHeader(rom, locale)`, que puede decir por qué una ROM no sirve (ADR 0074), a través de `identifyRom`. Este usa el español si no se le dice otra cosa, como `startSession`.
- **Las tablas de datos de un juego llevan la clave del texto, no el texto**: así siguen siendo datos, iguales en todos los idiomas. Los jefes de la historia son `BossData`, y `nameBosses` (familia) les pone los nombres.
- **El `name` de un plugin no se traduce**: es para los registros. Cómo se llama cada funcionalidad para el jugador lo dice la ventana, por su id, con sus propios textos (`featureName`, en `apps/desktop/src/texts`).
- **Las interfaces reciben `locale` como propiedad**, y se la pasan a sus componentes.
- **Los dos motivos que ya viajaban por la sala llevan al lado su idioma**, `lang`, opcional: por qué alguien no puede combatir (`busy` en los retos y `why` en los combates en pareja). Si es el del lector, se enseña; si no, un motivo general en el suyo. Sin `lang` (una app anterior) cuenta como español.
- Los mensajes para quien programa (`console.error`) y los de las herramientas siguen en español.
- **Hasta que todos los textos estén en su sitio, la app va fija en español** (`apps/desktop/src/locale.ts`) y no enseña ningún selector: no se ve una app a medio traducir.

## Alternativas consideradas

- **Una librería (i18next, FormatJS…):** otra dependencia para lo que TypeScript ya hace. Comprobar claves y variables al compilar pide configuración aparte.
- **JSON por idioma:** más conocido para quien traduce, pero habría que escribir las variables, los plurales y la comprobación de claves.
- **Mandar códigos a la ventana y traducir allí:** la ventana tendría que conocer los textos de cada motor, y los motivos (`Unavailable.reason`) dejarían de ser un texto listo para enseñar.
- **Mandar por la sala un código en vez del motivo:** daría todo el detalle a todos, pero muchos de esos motivos los escriben los motores (`Unavailable.reason`): habría que cambiar las capacidades y todos los motores.
- **Un contexto de React con el idioma:** si se olvida ponerlo, sale el idioma por defecto sin avisar; una propiedad que falta no compila. Además, el núcleo no puede tener React y una funcionalidad puede no ser de ninguna familia.

## Consecuencias

- Un texto nuevo se escribe en todos los idiomas en el mismo cambio.
- Añadir un idioma es añadirlo a `Locale`: el compilador señala cada paquete al que le falta su archivo.
- Quien traduce edita TypeScript, aunque sea un archivo con solo textos.
- Cambiar de idioma con un juego abierto cambia la ventana, pero los avisos del motor siguen en el de antes hasta abrir otro juego.
- Los nombres de los juegos y de sus versiones (`EngineGame.name`, `label`) siguen en español: `label` viaja en el anuncio de juego. Se decide antes de enseñar el selector (#430).
- Un texto escrito por el motor no debe viajar por la sala: el amigo lo leería en el idioma de quien lo manda.
