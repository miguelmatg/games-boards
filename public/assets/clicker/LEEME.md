# Imágenes de «Contra el Máster» (batalla 4)

Para cambiar un dibujo, sustituye el archivo por otro con **el mismo nombre y la misma
proporción**: no hay que tocar código. El repositorio es público: solo imágenes estilizadas
(WebP con transparencia), nunca fotos reales. Los originales en PNG están en la página de arte.

| Archivo | Qué es | Dónde sale | Proporción |
| --- | --- | --- | --- |
| `fondo.webp` | La batalla final: tormenta y tablero roto | Tele, de fondo | 16:9 |
| `master.webp` | El Máster luchando | Tele | 1:1 |
| `master-roto.webp` | Muy dañado (le queda menos del 30 % de vida) | Tele | 1:1 |
| `master-golpe.webp` | Recibiendo un golpe | Tele, un instante al llegar daño | 1:1 |
| `master-cura.webp` | Curándose (nadie le golpea) | Tele, con `cura.webp` encima | 1:1 |
| `master-derrotado.webp` | Derrotado | Tele, al ganar | 1:1 |
| `golpe.webp`, `critico.webp` | Estallidos del golpe normal y del crítico | Tele y móvil | 1:1 |
| `cura.webp` | Destellos de curación | Tele | 1:1 |
| `trofeo.webp` | Trofeo de la victoria | Tele y móvil, al ganar | 1:1 |
| `cartel.webp` | Cartel de la fase (el texto lo pone el juego) | Tele, arriba | 6:1 |
| `barra.webp` | Marco de la barra de vida con el dado. El relleno va en el hueco (`HUECO_BARRA` en `src/clicker/arte.ts`) | Tele y móvil | 12:1 |
| `carta.webp`, `carta-rara.webp`, `carta-reverso.webp` | Cartas entre fases: normal, rara y del revés (mientras no se pueden tocar) | Móvil | 2:3 |
| `carta-dano-icono.webp`, `carta-vel-icono.webp`, `carta-dinero-icono.webp` | Iconos de las cartas | Tele y móvil | 1:1 |
| `mejora-auto.webp`, `mejora-manos.webp`, `mejora-fuerza.webp`, `mejora-vel.webp`, `mejora-crit.webp`, `mejora-ganancia.webp` | Iconos de la tienda (`mejora-manos` sale en el auto-ataque una vez comprado) | Móvil | 1:1 |
| `tienda.webp` | Botón de la tienda (brilla y se agita cuando hay mejoras) | Móvil | 1:1 |
| `moneda.webp`, `monedas.webp` | Moneda (precios) y montón (dinero del jugador) | Móvil | 1:1 |
| `boton.webp` | Botón de golpear | Móvil | 1:1 |
| `fondo-movil.webp` | Fondo vertical del móvil | Móvil | 2:3 |
| `victoria.mp3` | Sonido de victoria (~10 s). Si falta, suena uno generado por código | Tele y móvil, al derrotar al Máster | — |
