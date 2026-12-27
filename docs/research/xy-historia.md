# La historia de X e Y

Investigación de la parte 1 del [#452](https://github.com/SamuelFriasNieto/ss-link/issues/452), hecha el 27-12-2026 con las ROMs europeas 1.0 (`EKJA`, X, y `EK2A`, Y). Dice qué jefes hay, qué deja en la partida ganar a cada uno y hasta cuándo tiene que esperar quien recibe la victoria.

Casi todo sale de **leer los guiones de la ROM**, no de jugarlos. Lo visto en el juego o en una partida está en [Comprobado y sin comprobar](#comprobado-y-sin-comprobar).

## Lo principal

- **Una sola tabla vale para los dos juegos.** Los guiones de los 360 mapas, los que corren al cargarlos y los 59 comunes son idénticos. Lo que es de X o de Y se pregunta dentro del guion.
- Propongo compartir **26 victorias**: 8 líderes, 9 del Team Flare y sus científicos, 7 del rival, Beni y el profesor, el combate de Corelia en Pueblo Crómlech y el de los amigos en la Ruta 19.
- **La megaevolución no se pierde.** El Mega-Aro no lo da el gimnasio de Corelia, sino la escena de después, en lo alto de la Torre Maestra (mapa 182). Esa no se comparte: cada uno la hace en su partida, y con ella recibe el Mega-Aro y puede quedarse a Lucario. Sin ella, además, no se recibe Surf.
- **El rival cambia de número, no de efecto.** Es Serena o Kalm, según el aspecto del jugador, y hay tres de cada uno según el inicial (`V16432`: 0, 1 o 2). Ganar deja lo mismo en los seis casos.
- **El legendario sí cambia** (Xerneas en X, Yveltal en Y), y está pegado al último combate con Lysson: por eso ese combate no se comparte.

## Los jefes, en orden

- `V` es una variable (en decimal, como en el guion; «1→2» es el valor de antes y el de después) y `F` una marca (+ se pone, − se quita).
- **Espera** es la condición que propongo para `ready`. «—» es que no espera.
- **Fuera** son los mapas donde no se da (`awayFrom`): donde está el jefe y donde hay alguien o una escena que cambia.
- «Puerta» se explica debajo.

| Jefe | Entrenadores | Qué deja | Qué da | Espera | Fuera |
| --- | --- | --- | --- | --- | --- |
| **1. Violeta**, Ciudad Novarte (56) | 6; gimnasio: 39, 40, 48 | medalla 0; V16610=1, V16634=1; +F617; −F717 | MT83 | — | 55, 56 |
| Beni, Ruta 5 (262) | 573 | V16509 1→2 | 3 Mieles (opcional) | V16509 ≥ 1 | 262 |
| **2. Lino**, Ciudad Relieve (160) | 76; gimnasio: 63, 64, 105, 106 | medalla 1; V16544=1, V16543=1; −F867, 676 | MT39 | — | 21, 160, 268 |
| Corelia, Pueblo Crómlech (21) | 613 | V16543 3→4; +F714 | — | V16543 ≥ 3 | 21 |
| Rival, Torre Maestra (181) | 581-583 o 329-331 | V16542 6→7; +F673, 674, 698, 700, 798 | — | V16542 ≥ 6 | 172, 181 |
| **3. Corelia**, Ciudad Yantra (175) | 21; gimnasio: 83, 84, 146, 147 | medalla 2; V16542=8, V16535=7; +F702 | MT98 | V16542 ≥ 7 | 172, 175, 181 |
| Rival, Ciudad Témpera (188) | 578-580 o 184-186 | V16524 0→1; +F646 | — | V16535 ≥ 8 | 188 |
| **4. Amaro**, Ciudad Témpera (191) | 22; gimnasio: 121-124 | medalla 3; V16524=2, V16533=1, V16632=1; −F711, 2689 | MT86 | V16524 ≥ 1 | 188, 189, 191, 272 |
| Amapola, Central de Kalos (337) | 175 | V16529 2→3, V16532=1, V16533=3; +F425, 649, 650, 652, 712 | 2 Restaurar Todo (opcional) | V16529 ≥ 2 | 189, 272, 336, 337, 338 |
| **5. Lem**, Torre Prisma (78) | 23 | medalla 4; V16578=10, V16581=3 | MT24 | V16581 ≥ 2 | puerta |
| Rival, Ruta 14 (273) | 584-586 o 332-334 | V16545 1→2; +F692, 693, 694, 695, 774, 2693 | — | V16545 ≥ 1 | 93, 273, 274 |
| **6. Valeria**, Ciudad Romantis (203) | 24; gimnasio: 243, 245, 248, 250 | medalla 5; V16627=1, V16547=1; +F692; −F718, 720, 2690 | MT99 | V16545 ≥ 5 | puerta |
| Científicos, Fábrica de Poké Balls (312) | 348 y 350, con el rival al lado | V16548=2, V16549=3, V16550=1, V16551 2→3, V16589=1, V16603=1; +F722-725, 729-732, 738; −F737 | Master Ball y Pepita Grande (opcionales) | V16551 ≥ 2 | 200, 201, 309-312 |
| Melia, Gruta Helada (316) | 346 | V16553 1→2, V16552=3, V16554=1; +F739, 740, 742, 744; −F745, 746, 2691 | — | V16553 ≥ 1 | 278, 313, 316 |
| Rival, Ciudad Fluxus (211) | 587-589 o 335-337 | V16555 1→2; +F748 | — | V16555 ≥ 1 | 211 |
| **7. Ástrid**, Ciudad Fluxus (215) | 25; gimnasio: 170-173, 365, 366, 373-375 | medalla 6; V16555=3; +F2688; −F748, 1032 | MT04 | V16555 ≥ 2 | puerta |
| Lysson, Laboratorios Lysson (96) | 303 | V16569 0→1; +F781 | — | V16566 ≥ 3 | 96 |
| Amapola, Laboratorios Lysson (96) | 344 | V16569 1→2 | — | V16569 ≥ 1 | 96 |
| Caléndula y Begonia, Laboratorios Lysson (98) | 349 y 351, seguidas | V16571 0→1 | — | V16566 ≥ 3 | 98 |
| Melia, Laboratorios Lysson (99) | 347 | V16572 0→1 | **Llave Ascensor** | V16566 ≥ 3 | 99 |
| Xero, Laboratorios Lysson (95) | 345 | V16568 0→1; +F779 | — | V16566 ≥ 3 | 95 |
| Lysson, Guarida Team Flare (339) | 525 | V16584 0→1, V16570=1; +F783, 784, 797 | — | V16543 ≥ 7 | 21, 97, 339 |
| Ciprés, Pueblo Mosaico (38) | 328 | V16564 0→1; +F768; −F2688 | — | V16555 ≥ 5 | 38, 85 |
| Amigos, Ruta 19 (281) | 321-323, 324 y 325, seguidos | V16574 0→1; +F791, 792, 793 | **MO05 Cascada** | V16555 ≥ 5 | 281 |
| **8. Édel**, Ciudad Fractal (226) | 26; gimnasio: 31, 32, 168, 169 | medalla 7; V16565=2; −F770, 2692 | MT13 | V16574 ≥ 1 | puerta |
| Rival, Calle Victoria (325) | 593-595 o 341-343 | V16601 0→1; +F835 | 2 Revivir Máximo (opcional) | medalla 7 | 325 |

### «Puerta»: la escena de salir del gimnasio

Cuatro líderes dejan lista una escena que salta **al llegar al mapa de fuera por cualquier sitio**. Lo que la prepara se retiene hasta que el jugador entre en ese gimnasio (el `exit` del ADR 0053):

| Gimnasio | Se entra en | Se retiene | Dónde salta |
| --- | --- | --- | --- |
| Lem | 77, 78 | V16581=3 | plaza de la Torre Prisma (69) |
| Valeria | 203 | V16547=1; −F718, 720 | Ciudad Romantis (200) |
| Ástrid | 215 | V16555=3; −F748 | Ciudad Fluxus (211) |
| Édel | 226 | V16565=2; −F770 | Ciudad Fractal (222) |

- Las de Violeta (mapa 55) y Amaro (188 y 189) son casillas que se pisan, no escenas de entrada: basta con `awayFrom`. **Falta verlo en el juego.**
- La de Ástrid es el paso a la parte del Team Flare. Mientras no vaya a su gimnasio, la historia no sigue: es lo que avisa el panel.

### Otros detalles

- **Bajar una variable:** Yantra pone `V16535` a 7, luego a 9 en la torre y al final a 8, al dar Surf. Por eso el rival de Témpera espera a «≥ 8»: vale con la torre hecha.
- **La Master Ball y la Pepita Grande** se dan las dos, se elija lo que se elija. Hoy `bonus` lleva un solo objeto: en la parte 4 hará falta admitir varios.
- **Violeta y el Repartir Experiencia:** lo da Alexia al salir de Novarte a quien tenga la medalla 0. Quien reciba a Violeta lo consigue igual.
- **Las marcas 2687 a 2693** las ponen y quitan los líderes, el rival de la Ruta 14 y Ciprés, y ningún personaje depende de ellas. Se copian para que la partida quede como si hubieras ganado tú.

## Lo que no se comparte

| Combate | Por qué |
| --- | --- |
| Xana en Pueblo Acuarela (8; 137-139), Ciprés en Luminalia (85; 327) y el doble con el rival en la Ruta 7 (264) | La historia sigue aunque pierdas. El de Ciprés trae además un inicial de Kanto y su megapiedra |
| **Corelia en lo alto de la Torre Maestra** (182; 188) | Da el Mega-Aro y a Lucario. Se repite hasta ganar |
| Lysson, el último (341; 526) | Va seguido del legendario, distinto en X y en Y, que cada uno captura |
| Alto Mando (187, 269-271), Dianta (276) y lo de después (Ciudad Batik 599-601 o 519-521, Handsome) | La Liga queda fuera por el ADR 0053 |
| Alejandro (321; 302), en la entrada de la Liga | Pide las ocho medallas; después solo queda la Calle Victoria |
| Ruth y los patines (53; 166) | Es opcional |

**Reclutas y comandantes con guion propio.** Un recluta no es jefe (#185), y los comandantes no tienen nombre. Cada uno gana los suyos: 107, 108 y 111 (Cueva Brillante), 109 (Ruta 10), 308 (Ruta 13), 183, 176 y 174 (Central de Kalos), 304 (Fábrica), 317 (Gruta Helada), 326 y 352 (Café Lysson), 313 (Pueblo Crómlech), los dobles de la guarida (340) y 473, 477, 478 y 479 (341).

## Los entrenadores corrientes

**Vencido es la marca `1740 + número de entrenador`.** La ponen los guiones comunes 52 y 55, a los que llaman los personajes con guion `3000 + n` (y `5000 + n`, el segundo de una pareja). A los jefes no se les pone, salvo a los de su gimnasio.

Con personaje en algún mapa hay 231:

`1, 3, 27, 31-32, 36-37, 39-50, 52-53, 55-61, 63-72, 77-92, 95-102, 104-106, 110, 112-116, 121-124, 129, 140-153, 156-158, 160-165, 168-172, 177-182, 243, 245, 248, 250, 305-306, 309-312, 315-316, 318-320, 353, 356-357, 360-372, 376-379, 388-404, 406, 408-416, 419-434, 459-460, 480-484, 508-510, 516-517, 524, 527-550, 554-558, 603`

- **Propongo quitar 508, 509, 510, 516 y 517:** solo están en los laboratorios (102) durante una misión de Handsome, después de la Liga.
- Los del gimnasio de Ástrid 173, 373, 374 y 375 no tienen personaje con ese guion, pero ella los marca: van con el jefe.
- **El Bastión Batalla (329-333) pone y quita la marca** a los suyos cada vez. No son personajes con guion `3000 + n`, así que no están en la lista.

## Dónde está en la partida

Desplazamientos en el archivo `main`, de 415.232 bytes, iguales en los dos juegos:

| Qué | Dónde |
| --- | --- |
| Variable `v` | `0x14A00 + (v − 16384) × 2`, u16; 376 |
| Marca `f` | `0x14CF0 + f / 8`, bit `f % 8` |
| ID del entrenador | `0x14000`, u32 con la parte secreta |
| Juego en que se empezó | `0x14004`: 24 X, 25 Y |
| Nombre | `0x14048`, UTF-16 |
| Medallas | `0x420C`, un bit por medalla |

En la memoria, cada bloque está entero en los datos de la partida (lo que señala `program.gameData`), con otra separación. Visto en los dos juegos, comparando lo recién guardado con la memoria:

| Bloque | En el archivo | En los datos de la partida |
| --- | --- | --- |
| Bolsillos | `0x400` | `+0x2D8` |
| Dinero y medallas | `0x4200` | `+0x3418` |
| Entrenador | `0x14000` | `+0x129B0` |
| Variables y marcas | `0x14A00` | `+0x1314C` |

La copia de respaldo no existe: el archivo es uno, con una suma por bloque (ADR 0077).

### Los bolsillos

Bloque `0x400`. Cada hueco son dos u16: objeto y cantidad.

| Bolsillo | En el archivo | Huecos |
| --- | --- | --- |
| Objetos | `0x400` | 400 |
| Clave | `0xA40` | 96 |
| MT y MO | `0xBC0` | hasta `0xD68`, 106 |
| Medicinas | `0xD68` | 64 |
| Bayas | `0xE68` | 72 |

## Comprobado y sin comprobar

**Comprobado**

- Todos los guiones se leen enteros, sin órdenes desconocidas, y el volcado de X y el de Y son iguales.
- En las dos partidas de prueba (Ruta 2): ID, nombre, variables, y los bolsillos de objetos (9 Poké Balls), clave (Mapa y Holomisor) y medicinas (Poción). Las variables valen lo que dicen los guiones ahí: `V16508` = 7, `V16500` = 3, `V16432` = 1.
- Las marcas y su sitio, con los objetos del mapa (#448).
- **Medallas, MT y bayas:** puestas en una copia en memoria, el juego las enseña (la medalla, en Y; la MT83 y dos bayas, en los dos) y las guarda en esos sitios.

**Sin comprobar en el juego**

- La marca de un entrenador vencido, tras un combate de verdad.
- **Las dos partidas de prueba se empezaron en Y** (`0x14004` = 25), también la que se usa con X. Para saber el juego hay que mirar la ROM, no la partida.
- Recibir un jefe, las escenas de puerta retenidas y las condiciones de «Espera»: salen de leer qué valor tiene cada variable antes del combate.
- En qué orden deja el juego un objeto nuevo en cada bolsillo.

## Fuentes

- `tools/research/xy-scripts.ts`: escribe en texto los guiones de una ROM, un resumen de lo que cada uno cambia en la partida y una lista de quién usa cada variable y cada marca. Lo que saca lleva textos del juego: no se sube.
- [PKHeX](https://github.com/kwsch/PKHeX): posiciones de los bolsillos, las medallas y el entrenador.
