# 0079. Estadísticas de uso en PostHog, sin identificar a nadie

- Fecha: 2026-12-28

## Contexto

El proyecto ya lo usa gente que no conocemos. Hace falta saber cuánta gente juega en salas a la vez y si el plan gratuito de Cloudflare se queda corto (al agotarse, las salas dejan de funcionar hasta el día siguiente), cuántas descargas hay al día, cuánta gente inicia un juego y cuáles son los más jugados. También qué falla: casi nadie lo cuenta. No debe costar dinero.

## Decisión

- **PostHog**, en sus servidores de la UE y con el plan gratuito (elección del usuario). Se le habla por HTTP, sin instalar su biblioteca.
- **Tres orígenes, cada uno con su evento:** el servidor de salas (`rooms_status`, cada 5 minutos), una tarea diaria de GitHub Actions (`installer_downloads`) y la app al iniciar un juego (`game_started`: qué juego es, la versión de la app y si es el primero del día en ese equipo). Solo avisa la app que publica GitHub, que es la que lleva la clave.
- **Nadie queda identificado.** Ningún evento crea un perfil de persona ni lleva ubicación, y PostHog descarta la IP. El servidor de salas envía solo números: ni códigos, ni nombres, ni juegos. La app no tiene un identificador fijo: se sabe cuántos juegan cada día, no cuántos vuelven.
- **La app avisa también de lo que falla:** los errores de sus tres procesos (`$exception`, el apartado de errores de PostHog) y lo que va mal sin que haya un error, como una función que no está en un juego (`game_problem`). Todo `console.error` es un aviso: así entran los errores que un paquete atrapa, sin que sepa nada de estadísticas.
- **De un error se quita lo personal antes de enviarlo**: rutas, nombres de archivo, direcciones y el usuario de Windows; ante la duda, de más. Cada error va una vez por cada apertura de la app, y como mucho 20 distintos.
- **La app lleva sus mapas de código** y convierte ella la traza en archivo y línea.
- **El aviso de la app no se puede desactivar** (elección del usuario). Por eso lo que envía se explica en la app y en el README, y ampliarlo es cambiar este ADR.
- **Son las salas las que avisan** a un Durable Object que lleva la cuenta (`CensusObject`), al entrar o salir alguien.
- **Medir nunca estorba a jugar:** sin claves no se envía nada, y si algo falla la sala no se entera.

## Alternativas consideradas

- **Un servicio propio en Cloudflare con su página**: los datos no saldrían de casa, pero hay que hacer y mantener el panel, y gasta del mismo cupo que las salas.
- **Medir solo en el servidor de salas**: no cuenta a quien juega solo.
- **Preguntar a cada sala cada 5 minutos**: despierta a todas, 288 peticiones al día por sala, y con cincuenta abiertas se iría en eso un 14 % del cupo.
- **La biblioteca de PostHog para los errores**: hay que quitarle lo personal igual, y para leer las trazas hay que subir los mapas en cada versión con otra clave secreta.
- **Un botón para contar un fallo con texto libre**: encontraría lo que la app no nota, pero el texto puede traer datos personales. Aplazado.
- **Un identificador fijo por instalación**: permitiría saber cuántos vuelven, a cambio de poder seguir a cada persona.

## Consecuencias

- Hay otro servicio en una cuenta del usuario. Las claves van como secretos de Cloudflare y de GitHub (`docs/estadisticas.md`).
- Los mapas suman unos 2,3 MB sin comprimir a la app, y los nombres de las funciones van sin acortar: si no, el mismo error parecería otro en cada versión.
- De un error se sabe en cuántas aperturas de la app ha salido, no a cuántas personas. Sin internet, el aviso se pierde.
- La cuenta de jugadores es una muestra cada 5 minutos: un pico entre dos no se ve.
- El cupo sale de las métricas de Cloudflare, que cuentan cada mensaje, mientras que el plan cobra uno de cada 20. `stats.ts` los separa por el tipo `hibernation`, que Cloudflare no documenta: si lo cambia, el porcentaje saldrá hasta 20 veces más alto, nunca más bajo.
- GitHub solo da el total de descargas, y nuestras publicaciones suman alguna que no es de nadie.
