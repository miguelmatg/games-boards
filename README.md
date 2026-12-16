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
2. La pantalla de inicio muestra un QR nuevo (solo en pantalla, no va impreso). Cada móvil lo
   escanea, pone su nombre y elige rol: **protagonista** (solo una) o **ayudante**.
3. La protagonista pulsa «Empezar el cómic»: la tele pone la animación de inicio y pasa a
   «Abrid el cómic y empezad a leer».
4. Al llegar a un QR, la protagonista lo escanea con el botón 📷 de la web (o con la cámara del
   móvil). La tele pone la presentación de esa batalla, empieza el juego y, al terminarlo, la
   animación de fin y «Seguid leyendo en la página N». Así con cada batalla. Si otro escanea el
   QR, la tele no se mueve.

Las presentaciones de batalla son las cinemáticas de `src/sesion/cine.js`, con sus viñetas y
canciones en `public/assets/cine/` (publicadas con permiso del autor). Las animaciones de inicio y
fin son provisionales; todas se cambian en `src/sesion/batallas.ts`.

Los QR impresos y las direcciones `/1/`–`/4/` no cambian. En un móvil, esas direcciones unen a
la sesión de la tele; en un ordenador preguntan si esa pantalla es la tele. `?tele` y `?jugar`
fuerzan una u otra. El código está en `src/sesion/` (sesión común) y `src/escape/` (batalla 1).

## Batalla 1 · Escape room

Las salas y los personajes son datos en `src/escape/salas.ts` y `src/escape/personajes.ts`; cómo
poner fondos y sprites está en [`public/assets/escape/LEEME.md`](public/assets/escape/LEEME.md).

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
