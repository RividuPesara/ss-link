# Combates en pareja en Pokémon X e Y: el combate por conexión vale

Investigación para la parte 1 del issue #454. Pregunta: ¿puede hacerse en X e Y de un combate de la historia el que el juego ya trae para dos consolas contra dos entrenadores (ADR 0038), cambiando sus funciones de comunicación?

**Sí, vale.** Un prototipo lo ha jugado de principio a fin con un X (en inglés) y un Y (en español): un combate de la historia retenido, convertido y ganado, con los dos de vuelta en el mapa y el guion del retado siguiendo como siempre. También perdiendo y cortando la conexión. Es más fácil que en Blanco y Negro: **el propio juego da la experiencia y el premio a los dos**, y todas las funciones que hay que cambiar están en el programa, que no se carga ni se quita.

Solo hechos. Lo que no se ha comprobado va marcado **[sin confirmar]**.

## Cómo se ha comprobado

`tools/research/xy-link-battle.ts` arranca los dos juegos (`xy-link-game.ts`, uno por proceso) y lleva los paquetes de uno a otro. Direcciones de las europeas 1.0, iguales en X y en Y: `DllBattle.cro` es idéntica y el programa solo difiere en 17 palabras. Sirven para encontrar las huellas, no para escribirlas en el motor (ADR 0008).

El combate de Benigno se repite con `--escena=262,2,16509:1 --entrenadores=573,573 --repartir=1` y `--caso=gana` o `--caso=perder --equipo=1`; los demás, sin `--escena` y con `--entrenadores=27,31` (o `27,27 --repartir=6` para uno solo).

| Caso | Resultado |
| --- | --- |
| Dos entrenadores (27 y 31), individual por puesto | Se ve lo mismo en los dos juegos: elección, turnos y final |
| Combate de la historia de verdad (Benigno, mapa 262), retenido con su guion | Ganado. Experiencia a los dos, 1200 de premio a cada uno, y el guion del retado sigue |
| Perder | Los dos van a curarse y pagan. Hacen falta tres datos (abajo, «El final») |
| Un entrenador solo en los dos puestos, con dos Pokémon | Funciona, con cinco palabras cambiadas en `DllBattle`. No se ha jugado hasta el final |
| Un entrenador solo con un Pokémon | El segundo puesto sale con uno sin datos («Nv. 999»). Hay que prestarle otro, como en la 5.ª generación (`spareFor`) |
| Cortar la conexión a medias | Los dos vuelven a un estado guardado con el combate retenido (1,1 s los dos a la vez): el retado lo pelea a solas y el compañero queda libre en el mapa |

Sin probar:
- la megaevolución, una por jugador **[sin confirmar]**; el turno de cada uno viaja en la orden 8, así que debería verse en los dos;
- el relevo cuando cae uno y quedan más, los acompañantes de la historia y el menú de movimientos sin hueco: en una prueba salió en el juego del compañero para un Pokémon suyo, como debe ser, pero no se ha mirado a fondo;
- otros idiomas, el retraso de una red de verdad y guardar después;
- un equipo modesto. En un Ryzen 5 5600X, dos juegos a la vez y sin ventana tardan unos 2,5 ms por fotograma cada uno (hay 16,7). En la app cada amigo mueve solo el suyo.

**La conexión local que imita Azahar no ahorra trabajo**: en la versión libretro las salas (`ENABLE_ROOM`) están entre las opciones incompatibles y no hay forma de entrar en una.

## El conector

Se cambian en el programa, con el mapa en marcha, por `ldr pc, [pc, #-4]` y la dirección de lo nuestro. `DllBattle` las llama desde ahí.

| Función | Dirección | Qué se pone |
| --- | --- | --- |
| Mandar a todos `(red, datos, tamaño, orden)` | `0x408240` | A una cola. También le llega a quien lo manda |
| Mandar a uno, con la máscara en `[sp]` | `0x408324` | A la misma cola. La máscara es `1 << número` |
| Recibir de uno `(red, &quién, búfer, máx, [sp] orden, [sp+4] &tamaño)` | `0x408348` | De la cola |
| Recibir cualquiera, `[sp]` = `&orden` | `0x40809C` | De la cola |
| Esperarse · ¿ya han llegado? | `0x407C9C` · `0x407C4C` | El punto, y si el otro ha llegado al mismo |
| Qué consola soy · cuántas hay | `0x408850` · `0x4082B8` | 0 o 1 · 2 |
| Empezar · lista · cerrar · ocupada | `0x407A0C` · `0x407DD8` · `0x408830` · `0x4088B4` | 0 · 1 · 0 · 0 |
| Otra pantalla: crear · mandar · recibir | `0x408B08` · `0x408A3C` · `0x4088C4` | No se ha llegado a usar |
| ¿Se ha cortado? | `0x3FCEB4` · `0x12BE30` | 0. Decir que sí a mitad de un combate no lo cierra |

- «Quién» es el número de consola, no el puesto. Con la misma versión decide la 0.
- Son ocho órdenes, las de Blanco y Negro: versión (1, 4 bytes), semilla y reglas (2, 24), equipo (3, 1560), equipos de los rivales (4), fichas (5 y 6), lo que hay que hacer (7) y la respuesta (8).
- El equipo viaja entero (seis huecos de 260 bytes) y quien lo recibe cuenta los que no están vacíos: para dejar uno más corto hay que vaciar el hueco (`0x39BB18`).
- El prototipo pide a la consola `0x22000` bytes para el código y dos colas de `0x10000`, con `OwnMemory`. No hace falta buscar memoria libre.

## Retener y convertir

- Todos los combates de entrenador de los guiones nacen en `0x4F37E8` y son de una clase (`0x59911C`) con el paso en `+0x18`. Con un paso de 9 o más el evento **se queda quieto sin hacer nada**; con 0, arranca. Cambiando `0x4F3828` por `str r3, [r0, #0x18]` nacen todos retenidos. Si la app no contesta nadie los suelta: hace falta la espera con límite de los demás motores.
- Los que se pelean con equipo prestado son de otras clases (`0x5994E0`, `0x5993B8`, `0x5995D0`) y quedan a solas sin hacer nada.
- La preparación está en `+0x2C` del evento:

| Desde ella | Qué es |
| --- | --- |
| `+0` · `+1` | Rival (1 entrenador) · regla (1 doble) |
| `+0x1C` | Cuánto sube o baja el nivel de los del entrenador, con signo **[sin confirmar en el juego]** |
| `+0x2C`, 24 bytes | Escenario y música |
| `+0x44` · `+0x48` · `+0x49` · `+0x4A` | Red · 1 · **2: dos consolas contra dos entrenadores** · puesto, 0 o 2 |
| `+0x4C`… · `+0x64` · `+0x70` y `+0x78` | Equipos de los cuatro puestos · ficha del compañero · los dos entrenadores |
| `+0xA8` · `+0xAC` | Marcas (`0x100`: se puede perder) · lo que multiplica el premio |
| `+0x118` · `+0x11C` | Dinero que se gana o se pierde, con signo · resultado (1 ganar, 0 perder, 2 empate) |

- **Convertir**: `0x1CCD7C` la vacía y `0x1CD0B4` la llena para uno contra dos entrenadores; después se crean el equipo del compañero (`0x11294C`), su ficha (`0x436C10`) y la grabación (`0xC00` bytes), se ponen los números de la red y se devuelven el escenario, las marcas y el premio.
- **Un entrenador solo**: el equipo del puesto 3 se vacía y se cambian, al cargarse `DllBattle`, `0x15080` (los dos) y `0x1849C`, `0x184A0`, `0x18518` y `0x18584` (quien decide).

## El final

- El resultado solo lo escribe quien decide. Al compañero le queda el 1 con el que nace: **antes del paso 5** hay que copiarle `+0x11C` y, si se ha perdido, `+0x118`; sin eso cobra el premio.
- Al compañero no le espera ningún guion, y perdiendo así el juego se reinicia. Con un 1 en `+0x29` del evento, el paso 5 abre el evento del propio juego que lleva a curarse.
- Con el rival declarado como entrenador, la experiencia y el premio los da el juego a los dos y se quedan en la partida. **Cada juego calcula la de los suyos con su propio ajuste** del reparto (ADR 0044): con el reparto encendido solo en uno, solo suben los que no combaten de ese. No hace falta mandarla ni repartirla aparte, como en la 5.ª generación.
