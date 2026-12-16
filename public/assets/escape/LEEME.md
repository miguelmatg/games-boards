# Imágenes del escape room

Aquí van los fondos y sprites del escape room (`/escape/`). Recuerda que el repositorio es
público: solo imágenes estilizadas y optimizadas (WebP), nunca fotos reales.

## Fondos de habitación

- Una imagen de **1920 × 1080** por sala, por ejemplo `sala-roja.webp`.
- En `src/escape/salas.ts`, pon `fondo: 'assets/escape/sala-roja.webp'` en la sala.
- Marca en `suelo` las cuatro esquinas del suelo pintado, en píxeles de la imagen:
  fondo-izquierda, fondo-derecha, delante-derecha, delante-izquierda. Los personajes y objetos
  se colocan y escalan solos con esa perspectiva.
- Los muebles que ya estén pintados en el fondo se dejan como objetos sin `imagen`… y sin
  placeholder: de momento, si el fondo los trae, quita su emoji o dales una `imagen`
  transparente.

## Personajes

- Hoja de sprites con fotogramas del mismo tamaño, una fila por dirección (abajo, arriba,
  derecha; izquierda es opcional y si falta se usa derecha en espejo).
- Los pies del personaje tocan el borde inferior del fotograma.
- En `src/escape/personajes.ts`, descomenta y ajusta `sprite` (hay un ejemplo en la madre).

## Objetos

- Imagen con fondo transparente, apoyada en el suelo y centrada.
- En el objeto de `salas.ts`: `imagen: { src: 'assets/escape/cofre.webp', ancho: 1.1 }`
  (ancho en metros; el alto sale de la proporción).
