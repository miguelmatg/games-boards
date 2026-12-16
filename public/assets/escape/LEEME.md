# Imágenes del escape room

Aquí van los fondos y sprites del escape room (`/1/`). Recuerda que el repositorio es
público: solo imágenes estilizadas y optimizadas (WebP), nunca fotos reales.

## Fondos de habitación

- Una imagen de **1920 × 1080** por sala, por ejemplo `sala-roja.webp`.
- En `src/escape/salas.ts`, pon `fondo: 'assets/escape/sala-roja.webp'` en la sala.
- Marca en `suelo` las cuatro esquinas del suelo pintado, en píxeles de la imagen:
  fondo-izquierda, fondo-derecha, delante-derecha, delante-izquierda. Los personajes y objetos
  se colocan y escalan solos con esa perspectiva.
- Los fondos se hacen en Blender con la misma perspectiva que `SUELO`, así que las esquinas no cambian.
- Lo plano del suelo (la alfombra) es una imagen aparte, ya en perspectiva: `enSuelo`, en `salas.ts`,
  dice dónde va en el lienzo de 1920 × 1080.

## Personajes

- Hoja de sprites con fotogramas del mismo tamaño, una fila por dirección (abajo, arriba,
  derecha; izquierda es opcional y si falta se usa derecha en espejo).
- Los pies del personaje tocan el borde inferior del fotograma.
- En `src/escape/personajes.ts`, ajusta `sprite`. `quieto` es la columna del personaje parado.

## Objetos

- Imagen con fondo transparente, apoyada en el suelo y centrada.
- El archivo se llama como el `id` del objeto (`roja-cofre.webp`) y su ancho en metros se pone en
  `ANCHOS`, en `src/escape/salas.ts`. El alto sale de la proporción.
- Al resolver un acertijo, el juego pinta un ✓ verde en la esquina. Si además cambia de dibujo
  (`roja-cofre-abierto.webp`), se apunta en `ABIERTOS`, en el mismo archivo.
- `ficha-<color>.webp` son los peones que se ganan y `icono-*.webp`, los símbolos de los dados.

## Créditos

Algunos objetos usan modelos de [KayKit](https://github.com/KayKit-Game-Assets), de Kay Lousberg,
con licencia CC0 (no obliga a citar, pero se agradece).
