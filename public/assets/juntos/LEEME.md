# Muñecos de «Juntos hasta la puerta» (batalla 3)

Dibujos a mano, escaneados y recortados. Cada muñeco es **un solo dibujo entero** (de frente, con
los pies abajo del todo) y el juego lo anima balanceándolo: al andar se apoya en un pie y luego en
el otro, al saltar se estira, al empujar se inclina y mareado se tambalea. Para ir al otro lado se
voltea. Para cambiar uno basta con sustituir el archivo (WebP con transparencia, recortado justo al
dibujo); el juego lo pinta con 46 de alto en el mundo y el ancho que salga.

| Archivo | Quién |
| --- | --- |
| `maria.webp` | María |
| `lucas.webp` | Lucas |
| `elfo-rojo.webp`, `elfo-verde.webp`, `elfo-morado.webp`, `elfo-naranja.webp` | Los ayudantes: el mismo elfo con la ropa de su color |

## El Máster

`master.webp` es el robot dibujado a mano, **tal cual**: el PNG original con transparencia,
recortado justo al dibujo y guardado en WebP sin pérdida (cada píxel igual que el original). El
juego lo reduce una vez a su tamaño (74 de alto en el mundo) y lo hace dar vueltas por arriba en
todos los niveles, levitando.

## Fondos, suelo y agua

Si un nivel no tiene imagen, se pinta con formas como antes.

| Archivo | Qué es | Proporción |
| --- | --- | --- |
| `fondo-parchis.webp`, `fondo-isla.webp`, `fondo-oca.webp`, `fondo-colonos.webp`, `fondo-torre.webp` | Fondos de los niveles 1 a 5 (la mitad de abajo queda tapada por el suelo) | 16:9 |
| `bloque-parchis.webp`, `bloque-isla.webp`, `bloque-oca.webp`, `bloque-colonos.webp`, `bloque-torre.webp` | Casilla del suelo de cada nivel (1 a 5): entera en la fila de arriba; en las de abajo solo la tierra (el 65 % de abajo) | 1:1 |
| `agua.webp` | Agua de los ríos: se repite en horizontal y se mueve despacio; la ola va arriba del todo | 3:1 |
