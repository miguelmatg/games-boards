# Batalla 4 · Contra el Máster (clicker)

Diseño y cómo ampliarlo. Todos los números están en `reglas.ts`.

## Reglas

- Cada jugador (protagonista y ayudantes) pelea **su propia partida** contra **su propio Máster**, en su móvil. El máster (rol) no juega: mira la tele y puede terminar la batalla.
- **10 fases.** En cada una hay que bajar la vida del Máster a 0.
- Al principio se golpea **a mano**: un toque en el sombrero = un golpe (máx. 8 toques/s).
- Si dejas de golpear 1,2 s, el Máster **se cura** poco a poco (así no vale parar).
- Al ganar una fase, **1 de 3 cartas** al azar; la elegida se acumula para siempre y empieza la fase siguiente con el Máster curado.
- La **primera oferta siempre incluye 🤖 Auto-ataque**, que golpea solo 1 vez/s. Se coge una sola vez; las demás cartas se pueden repetir y suman.
- La batalla acaba cuando **todos** los jugadores han derrotado al Máster de la fase 10 (3 s de celebración y animación de fin).

## Escalado por fase

| Fase | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|------|---|---|---|---|---|---|---|---|---|----|
| Vida | 40 | 66 | 109 | 180 | 297 | 490 | 808 | 1333 | 2200 | 3630 |

`vida = 40 · 1,65^(fase-1)`. La cura sube de 1,2 % a 3 % de la vida máxima por segundo. Con cartas al azar y 5 toques/s, una partida dura de 3 a 8 minutos (simulado).

## Cartas

| Carta | Efecto (se acumula) | Peso |
|-------|---------------------|------|
| 🤖 Auto-ataque | Golpea solo 1/s. Una vez. | siempre en la 1.ª oferta |
| 💪 Puño de hierro | +1 de daño por golpe | 3 |
| 🥊 Guantes pesados | +30 % de daño | 3 |
| ⚡ Manos rápidas | +35 % de velocidad del auto-ataque | 2 |
| 🎯 Ojo de lince | +12 % de crítico (×2), máx. 75 % | 2 |
| 🩸 Sangrado | +1 de daño por segundo sin hacer nada | 2 |
| 🔨 Martillo | +3 de daño por golpe | 1 |

Daño por golpe = `(1 + planos) · (1 + porcentaje)`.

## Cómo está hecho

- `juego.ts`: la partida de un jugador, lógica pura (sin pantalla ni red). `movil.ts` la lleva en el móvil, sin retraso al tocar.
- `tele.ts`: la tele **no simula**: dibuja una fila por jugador (fase, vida, cartas) con lo que cada móvil le cuenta (`estado`, cada 0,5 s y al cambiar de fase), y avisa si la conexión de alguno va mal. Guarda el último progreso para devolverlo (`restaurar`) si un móvil se recarga.
- El indicador de red del móvil (📶 ms) es el eco de la batalla 3.
- Reglas en la tele: `src/sesion/reglas.ts` (4), con «Jugar (n/n)» como las demás.

## Para ampliar

- **Cartas nuevas**: añadir una entrada a `CARTAS` (y un campo a `Bonos` si hace falta). Nada más.
- **Más fases o más duras**: `FASES` y `vidaMaster`/`regenMaster`.
- **Ideas pendientes**: Máster con ataques o habilidades distintas por fase, jefes en las fases 5 y 10, cartas raras, ayudar a otro jugador (regalar daño), puntuación final.
