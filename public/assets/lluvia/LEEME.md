# Imágenes de Lluvia de recursos (batalla 2)

Para cambiar un dibujo, sustituye el
archivo por otro con **el mismo nombre**: no hay que tocar código. Recuerda que el repositorio
es público: solo imágenes estilizadas y optimizadas (WebP con transparencia), nunca fotos reales.

Cada imagen se estira al tamaño de la tabla (en píxeles de una tele de 1920 × 1080), así que la
nueva debe tener **la misma proporción**. Puede tener más resolución (por ejemplo el doble) y se
verá más nítida.

| Archivo | Qué es | Tamaño en la tele | Proporción |
| --- | --- | --- | --- |
| `fondo.webp` | Cielo, colinas y suelo. El suelo (ruedas del carro y pies de María) queda a 1000 px de alto | 1920 × 1080 | 16:9 |
| `maria.webp` | María andando hacia la derecha: **tira de 4 fotogramas** en horizontal, pies abajo | 150 × 270 cada fotograma | 5:9 por fotograma |
| `lucas.webp` | Lucas sentado dentro del carro (se ve de cintura para arriba) | 100 × 130 | 10:13 |
| `carro.webp` | El carro con sus ruedas, ruedas abajo del todo | 300 × 150 | 2:1 |
| `perro.webp` | Perro pastor corriendo hacia la derecha: **tira de 2 fotogramas** | 220 × 160 cada fotograma | 11:8 por fotograma |
| `ladron.webp` | Carta del ladrón (el Máster enmascarado) | 130 × 182 | 5:7 |
| `carta-madera.webp`, `carta-piedra.webp`, `carta-oveja.webp`, `carta-trigo.webp` | Cartas de recursos | 130 × 182 | 5:7 |
| `icono-perro.webp`, `icono-grande.webp`, `icono-iman.webp` | Botón de cada ayuda en el móvil | 190 × 190 | 1:1 |

Si cambia la proporción o el número de fotogramas de una tira, se ajusta en una sola línea en
`src/lluvia/recursos.ts`. La altura del suelo está en `SUELO_Y` del mismo archivo.

Las casas, el molino y los árboles del fondo salen de modelos de
[KayKit](https://github.com/KayKit-Game-Assets) (Kay Lousberg, licencia CC0).
