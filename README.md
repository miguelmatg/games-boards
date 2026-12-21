# games-boards

Mini batallas web que se abren desde los QR de un cómic impreso. Es un sitio estático (Vite +
TypeScript) publicado en GitHub Pages.

## Direcciones definitivas — NO CAMBIAR

Estas direcciones van **impresas en papel** dentro de los QR del cómic. Son definitivas e
inmutables (ADR-0002 del proyecto 2026-Maria):

| Batalla | Dirección | QR en la página |
|---------|-----------|-----------------|
| 1 | https://miguelmatg.github.io/games-boards/1/ | 17 |
| 2 | https://miguelmatg.github.io/games-boards/2/ | 22 |
| 3 | https://miguelmatg.github.io/games-boards/3/ | 27 |
| 4 | https://miguelmatg.github.io/games-boards/4/ | 32 |

Si se rompe cualquiera de estas condiciones, los QR impresos dejan de funcionar:

- No renombrar este repositorio ni cambiar el usuario `miguelmatg`.
- No mover ni borrar las rutas `/1/` a `/4/`. Cada batalla real sustituye a su página
  provisional **en la misma ruta**.
- No despublicar GitHub Pages mientras el cómic esté en uso.

La única fuente de las direcciones es [`src/battles.ts`](src/battles.ts).

## Privacidad

Este repositorio es público. Nunca contiene fotos reales, el guion, las fichas de personaje
ni el arte completo del cómic. Las únicas imágenes permitidas son las estilizadas y
optimizadas de `public/assets/`. El `.gitignore` bloquea el resto.

## Cómo se juega: una sola tele para todo el cómic

1. En la tele (o el portátil que se envía al Chromecast) se abre **una sola vez** la dirección
   principal, https://miguelmatg.github.io/games-boards/. La primera tecla o clic la pone en
   pantalla completa.
   Cualquier aparato puede hacer de tele (PC, tablet o móvil): en un móvil o tablet la principal
   pregunta si esa pantalla es la tele. La tele es la anfitriona: ejecuta el juego y no juega.
2. La pantalla de inicio muestra un QR nuevo (solo en pantalla, no va impreso) y, debajo, el
   **código de la tele** (6 letras y números al azar). Cada móvil escanea ese QR (o escribe el
   código), pone su nombre y elige rol: **protagonista** (solo una), **ayudante** o **máster**.
   El móvil recuerda el código, así que los QR impresos del cómic, que no lo llevan, abren esa
   misma tele.
3. La protagonista pulsa «Empezar el cómic»: la tele pone la animación de inicio y pasa a
   «Abrid el cómic y empezad a leer».
4. Al llegar a un QR, la protagonista lo escanea con el botón 📷 de la web (o con la cámara del
   móvil). La tele pone la presentación de esa batalla y, si ya tiene juego, la **pantalla de
   reglas**: qué hace la protagonista, qué hacen los ayudantes y, abajo, quién es cada uno. El juego
   empieza cuando todos pulsan «Jugar (n/n)» en su móvil (el máster puede empezar sin esperar, y
   en la tele vale Intro). Los textos están en `src/sesion/reglas.ts`. Al terminar el juego, la
   animación de fin y «Seguid leyendo en la página N». Así con cada batalla. Si otro escanea el
   QR, la tele no se mueve.

**Varias partidas y redes distintas.** Cada tele tiene su propio código, así que puede haber
varias partidas a la vez y cada móvil puede estar en su casa, con otra red. El servidor público de
PeerJS solo sirve para que la tele y los móviles se encuentren: después, los datos del juego van
directos entre ellos y cifrados (WebRTC). Si la tele se recarga, conserva su código y los móviles
vuelven a entrar solos.

## Animaciones: vídeo para teles lentas

La tele puede ser un Firestick o una tele antigua, así que **no pinta animaciones en directo: solo
reproduce MP4** (H.264 Main, 1080p30, AAC), que esos aparatos decodifican por hardware. Los vídeos
están en `public/assets/videos/`:

| Vídeo | Qué es |
|-------|--------|
| `inicio.mp4` | Inicio del cómic, tranquilo, para empezar a leer |
| `bN-presentacion.mp4` | Presentación de la batalla N (cinemáticas de `src/animaciones/cine.js`) |
| `bN-fin.mp4` | Batalla N superada, distinta en cada batalla |

Se graban a partir de las animaciones de `src/animaciones/` con:

```sh
npm run videos             # todas (necesita ffmpeg y Playwright con Chromium)
npm run videos -- b1-fin   # solo las nombradas
```

Para usar un vídeo hecho a mano, conviértelo con el mismo nombre y quedará en el formato que la
tele reproduce sin tirones (cualquier tamaño o formato de entrada; necesita ffmpeg):

```bash
npm run video -- mi-video.mov b1-presentacion
```

Las viñetas y
canciones de las cinemáticas están en `public/assets/cine/` (publicadas con permiso del autor).

En la tele, además, el juego se pinta a 1280 × 720 y como mucho a 30 fotogramas por segundo, el
decorado de cada sala y los objetos, emojis y textos se pintan una sola vez, y el lector de QR solo se descarga en el móvil que
lo usa.

Los QR impresos y las direcciones `/1/`–`/4/` no cambian. En un móvil, esas direcciones unen a
la sesión de la tele; en un ordenador preguntan si esa pantalla es la tele. `?tele` y `?jugar`
fuerzan una u otra. El código está en `src/sesion/` (sesión común) y `src/escape/` (batalla 1).

### Banda sonora y ajustes

En el menú (y, si se quiere, mientras se lee el cómic) la tele pone sus 4 canciones enteras
(`public/assets/musica/menu-1…4.mp3`, listadas en `ARCHIVOS` de `src/sesion/sonidos.ts`) en orden al
azar, sin repetir la que acaba de sonar y encadenadas: cada MP3 acaba en un fundido de 4 s y la
siguiente entra a la vez. Están niveladas al mismo volumen. En cada batalla suena su bucle
(`bN-loop.mp3`) sin corte entre vueltas. Al cambiar de pista hay fundido; en las animaciones no
suena, que ya llevan la suya.

⚙️ **Ajustes**: en la tele (abajo a la izquierda; la tecla M silencia) y en el móvil (abajo a la
derecha). Volumen de la música y de las animaciones y efectos, silenciar, música mientras se lee y,
en cada móvil, la vibración y que no se bloquee (activado de serie: la pantalla se queda
encendida mientras la web está abierta; necesita Android con Chrome o iPhone con iOS 16.4 o más).
Si aun así el móvil se bloquea o se cambia de app, al volver (tras más de 4 segundos fuera) se
reconecta solo con la tele y vuelve con el mismo rol; también al recuperar la red. El sonido de la tele lo pueden tocar la protagonista y el máster desde
su móvil; la tele lo recuerda.

Fuera de la pantalla de inicio, los ajustes de la tele y los del móvil de la protagonista y del máster
tienen **🏠 Salir al menú principal**: deja la batalla a medias y la tele vuelve al inicio, desde donde
se puede elegir otra batalla sin terminar la anterior (al volver a una batalla, sigue donde se dejó).

## Batalla 1 · Escape room

Las salas y los personajes son datos en `src/escape/salas.ts` y `src/escape/personajes.ts`; cómo
poner fondos y sprites está en [`public/assets/escape/LEEME.md`](public/assets/escape/LEEME.md).

Los acertijos están en `src/escape/acertijos.ts`: la protagonista los juega en su móvil (la tele
los enseña a todos) o, el camino verde, andando por el suelo. Debajo de la alfombra roja hay un
parchís con tres casillas: hay que poner en ellas las fichas en el orden de los cuadros (el reloj
dice hacia dónde se leen y el cojín, qué ficha sobra). Se ven sencillos, pero cada sala
tiene **objetos ocultos** que parecen decorado (reloj, cojín, papelera, espejo, maceta, regadera,
barro, bote de pintura, escalera). Al tocarlos, suena y a un ayudante le llega una imagen animada
que le da la vuelta al acertijo: el sentido del reloj, qué cuadro no cuenta, usar la cara de abajo
del dado, el camino invisible del agua… Se reparten por turnos entre los ayudantes; sin ayudantes,
le llegan a la protagonista. Todo cambia en cada partida nueva.

En la habitación verde, el puzle de la pared da la ficha y el **agua** (más de media habitación,
7×4 casillas) corta el paso a la puerta. Al meterse, el móvil de la protagonista cambia el joystick
por una **cruceta**: un toque, una casilla, sin diagonales. El camino es invisible, nuevo en cada
partida y nunca se toca a sí mismo (cada piedra solo tiene al lado la anterior y la siguiente);
pisar fuera es volver a la orilla. Quien encuentra el barro ve el mapa de huellas y la guía hablando.

El móvil de la protagonista va en vertical: arrastrando el dedo sale un joystick que mueve a María,
y un toque en cualquier parte usa lo que tenga delante. Al acercarse, nada brilla ni dice su
nombre: hay que ir tocando las cosas para descubrir qué son. Los personajes tampoco llevan nombre.

**Máster.** Es un rol más al unirse («🎩 Máster»), y solo puede haber uno. El máster ve
cada acertijo con su solución y sus pistas (de suave a clara) y decide cuándo darlas: en la tele,
en el móvil de un jugador o en el de todos los ayudantes. También puede escribir mensajes, dar un
acertijo por resuelto, cambiar de habitación, reiniciar la partida y terminar la batalla.
Si no hay máster, la tele da una pista suave a los 3 minutos sin avanzar y otra a los 6.

El botón «Resolver (prueba)» solo sale con `?prueba` en la dirección del móvil. Con `?prueba` en la
dirección de la tele, la consola puede tocar el motor con `motorEscape()`.

## Batalla 2 · Lluvia de recursos

Caen cartas de madera, piedra, ovejas y trigo. La protagonista mantiene pulsada la mitad
izquierda o derecha del móvil para mover el carro hacia ese lado (al soltar, se para) y completar
pedidos (camino 1 punto, poblado 2, ciudad 3). Caben 6 cartas. Meta: 12 puntos en 2 minutos; si
se acaba el tiempo se vuelve a intentar con 15 segundos más.

- **Ladrones que caen:** la protagonista los esquiva. Caen pocos y tienen que caer bien dentro
  del carro para colarse, pero si uno entra, se levanta y se lleva **todas** las cartas en su bolsa.
- **Ayudantes:** cada uno tiene un color (rojo, azul, verde o amarillo) y en su móvil ve lo que
  cae. Con ayudantes caen más ladrones (`reglas.ladronConAyudantes`) y cada uno lleva el color de
  un ayudante, resaltado en su móvil. Tiene que tocarlo para destruirlo: si entra en el carro, se
  lo lleva todo, y si llega al suelo, corre al carro y también. En la tele sale qué color es cada ayudante.
- **Sin ayudantes** los ladrones no tienen color: solo hay que esquivarlos, y además no
  caen cerca de los bordes (`reglas.bordeSinLadron`): pegada a un borde, María está a salvo.
- El carro llega hasta el borde de la pantalla; si María no cabe detrás, tira de él desde delante.

En la tele, las flechas mueven el carro y 1–4 destruyen el ladrón de ese color más bajo, para
probar sin móviles.

- Las reglas (tiempos, velocidades, recargas) están en `src/lluvia/reglas.ts`.
- **Arte:** basta con sustituir las imágenes de `public/assets/lluvia/` por otras con el mismo
  nombre. Tamaños y proporciones en `public/assets/lluvia/LEEME.md`.

## Batalla 3 · Juntos hasta la puerta

Plataformas cooperativo en cinco niveles: el tablero del Parchís, la Isla de las Ovejas, el puente
de la Oca, el río de los Colonos y la torre del Máster. Cada jugador mueve su muñeco, todos en 2D de perfil y de la misma altura: la
protagonista a María, el primer ayudante a Lucas y los demás uno propio (rojo con gorra, verde con
gafas, morado con lazo y naranja con gorro). Como mucho 6 muñecos. En el móvil hay dos botones ◀ ▶ abajo
a la izquierda (se anda mientras se mantienen, y se puede deslizar el pulgar de uno a otro) y un
botón de saltar abajo a la derecha: con un pulgar en cada lado se salta en diagonal y se mueve en
el aire. El botón para cambiar entre María y Lucas va debajo. Arriba a la derecha del móvil se ve el
retraso de ida y vuelta con la tele (verde: bien; amarillo: regular; rojo: mal, y «por internet» si
la conexión no va directa por la wifi). El móvil manda un eco cada 250 ms, que además evita que su
wifi se duerma. Si algún móvil va mal, la tele lo avisa arriba a la izquierda con su ping.

**Los niveles se hacen para los que sois (de 2 a 6)**, de modo que sin todos no se pasan:

- Nivel 1: la llave está tan alta que hace falta una **escalera de personas** con todos: cada uno
  se sube encima del anterior medio cuerpo más a la derecha y María sube de escalón en escalón.
  Luego, una báscula que abre la reja solo con todos encima (vale subirse unos en otros).
- Nivel 2: un fardo de lana que solo se mueve si empujan todos, y un botón por muñeco que hay que
  pisar a la vez.
- Nivel 3: un puente que solo está mientras alguien pisa un botón azul. Hay uno a cada lado, para
  que pase también el último. Luego, la báscula de todos.
- Nivel 4: una balsa que solo cruza el río con todos encima y, al otro lado, otra escalera de todos
  para la llave.
- Nivel 5: **todos atados con una cuerda**, cada uno al de al lado. Al otro lado de un hueco hay una
  pared tan alta que solo se llega con una escalera de todos al borde (con dos, uno encima del otro)
  y saltando desde arriba. Los demás saltan al hueco y el que ha pasado los sube tirando de la
  cuerda (el de más arriba sujeta; el de abajo sube por la pared). Cuantos más sois, más ancho el
  hueco y más alta la pared. El Máster mira desde arriba, sin tirar nada.
- En los niveles 2, 3 y 5, la llave está a la altura de dos: María tiene que subirse encima de alguien. **Solo
  María coge la llave** y el nivel se acaba cuando han entrado todos por la puerta.
- Si entra o se va alguien a media partida, el nivel empieza otra vez hecho para los nuevos.
- **Sin ayudantes** juegan María y Lucas: la protagonista pasa de uno a otro con un botón del móvil.
  Desde su móvil también puede empezar el nivel otra vez si se quedan atascados.

En la tele, para probar sin móviles: flechas y ↑ o espacio, María; A, D y W, Lucas; C cambia a
quién mueven las flechas cuando no hay ayudantes; R empieza el nivel otra vez.

- Los niveles y la física están en `src/juntos/niveles.ts`; el aspecto de los muñecos, también.
  Abajo a la derecha de la tele va el QR para unirse: ahí no se pone nada importante.

## Batalla 4 · Contra el Máster

Clicker en equipo contra un Máster único, con una sola barra de vida en la tele. Cada golpe tiene recarga y da dinero 💰 con el que cada jugador compra mejoras en su tienda 🛒 (fuerza, rapidez, auto-ataque, más manos, crítico, ganancia). Se abren según avanza la batalla, y de vez en cuando salen cartas de premio que multiplican el daño, la velocidad o el dinero. Dura unos 8-10 minutos con una vida fija del Máster. Reglas, escalado y cartas: [`src/clicker/DISENO.md`](src/clicker/DISENO.md); números en `src/clicker/reglas.ts`.

## Desarrollo

Requiere Node 26 (`.nvmrc`).

```sh
npm ci
npm run dev        # desarrollo
npm run build      # comprueba tipos y genera dist/
npm run preview    # sirve dist/ en http://localhost:4173/games-boards/
```

## QR

```sh
npm run qr         # genera qr/qr-1.svg … qr-4.svg y verifica que cada uno se lee como su dirección
npm run qr:check   # comprueba sin escribir que los SVG versionados son idénticos a los regenerados
```

Los QR son SVG en negro sobre blanco, con corrección de errores H y margen de 4 módulos. Hay
que imprimirlos a **25 mm de lado como mínimo**.

## Publicación

Al hacer push a `main`, la Action [`deploy.yml`](.github/workflows/deploy.yml) comprueba los
QR, construye el sitio y lo publica en Pages. Solo `main` publica; el trabajo se hace en
`develop` y en ramas `NNN-name`.

## Versión

El número que se ve abajo a la izquierda (`v 1.2.0`) es el de `package.json`, y sube solo al
fusionar un PR en `main`. La Action [`deploy.yml`](.github/workflows/deploy.yml) ejecuta
[`scripts/version.ts`](scripts/version.ts), que mira los commits nuevos desde el último tag
([Conventional Commits](https://www.conventionalcommits.org/)): `feat: …` sube la versión menor,
`fix: …` la de parche y `feat!: …` (o `BREAKING CHANGE:` en el cuerpo) la mayor; `chore:`, `docs:`
y demás no la suben. Si sube, hace un commit «chore(release): X.Y.Z» en `main` con el
`CHANGELOG.md`, crea el tag `vX.Y.Z` y una Release de GitHub, y después publica la web con ese
número. Para enterarse de cada versión: *Watch → Custom → Releases* en el repositorio.

`node scripts/version.ts --dry-run` dice qué versión saldría sin cambiar nada.
