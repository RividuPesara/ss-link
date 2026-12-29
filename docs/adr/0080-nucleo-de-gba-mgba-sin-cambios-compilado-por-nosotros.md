# 0080. Núcleo de GBA: mGBA sin cambios, compilado por nosotros

- Fecha: 2026-12-29

## Contexto

La Game Boy Advance (#481) necesita su emulador: una DLL de libretro que cargue `LibretroCore`, que deje leer y escribir la memoria del juego y que se pueda distribuir con ss-link.

mGBA cumple las tres cosas sin tocarlo. Con Pokémon Esmeralda, la RAM y la ROM llegan por `SET_MEMORY_MAPS`, y va a unas 20 veces la velocidad normal. Pero su DLL oficial para libretro se vuelve a compilar cada noche y se publica siempre en la misma dirección: no se puede fijar por su huella, que es como todos usan el mismo núcleo (ADR 0016).

## Decisión

- **Usamos mGBA, sin parches**, del repositorio de libretro (`libretro/mgba`), de donde salen sus DLL oficiales. Fijado a un commit, el mismo que se probó con Esmeralda.
- **Lo compilamos y lo publicamos nosotros**, como los de DS y 3DS (ADR 0032 y 0073): `tools/core/mgba` dice de qué código sale, y `core-mgba.yml` lo compila, lo prueba y publica su release. Es un workflow aparte, para que tocar un núcleo no compile ni publique otro.
- **Su versión acaba en `-sslink.N`** aunque no lleve cambios: dice quién lo compiló. mGBA la saca de una etiqueta de git, así que no hace falta un parche.
- **Se compila con MINGW64**, como el oficial. mGBA le pregunta la hora a `msvcrt.dll`, la biblioteca de C cuya zona horaria cambia la hora fija (ADR 0026). `build.sh` no empaqueta uno que use otra.

## Alternativas consideradas

- **Guardar en nuestras releases una DLL oficial**: menos trabajo, pero no sabríamos volver a hacerla, y el día que haga falta un parche habría que montar la compilación igualmente.
- **Bajar la oficial de cada noche**: cada uno tendría un núcleo distinto, y la descarga fallaría en cuanto cambiara.
- **El código de `mgba-emu/mgba`, el original**: es el mismo emulador, pero no es el que se ha probado ni de donde compila libretro.
- **VBA-M o gpSP**: no se han probado. mGBA ya daba todo lo que hacía falta.

## Consecuencias

- mGBA es MPL-2.0, no GPL-3.0 como los otros dos: el aviso del instalador tiene que decir la licencia de cada núcleo, y dónde está su código.
- La integración continua no puede tener juegos: `mgba.test.ts` prueba que el núcleo carga, que es el nuestro y que ejecuta un programa hecho allí mismo. Un juego de verdad se prueba a mano al cambiar de versión.
- Si algún día hace falta un parche, va en `tools/core/mgba/patches`, como en los otros, y sube `SSLINK_BUILD`.
