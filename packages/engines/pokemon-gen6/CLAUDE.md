# @ss-link/engine-pokemon-gen6

Motor Pokémon (6.ª generación): X e Y (capa `engine`: depende de `core`, `family-pokemon` y `system-3ds`). Cambia el juego en marcha solo `overworld/`, que además ejecuta código en él (ADR 0074); lo demás **solo lee**.

- **X e Y son un programa y dos juegos**: cómo son sus objetos por dentro está en `game.ts` (`program`), y las direcciones de cada ROM, en `versions/*.json`. En las dos ROMs europeas 1.0 son iguales. Nunca «si es X».
- `identifyGen6`: huella → código completo («no verificada») → prefijo `EKJ`/`EK2`, y solo en 3DS. Con solo el prefijo no se lee nada: `scanParty` recorre la memoria entera, y en la 3DS no se puede.
- **Se llega a todo desde direcciones fijas del programa** (`0x005…`), y se lee siempre a trozos. Lo primero de cada objeto dice de qué clase es (`gameDataClass`…): si no es la esperada, es otro programa, como el de la actualización 1.5, y se dice que esa versión no se sabe leer.
- `PARTY`: `[gamePointer]` `+0x1C` es el juego en marcha; en `+0x14`, el equipo: seis punteros y la cantidad en `+0x18`. Los 232 bytes de cada Pokémon y los 28 de combate están en sitios distintos.
  - **`0x08C79DA8`, la dirección que dan otros proyectos, no es el equipo en vivo**: es la copia de la partida, y solo cambia al guardar. Con ella no se ven ni los PS ni lo recién capturado.
  - En combate, el juego lucha con una copia y la vuelca al acabar, como en la 4.ª generación (#127). Mientras tanto, los PS de `PARTY` son los de antes. La app usa `BATTLE.player` para el equipo en combate.
- `POSITION`: el mapa va en una pieza del programa que se carga y se quita (`DllField`), así que se busca por su nombre en la lista que empieza en `[modulesPointer]`. En sus datos, `+0x7E4` es una copia de cómo está el jugador: el mapa y X, altura y Z, con 18 unidades por casilla.
  - En los combates y en pantallas como la del equipo no está `DllField`: se da la última leída. Se olvida en el título (`DllTitle`, `DllStartMenu`) y al reiniciar. Al cargar un estado guardado hecho en un combate, es la de antes de cargarlo hasta volver al mapa.
  - Al volver de un combate y en algunas escenas la copia está a cero un rato. El mapa 0 existe (el pueblo del principio): lo que se descarta es la posición.
  - Los exteriores comparten coordenadas de un mapa a otro; cada interior tiene las suyas.
- `SAVE_REPAIR` (`save-repair.ts`, ADR 0077): el fallo de X e Y 1.0 al guardar en las calles de Luminalia (mapas 63 a 68). Se conoce porque, recién cargada la partida, el jugador se queda en la casilla (0,0) de una calle; `POSITION` no da nunca ese sitio.
  - Reparar es seguir dentro de un edificio de la misma calle (`streets`, en `game.ts`). En el archivo (`saveFile`), el bloque 4 lleva dos veces dónde está el jugador, y el 10, los personajes del mapa: hay que cambiar los dos, porque en la calle se va sobre raíles. Detrás de todo, la tabla con la suma CRC16-CCITT de cada bloque.
  - Se atasca, por ejemplo, en el mapa 64, de (11,121) a (10,116), y no siempre: una partida mala puede cargar bien de vez en cuando.
- `GAME_TEXT` (`text.ts`): la ROM trae un paquete de textos por idioma, y el de la partida está en los datos de la partida (`program.language`), a 0 hasta que el juego la carga. `gameLanguage` lo mira cada 30 fotogramas, y solo mientras alguien espere un nombre. Dónde está cada lista, en `game.ts` (`archives`), igual en X y en Y.
- `BATTLE` (ADR 0024): desde el segmento de datos de `DllBattle`, el puntero de `+0x472C` lleva al contexto. El grupo de cada entrenador se reordena con el campo y el índice original se conserva. Los datos del combatiente se superponen a su PK6. Detalles y contrastes en [la investigación](https://github.com/SamuelFriasNieto/ss-link/blob/7602601d/docs/combate-xy.md).
- `POKEDEX`: en los datos de la partida, `+0x13654` (en el archivo, `0x15000`). Se comprueba la firma y se reúnen los cuatro grupos de vistos y las dos procedencias de los capturados. Comprobado en la Ruta 2, también al ver una especie nueva sin guardar.
- `LEARNSETS`: la ficha personal da el índice de la primera forma con datos propios. Las 721 listas base y las 77 de formas se contrastaron con `personal_xy` y `lvlmove_xy.pkl` de PKHeX en los dos juegos. La descripción sale del archivo 15 del idioma de la partida.
- **El mapa** (`overworld/`, ADR 0028): `OVERWORLD` y `ON_SCREEN`. Los números están en `game.ts` (`program.map`) y son iguales en X y en Y; de cada ROM solo cambian `loopSite` y `loopStep`, el `bl` del bucle principal al que se engancha `GameCaller`.
  - `commands.ts`: las funciones del juego, por su huella, y nuestro código, en una página pedida a la consola. `field.ts`: el mapa en marcha y sus 32 huecos de personaje. `zones.ts`: los exteriores de cada mapa (`area` de `Actor`), de la tabla de zonas de la ROM. `overworld.ts`: a quién crear, mover o quitar, una orden por fotograma.
  - **Ninguno nuestro puede existir sin `unsaved` ni sin `stays`**: con la primera no entra en la partida, y sin la segunda el juego se cuelga al pasar andando a otra zona.
  - No quites a nadie con `0x3D5818`, que descarga también su modelo: se cuelga.
  - De pie es la acción 1: la 0 para la animación donde esté, a medio paso. Al cambiar de casilla hay que ponérsela y pedir que mire el suelo: si no, conserva la sombra (o la falta de ella) de donde nació.
  - Sin modelo es `drawing` a 0. La marca `0x800000` de `more` solo dice que está fuera de la pantalla.
  - Antes de crear: el jugador ha podido moverse, no hay evento en marcha, quedan más de seis huecos y caben los datos de un modelo (`largestFree`). Sin ese sitio, el juego se para.
  - Quien hace Surf o va montado en un Pokémon manda `hidden`, y todavía no se dibuja a nadie así. Luminalia no se ha probado.
- `SPRITES` (`sprites.ts`): los iconos, de 40×30. El de cada especie, forma y hembra sale de una tabla del código del juego copiada en `icons.json`; el dibujo reflejado que también hay en ella no se usa.
- Con el juego real, `pnpm --filter @ss-link/tools n3ds` comprueba todo esto menos el mapa, que es de `tools overworld`, y `pnpm ready` lo pasa solo.
- Lo demás está declarado como ausente (`NOT_YET`, en `index.ts`). Al hacer una capacidad, sácala de ahí.
- Fuentes: [RE-DEX](https://github.com/Recoi1/RE-DEX) (MIT), `docs/re/x-field-move-models.md`, para el jugador. El equipo en vivo y las rutas desde direcciones fijas se encontraron con el juego (#412): andando, cruzando puertas, con combates, una captura y un reinicio en Y, y casi todo repetido en X.
