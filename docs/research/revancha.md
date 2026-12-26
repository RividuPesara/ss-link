# Revancha contra entrenadores vencidos: qué se puede hacer y cómo

Investigación del issue #396 (parte 1 de #395), 2026-12-26. Probado en el juego real con copias de partidas y las sondas de `tools/research/`. No hay código de la app.

## Respuesta corta

Se puede en la 4.ª generación (HG/SS, Platino, Diamante y Perla) y en Blanco y Negro, con el mismo mecanismo, para entrenadores corrientes y líderes. **Solo se escriben datos**: ni se cambia código del juego ni se quita la marca de vencido, que era lo que chocaba con `catchUp`.

## El mecanismo

Los guiones del mapa son órdenes que un intérprete lee de la RAM, y su puntero está a la vista. Al hablarle a un vencido, el guion acaba siempre igual: su frase, *esperar botón*, *cerrar ventana*.

1. La app ve el puntero parado en ese final y que el entrenador **ya estaba vencido al empezar la conversación**.
2. Escribe en memoria libre un guion propio de 112 a 144 bytes y lleva ahí el puntero.
3. Ese guion espera en un bucle con una cuenta atrás de 60 vueltas, que la app renueva en cada consulta, y una variable con la respuesta:
   - **Sí**: cierra la ventana, presentación de siempre (los líderes, sin ella), orden de combate, y mira si se ha ganado. Si se pierde, la derrota normal.
   - **No**: vuelve al *cerrar ventana* original.
   - **La app no está**: se agota la cuenta y vuelve al *esperar botón* original, como si nada.

Al ganar no pasa por el final original de la victoria, así que no hay medalla, MT, escena ni registro de teléfono.

### Dónde está cada cosa

| | HG/SS | Platino, Diamante, Perla | Blanco y Negro |
|---|---|---|---|
| Entorno del guion | tarea del mapa `+12`, marca 222271 | igual | evento `+0x0C`, palabra 0, marca 0x3643f |
| Número de guion | entorno `+0x0A` | igual | estructura `+4` |
| Puntero del guion | contexto (entorno `+0x38`) `+8` | igual | máquina `+0x14` (`u32(u32(trabajo+4)+4)`) |
| Variables especiales (0x8000…) | entorno `+0x8C` | entorno `+0x88` | estructura `+0x7C` |
| Esperar botón, cerrar | 0x32, 0x35 | 0x31, 0x34 | 50, 62 |
| Combate, ¿ganado?, derrota | 0xD5, 0xDC, 0xDB | 0xE5, 0xEC, 0xEB | 133, 141, 140 |
| Marca de vencido | 1360 + n | 1360 + n | 1420 + n |

Los entrenadores corrientes usan un guion común (3000 + n − 1); cada líder, el de su mapa. Los guiones propios enteros están en `build()` de `tools/research/rematch.ts`.

## Comprobado en el juego

HG inglesa salvo donde pone SS (SoulSilver española); Pt, D, P, B y N son las otras ROMs.

| Qué | Dónde | Resultado |
|---|---|---|
| Ganar a uno corriente: combate con su equipo, y de vuelta en el mismo sitio | HG, SS, Pt, D, P, B, N | bien |
| Perder: al Centro Pokémon, sin cambios en la partida | HG (y contra un líder), Pt, D, B | bien |
| Decir que no: mapa libre, sin cambios, y se puede volver a preguntar | HG, SS, Pt, D, B | bien |
| Sin la app: la frase espera al botón y se suelta | Pt, B | bien |
| Cargar un estado mientras pregunta: vuelve a preguntar | HG, Pt, D, B | bien |
| Dos revanchas seguidas | HG | bien |
| La app consulta uno de cada 5 fotogramas | HG, Pt, B | bien |
| Pareja de entrenadores (combate doble) | HG (2), Pt (2) | bien |
| El combate se retiene para ofrecerlo a la pareja (`phase` = `challenged`) | HG, Pt, B | bien |
| `soloSettings` iguala los niveles | HG (y un líder), Pt, B | bien |
| Líderes | HG: Pegaso (Falkner), Blanca (Whitney). Pt: Roco, Mananti, Fantina. D: Roco. B: Aloe, Yakón, Gerania, Iris y Lirio | bien |

**Marcas y variables** tras ganar: en D, P, B y N, ninguna. En HG/SS cambia la 0x4013 (temporal del propio guion). En Platino, la 0x404D: por su sitio en la lista de pret y sus valores, los turnos del último combate (`VAR_TOTAL_TURNS_LAST_BATTLE`). Con Roco se puso además la marca de su MT: esa partida no la había recibido y la da su guion **antes** de nuestra pregunta. Repetido con la MT ya recibida, no cambia. Con Mananti pasó lo mismo con la suya, sin repetir.

## Lo que hay que cuidar al programarlo

- **«Ya vencido» se mira al empezar a hablar**, no al acabar la frase: tras la primera victoria, los líderes (y en Blanco y Negro los médicos y los que dan objetos) llegan al mismo final. La sonda no lo mira de verdad.
- **Combates dobles**: el guion propio tiene que mirar que haya dos Pokémon que puedan luchar, como el del juego. La sonda no lo hace.
- **Teléfono (HG/SS)**, leído en el guion y sin probar: con el número registrado llega a la frase y pregunta una vez. Sin registrar, el juego ofrece el número y no hay frase, así que no se pregunta. Con regalo o revancha pendientes, va antes lo del juego. No se debe volver por el final de la victoria (orden 462 con contacto 255).
- **Orden 454 (HG/SS)**: el juego la ejecuta justo antes del combate y la sonda no. No se notó nada; hay que saber qué hace.
- **Sitio en memoria libre**: la sonda usa el principio + 0x400. El de verdad se reserva junto a los demás bloques del motor.
- **La capacidad** cabe igual en los dos motores: «este entrenador pregunta» y «contesta sí o no». Lo que cambia es dato (órdenes y desplazamientos) y el guion propio.
- La lectura de `BATTLE` puede tardar hasta 5 s de reloj donde el puntero no se conoce (SS española): no sirve para saber que la revancha ha empezado.

## Sin probar

- Que un amigo **se una de verdad**: solo se ha visto que el combate se le ofrece.
- Blanco y Negro: el trío del primer gimnasio, los otros tres líderes, los médicos y los combates dobles. Los líderes de Negro, solo con la ROM de Blanco (Lirio).
- Platino y Diamante: los demás líderes. Leídos en la ROM, todos los encontrados tienen el mismo final; en Diamante no se localizó el combate de Fantina (318).
- Brock (HG): la pregunta y el combate salen, pero el jugador automático no lo acabó en el tope de turnos.
- Guardar después de una revancha y volver a abrir la partida.
- Alto Mando, Campeones y rivales: fuera del alcance.

## Las sondas

`rematch.sh <carpeta> juego:caso[:opciones]…` se lanza desde `tools/`, con la carpeta de las ROMs en `ROMS`, y corre varios casos a la vez con `rematch.ts`, que explica los casos y las opciones. Pide las copias de las partidas en `<carpeta>/sav`. `rematch-leaders.ts`, `rematch-where.ts` y `rematch-doubles.ts` buscan líderes, entrenadores y parejas en la ROM; `rematch-dump.ts`, `rematch-script.ts` y `bw-scripts.ts` vuelcan guiones.

Dos trampas de estas sondas: el motor carga datos de la ROM con promesas, así que un bucle síncrono nunca le deja terminar (hay que esperar una vez con `await`); y el reto retenido espera a que alguien llame a `fightAlone`, también con ajustes a solas.

## Referencias

LinkCable (código público de su web, leído el 2026-12-26) cambia la tabla de órdenes en la 4.ª generación, y en la 5.ª quita la marca, vuelve a pulsar A y la repone. Nombres de órdenes y guiones: pret (pokeheartgold, pokeplatinum, pokediamond).
