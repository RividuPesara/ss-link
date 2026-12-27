# Combate en Pokémon X e Y europeos 1.0 (#447)

Investigación en copias con Azahar y volcados de headless. Todos los desplazamientos son hexadecimales. Los punteros son de 32 bits, en orden de menor a mayor peso.

## Llegar a los equipos vivos

Seguir la lista de módulos como para DllField. En el segmento de datos de DllBattle, el puntero de +472C lleva a C. En +70 de C hay un puntero a C−18. El puntero de C−8 lleva a la configuración. Su primer byte vale 0 para salvajes y 1 para entrenador. El siguiente vale 0 en individuales, 1 en dobles, 2 en triples, 3 en rotatorios y 4 en hordas.

Desde C+74 hay cuatro grupos de 1C bytes, cada uno con seis punteros de combatiente y la cantidad en +18. Primero el jugador y después el rival. En C+F4 está el índice por hueco original, con doce punteros para cada lado. Otra copia desde C+410 toma decisiones por adelantado. No usar la partida guardada ni buscar PK6 sueltos.

El grupo se reordena al cambiar de Pokémon. Comparar sus primeros punteros con el índice original. En Y, tras tumbar al Caterpie del entrenador 55, el primero pasó a señalar a Azurill y el segundo al Caterpie con 0 PS. El índice original no cambió. El bit alto de +1B sigue marcado en el derrotado. No basta para reconocer al activo.

El nombre del entrenador sale del puntero de la configuración +70. Seguir +28 y luego +4 para el texto UTF-16 terminado en cero. En español se leyó Marc. La clase está aparte, en +2C.

## Cada combatiente

La primera palabra apunta al objeto Pokémon habitual con los dos bloques de PK6. Sirve para identidad, mote, naturaleza, IV y EV. Su copia puede dar los PS anteriores aun con el Pokémon debilitado. Leer estos campos del combatiente:

- +0C especie, +0E PS máximos, +10 PS, +12 objeto, todos de dos bytes. +18 nivel y +19 identificador (0 para el primero propio, 12 decimal para el primero rival).
- Desde +F6, cinco enteros de dos bytes con Ataque, Defensa, Ataque Especial, Defensa Especial y Velocidad. En +100 y +101 están los tipos.
- Desde +116 hay cuatro movimientos separados por E bytes, con número de dos bytes y PP en el tercero.
- +14E habilidad actual y +153 forma. En Y el Lucario del entrenador 188 pasó de forma 0 a 1 y de habilidad 80 a 91. El Ataque pasó de 81 a 103. La habilidad de +16 no cambió.

## Contrastes

En X e Y se observó un Bunnelby en la Ruta 2. Para provocar otros combates se editaron solo copias temporales y se jugaron con pulsaciones. En la Ruta 2, delante del personaje de (459,443), cambiar su guion por 3000 más el número de entrenador. En X se contrastaron el doble 35, el triple 280 y el rotatorio 289. El rotatorio empieza con Chatot al frente. En Y se usó Miel en las flores de la Ruta 5, en (700,475), y aparecieron cinco Gulpin en el mismo grupo, con cinco identificadores distintos. No se comprobó la disposición con dos entrenadores aliados.
