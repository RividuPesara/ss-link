# @ss-link/system-3ds

Sistema Nintendo 3DS (capa `system`, solo depende de `@ss-link/core`).

- `n3dsSystem`: extensiones `.3ds` y `.cci`, la región `main` y sus dos pantallas dentro de la imagen de 400×480. La táctil mide 320×240 y va centrada. Tiene joystick (`stick`, ADR 0076).
- **La memoria son zonas sueltas** (ADR 0074): `main` va de `0x00100000` a `0x40000000` y tiene huecos. Pide siempre un trozo: la región entera es null, y un trozo que toque un hueco, también.
- `readHeader`: el código es el de 4 letras del cartucho (`EK2A` de `CTR-P-EK2A`) y el título, el nombre en inglés del icono. Con una ROM cifrada **falla con un mensaje**, en el idioma que recibe (`src/texts/`), no da null.
- Los archivos de la ROM (`files.ts`), siempre a trozos, porque mide unos 2 GB: `romFiles` abre uno por su ruta (RomFS), `openGarc` uno de los de un paquete, `lz11` lo descomprime y `paletteBitmap` pinta una imagen con paleta. Lo que no cuadra es null.
- `@ss-link/system-3ds/testing` hace cartuchos de mentira, también cifrados y con archivos dentro. Está escrito a partir de lo mismo que el lector: un error de los dos solo se ve con el juego (`tools/n3ds`).
- No sabe nada de juegos concretos. Nada de `node:*`, Electron ni DOM.
