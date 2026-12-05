<p align="center">
  <img src="assets/logo/rebranding-invertido.jpg" alt="Digivice.io" width="480">
</p>

# Digivice.io

**Universidad de Costa Rica**  
CI-0137 - Desarrollo de Web  
Profesora: Mariana Núñez Arguedas

**Sitio publicado:** [https://juanselospi.github.io/Digivice.io_B74200_C24549_C35000_C4K199/](https://juanselospi.github.io/Digivice.io_B74200_C24549_C35000_C4K199/)  
**Validación W3C:** [docs/validacion](docs/validacion/README.md)  
**Cómo correrlo y jugar:** [9. Servidor y cómo jugar](#9-servidor-y-cómo-jugar)  
**Demo del Arcade Day:** [10. Guion de la demo](#10-guion-de-la-demo)

**Estudiantes:**
- Jeferson Marín C24549
- Agustín Soto C4K199
- Albin Monge C35000
- Juan Loaiza B74200

---

Digivice.io es un juego multijugador en tiempo real inspirado en la mecánica principal de Agar.io, pero con un sistema propio de evolución y combate, cada jugador controla un Digimon que se desplaza libremente por un mapa, recolecta distintos tipos de data y compite contra otros jugadores para sobrevivir. Durante la partida, los jugadores deberán decidir cómo utilizar los recursos que encuentren, ya sea para aumentar su tamaño, avanzar en la evolución de su Digimon o enfrentarse a otros jugadores, estas decisiones, junto con el movimiento y el uso estratégico de los ataques, determinarán el progreso de cada jugador.

El objetivo de la partida es sobrevivir y eliminar a los demás jugadores hasta ser el último jugador activo.

## 1\. Reglas del juego

**1\. Recolección de data**

Los jugadores pueden desplazarse libremente por el mapa y recolectar data de tipo Data, Vaccine y Virus, cada data aumenta el puntaje total del jugador y, conforme este puntaje aumenta, también crece el tamaño de su Digimon. Todos los data aumentan el puntaje, sin importar su tipo.

**2\. Sistema de evolución**

Cada Digimon tiene asignado un tipo de data necesario para evolucionar, por lo que únicamente los data correspondientes aumentan su barra de evolución, mientras que los demás solo aumentan su puntaje, al completar la barra, el Digimon avanza a la siguiente etapa, hasta alcanzar un máximo de tres evoluciones. La evolución no determina el tamaño del Digimon, por lo que un jugador puede llegar a ser muy grande incluso estando en su primera evolución, siempre que haya recolectado suficientes data.

**3\. Puntaje y puntos de vida**

El puntaje acumulado por el jugador también representa sus puntos de vida, entre más data recolecta, mayor será su tamaño y poder de ataque, recibir daño reduce estos puntos y, como consecuencia, también disminuye el tamaño del Digimon y su poder de ataque.

**4\. Combate por contacto**

Cuando dos Digimon colisionan, ambos se hacen daño continuamente mientras permanezcan en contacto, el daño causado no depende del tamaño del jugador, sino de su etapa de evolución, entonces un Digimon en evolución 1 tendrá un ataque normal de 8 %, en evolución 2 de 12 % y en evolución 3 de 16 %. De esta forma, un Digimon puede tener muchos puntos de vida y ser muy grande sin haber evolucionado, pero tendrá menor capacidad de ataque que un Digimon en una evolución superior.

**5\. Ataque especial**

El jugador puede utilizar un ataque especial a distancia presionando la barra espaciadora, este ataque permite causar daño sin necesidad de entrar en contacto directo con otro jugador, pero utilizarlo consume parte de sus propios puntos de vida, el costo del ataque especial aumenta según la evolución del Digimon, siendo de 4 % en evolución 1, 8 % en evolución 2 y 12 % en evolución 3\. El ataque sale hacia donde apunta el mouse o, si el Digimon se está moviendo con las flechas o el joystick, hacia donde se mueve, sin apuntado automático. Esta mecánica busca generar una decisión de riesgo y recompensa, ya que permite atacar desde una posición más segura, pero a cambio el jugador sacrifica parte de su propia vida y tamaño.

**6\. Eliminación**

Los puntos acumulados por el jugador también representan sus puntos de vida, por lo que, si estos llegan a 0, el Digimon queda eliminado de la partida y ya no puede continuar jugando.

**7\. Condición de victoria**

La partida se desarrollará durante un tiempo limitado y, conforme avance, el área jugable del mapa se irá reduciendo progresivamente, obligando a los jugadores a acercarse y enfrentarse entre sí, los jugadores que permanezcan fuera de la zona segura recibirán daño de forma continua hasta regresar al área permitida o ser eliminados. Durante toda la partida se mantendrá un scoreboard con el puntaje de los jugadores, al finalizar el tiempo, o cuando solo quede un jugador activo, el jugador con mayor puntaje será declarado ganador.

## 2\. Identidad propia del juego

Aunque Digivice.io toma como referencia la mecánica de movimiento, crecimiento y competencia de Agar.io, incorpora varias mecánicas propias que modifican de forma importante la manera de jugar, el crecimiento del Digimon depende del puntaje acumulado, mientras que su evolución se desarrolla de forma independiente mediante la recolección de un tipo específico de data, esto permite que un jugador pueda alcanzar un gran tamaño sin necesariamente haber evolucionado.

También el combate no consiste en absorber inmediatamente a otros jugadores, sino en causar daño de forma continua mediante contacto directo, cuyo poder depende de la etapa evolutiva del Digimon y se incorpora un ataque especial a distancia que consume parte de los propios puntos de vida del jugador, creando una mecánica de riesgo y recompensa.

Finalmente, la partida incorpora una zona segura que se reduce progresivamente, obligando a los jugadores a acercarse y enfrentarse conforme avanza el juego, mientras un scoreboard mantiene la clasificación según el puntaje obtenido.

Estas mecánicas permiten que Digivice.io conserve una base reconocible inspirada en Agar.io, pero con un sistema propio de evolución, combate, administración de recursos y cierre de partida.

## 3\. Justificación de complejidad

Digivice.io presenta una complejidad adecuada para un juego multijugador en tiempo real, ya que varios jugadores interactúan simultáneamente dentro de un mismo mapa y sus acciones modifican constantemente el estado de la partida, esto requiere mantener una sincronización continua entre los participantes para que todos reciban información consistente sobre lo que ocurre en el juego. Además, el resultado depende principalmente de la habilidad y las decisiones del jugador, como administrar sus recursos, elegir cuándo combatir y cuándo asumir riesgos, por lo que la victoria no está determinada únicamente por el azar.

## 4\. Estado que debe sincronizarse

Jugadores:

* Posición
* Puntos de vida/puntaje
* Tamaño
* Evolución actual
* Progreso de la barra de evolución
* Ataques especiales

Global:

* Jugadores vivos/eliminados
* Data del mapa
* Tiempo de la partida
* Dimensiones de la zona
* Ganador de la partida

## 5\. Cantidad de jugadores

Cada partida de Digivice.io tendrá un mínimo de 2 jugadores y estará diseñada inicialmente para soportar hasta 6 jugadores simultáneos, una cantidad adecuada para mantener partidas competitivas y facilitar la sincronización durante el desarrollo inicial. A futuro, se plantea ampliar esta capacidad hasta 32 jugadores por partida, conforme se optimice la arquitectura y el manejo del estado multijugador.

## 6\. Integrantes y roles

| Rol | Nombre | Carné |
| :---- | :---- | :---- |
| Frontend / maquetado | Jeferson Marín | C24549 |
| Cliente / lógica de juego (JavaScript) | Agustín Soto | C4K199 |
| Servidor / comunicación | Albin Monge Arias | C35000 |
| Diseño / QA / coordinación | Juan Loaiza | B74200 |

---

## 7\. Estructura del sitio y cómo agregar páginas

Todas las páginas van en la raíz del repo para que GitHub Pages las sirva directo:

| Archivo | Página |
| :---- | :---- |
| `index.html` | Inicio |
| `lobby.html` | Lobby |
| `juego.html` | Juego |
| `reglas.html` | Reglas |
| `acerca.html` | Acerca de nosotros |
| `creditos.html` | Créditos |

Carpetas de apoyo:

- `assets/logo/` el logo del juego.
- `assets/icon/` el ícono del Digivice y los favicons que salen de él.
- `assets/digishell/` los sprites de los Digimon (ver el README que hay adentro).
- `design/` todo lo de diseño: mapa del sitio, wireflow, crazy 8's.

### Para hacer una página nueva

1. Copiar `plantilla.html` con el nombre que toca (por ejemplo `reglas.html`).
2. Cambiar lo que dice `CAMBIAR` en los comentarios: el `title`, la `description`
   y mover el `aria-current="page"` al enlace de esa página en el menú.
3. Escribir el contenido dentro de `main`, con un solo `h1`.
4. No usar `div` ni `span`, solo etiquetas semánticas (`section`, `article`, `nav`, etc.).
5. Pasar la página por el [validador de la W3C](https://validator.w3.org/) antes de hacer merge a `main` (o correr `bash docs/validacion/validar.sh`).

Esta entrega es solo HTML. El CSS y el JS vienen en las siguientes.

## 8\. JavaScript del juego

Todo el JS está en `js/` y se carga como módulo, así que la página no abre con doble clic (`file://`); hay que servirla con `npm start` (ver la [sección 9](#9-servidor-y-cómo-jugar)).

La partida corre **en el servidor**. El navegador solo manda lo que quiere hacer el jugador (hacia dónde se mueve y el especial) y dibuja el estado que le llega. Los archivos de lógica no tocan el DOM, por eso el servidor (`servidor/partida.js`) los importa tal cual.

### Lógica (la corre el servidor)

| Archivo | Qué hace |
| :---- | :---- |
| `js/config.js` | Constantes de las reglas (etapas 8/12/16 % y 4/8/12 %, duración, mapa, zona, envíos por segundo). |
| `js/estado.js` | `crearEstadoInicial(humanos)`, los `@typedef` de todos los tipos y ayudas (`registrarEvento`, `jugadorLocal`, `nuevoId`). |
| `js/logica.js` | `PASOS_LOGICA`: la lista de pasos que corre el servidor en cada tick, en orden. |
| `js/partida.js` | Reloj, fin de partida (tiempo agotado o un solo vivo), ganador y `clasificacion()` para las tablas. |
| `js/geometria.js` | Distancias, direcciones y puntos al azar dentro de un círculo. |
| `js/progreso.js` | `radioJugador()` (tamaño según el hp), puntaje y barra de evolución. |
| `js/orbes.js` | Orbes que salen dentro de la zona segura y se recogen al tocarlos. |
| `js/movimiento.js` | Mueve a cada jugador según su `intencion` sin salirse del mapa. |
| `js/zona.js` | La zona segura se cierra por escalones y hace daño a quien quede afuera. |
| `js/combate.js` | Daño por contacto entre dos Digimon, según la etapa del que pega. |
| `js/especial.js` | Ataque especial: cobra el HP, crea el proyectil, lo mueve y aplica el impacto. |
| `js/eliminacion.js` | Todo el daño pasa por `aplicarDano`: eliminaciones, contador del atacante y eventos. |
| `js/paquete.js` | Lo que viaja por el socket: el servidor empaqueta el estado (redondeado y con solo los orbes que cambiaron) y el cliente lo vuelve a armar. |

### Cliente (corre en el navegador)

| Archivo | Qué hace |
| :---- | :---- |
| `js/inicio.js` | `index.html`: crear sala o unirse con código, con los errores del servidor. |
| `js/conexion.js` | Abre el socket, manda mensajes esperando la respuesta y reconecta después de cada corte. |
| `js/sesion.js` | La sesión de la sala en `sessionStorage` (una por pestaña) y el nombre y los mejores marcadores en `localStorage`. |
| `js/lobby/main.js` | `lobby.html`: redibuja la sala con cada mensaje `sala`, iniciar (anfitrión) y salir. |
| `js/lobby/dibujar.js` | Dibuja la sala de espera: jugadores, cupo y configuración. |
| `js/lobby/marcadores.js` | Resultados de la última partida y mejores marcadores. |
| `js/main.js` | `juego.html`: vuelve a la sala con la sesión, recibe cada estado y lo dibuja con `requestAnimationFrame`. |
| `js/entrada.js` | Flechas/WASD, espacio, mouse para apuntar, tap en el mapa y el botón del especial. Los manda al servidor con `intencion` y `especial` (con hacia dónde apunta). |
| `js/interpolacion.js` | El servidor manda 15 estados por segundo; entre uno y otro dibuja a los Digimon a medio camino para que no se vean a saltos. |
| `js/vista/mapa.js` | Canvas: zona, cuadrícula, orbes, proyectiles y Digimon según su etapa, con la cámara siguiendo al jugador. |
| `js/vista/hud.js` | Tu Digimon (puntaje, etapa, aro de evolución, ataque y especial), reloj, cierre de la zona y leaderboard (una fila por jugador). |
| `js/vista/fin.js` | Modal de derrota (apenas te eliminan) o de victoria (al terminar). "Continuar" vuelve a la sala de espera. |
| `js/vista/feedback.js` | Convierte `estado.eventos` en sonidos, flash de daño, brillo al evolucionar, aro del especial y avisos cortos. |

### Reglas para sumar un módulo

- Hay **un solo objeto `estado`** (ver `EstadoJuego` en `estado.js`). Nada de variables globales sueltas con datos de la partida.
- Los módulos de **lógica** exportan una función `(estado, dt) => void` que solo cambia el estado y nunca toca el DOM. Se agregan en su lugar de `PASOS_LOGICA` en `logica.js`.
- Los módulos de **vista** exportan una función `crearVista...(elementos)` que recibe los elementos de la página y devuelve el paso `(estado) => void`, que solo lee el estado y dibuja. Se agregan en `crearPasosVista()` de `main.js`.
- Cada jugador tiene su `intencion` (`dx`, `dy` y `especial`, que es hacia dónde lo lanza o `null`): llega por el socket y la guarda `servidor/partida.js`. El movimiento y el especial leen solo `jugador.intencion`.
- Para la realimentación se usa `registrarEvento(estado, 'golpe', jugadorId, otroId)`. El servidor junta los eventos de los ticks que no mandó y el cliente se los pasa una sola vez a las vistas, así `feedback.js` ve cada uno una vez.
- Los ids nuevos de orbes y proyectiles salen de `nuevoId(estado)`.
- Cuando alguien queda eliminado: `vivo = false`, `hp = 0` y `eliminadoEn = tiempoTranscurrido(estado)`, para que la clasificación salga bien.
- Las constantes nuevas van en `config.js`, en la sección que corresponde.
- Antes de cada PR: `npm install` (una vez) y `npm run lint:js`, que tiene que pasar sin errores.

## 9\. Servidor y cómo jugar

El multijugador corre en un servidor de Node: Express sirve las páginas y Socket.IO lleva los mensajes de las salas en tiempo real. El servidor es el que manda: corre la partida y les envía el estado a todos los jugadores de la sala. GitHub Pages solo puede mostrar las páginas, no correr el servidor.

### Instalar (una vez)

1. Tener Node 22 o más nuevo (`node -v`; se probó con Node 24). Si el de la distribución es más viejo, se puede instalar con [nvm](https://github.com/nvm-sh/nvm): `nvm install 24`.
2. En la carpeta del repo:

   ```bash
   npm install
   ```

### Correr el servidor

```bash
npm start
```

Al arrancar imprime a dónde entrar, por ejemplo:

```text
Digivice.io en http://localhost:3000
En la red local: http://192.168.1.20:3000
```

- Se detiene con `Ctrl+C`.
- `npm run dev` hace lo mismo, pero se reinicia solo cada vez que se guarda un archivo del servidor.
- Para usar otro puerto (Linux o macOS): `PORT=4000 npm start`. Si el 3000 está ocupado, el servidor lo dice.

### Jugar

1. Abrir la dirección que imprimió el servidor.
2. Un jugador crea la sala y les pasa el código de 4 letras a los demás. Queda como anfitrión.
3. Los demás entran con ese código. Caben 6 por sala.
4. El anfitrión inicia la partida. Hacen falta al menos 2 jugadores conectados.
5. Si alguien se desconecta, conserva su lugar y puede volver a entrar (también si recarga la página). Si el que se fue era el anfitrión y no vuelve en 5 segundos, el cargo pasa a otro jugador conectado. Si no vuelve en 30 segundos sale de la sala y deja libre su lugar; a media partida se le guarda hasta que termine.
6. Al terminar, cada uno ve su modal de fin y con "Continuar" vuelve a la sala de espera, donde salen los resultados.

### En la red local

- Todas las compus tienen que estar en la misma red. Los demás entran con la dirección **"En la red local"**, no con `localhost` (que en cada compu es ella misma).
- Si desde otra compu no carga:
  - El firewall de la compu que corre el servidor tiene que dejar entrar al puerto 3000. En Linux con ufw: `sudo ufw allow 3000/tcp`. En Windows, la primera vez que se corre Node pregunta: hay que permitirlo en redes privadas.
  - Muchas redes wifi (como las de la universidad) no dejan que las compus se conecten entre sí. Plan B: un hotspot desde un celular, o varias ventanas en la misma compu.
- Para probar varios jugadores en una sola compu: dos navegadores distintos, o uno normal y otro en incógnito.

### Archivos del servidor

| Archivo | Qué hace |
| :---- | :---- |
| `servidor.js` | Arranca Express y Socket.IO e imprime las direcciones. Solo sirve las páginas, `css/`, `js/` y `assets/`: lo demás (`servidor/`, `package.json`, `node_modules/`) da 404. |
| `servidor/salas.js` | Crear sala, unirse, iniciar, salir y desconexiones. Es el único que escucha los mensajes de Socket.IO. Los errores vuelven en la respuesta del mensaje (`sala-inexistente`, `sala-llena`, `partida-en-curso`, `no-autorizado`, `jugada-invalida`) y nunca tumban el servidor. |
| `servidor/partida.js` | El loop de la partida: corre la lógica de `js/` y les manda el estado a todos los de la sala. |
| `servidor/reconexion.js` | Le devuelve su lugar a quien se reconecta con su token, y saca de la sala a quien no vuelve en 30 segundos (así no quedan jugadores fantasma ni salas vacías). |

`npm run lint:js` revisa `js/` y también el servidor (`servidor.js` y `servidor/`), con las mismas reglas.

## 10\. Guion de la demo

Para el Arcade Day. Dura unos 5 minutos y hacen falta dos jugadores: dos compus, o en una sola compu un navegador normal y otro en incógnito.

### Antes de empezar

1. En la compu del servidor: `npm install` (si no se ha hecho) y `npm start`. Anotar la dirección **"En la red local"**.
2. Abrir esa dirección en las dos compus. Si desde la otra compu no carga, usar el plan B de la [sección 9](#en-la-red-local): un hotspot desde un celular o dos ventanas en la misma compu.

### Pasos

| # | Quién | Qué hace | Qué se muestra |
| :---- | :---- | :---- | :---- |
| 1 | Jugador A | Escribe su nickname y le da al botón de jugar (crear sala). | La sala de espera con el código de 4 letras. A es el anfitrión. |
| 2 | Jugador B | Escribe su nickname y el código, y le da a "Unirse". | B aparece en la sala de A al instante, sin recargar. |
| 3 | Jugador A | Le da a "Iniciar partida". | Solo el anfitrión puede iniciar. Los dos pasan al juego al mismo tiempo. |
| 4 | Los dos | Se mueven (flechas, WASD o tap), recogen orbes y lanzan el especial (espacio). | Los dos ven la misma partida: es el servidor el que la corre. Leaderboard, reloj y zona cambian en vivo. |
| 5 | Jugador B | Recarga la página (o apaga el wifi unos segundos). | Mientras no está, su Digimon se queda quieto. Al volver sigue en la misma partida, con su puntaje. |
| 6 | Los dos | Juegan hasta el final. La partida dura 5 minutos, o termina antes si queda uno solo. | Modal de victoria o de derrota con la tabla de la partida. |
| 7 | Los dos | Le dan a "Continuar". | Vuelven a la sala de espera, con los resultados de la partida y los mejores marcadores. A sigue siendo el anfitrión. |

Al final se deja la sala abierta y se pasa el código para que la clase juegue (caben 6 por sala).
