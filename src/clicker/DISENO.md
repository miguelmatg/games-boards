# Batalla 4 · Contra el Máster (clicker)

Diseño y cómo ampliarlo. Todos los números están en `reglas.ts`.

## Reglas

- **El Máster es de todos**: una sola vida común en la tele. Cada jugador (protagonista y ayudantes) la golpea desde su móvil y su daño se suma. Lo que **no** es común es el incremental: cada uno tiene sus propias cartas y mejoras. El máster (rol) no juega: mira y puede terminar la batalla.
- **10 fases.** En cada una hay que bajar a 0 la vida común del Máster.
- Al principio se golpea **a mano**: un toque en el sombrero = un golpe (máx. 8 toques/s por jugador).
- Si **nadie** golpea durante 1,2 s, el Máster **se cura** poco a poco.
- Al ganar una fase, **cada jugador elige 1 de 3 cartas** al azar (la suya, distinta de las de los demás). Se acumulan para siempre. Cuando todos han elegido (o pasan 30 s), empieza la fase siguiente con el Máster curado.
- La **primera oferta siempre incluye 🤖 Auto-ataque**, que golpea solo 1 vez/s. Se coge una sola vez; las demás cartas se repiten y suman.
- Gana el equipo al derrotar al Máster de la fase 10 (3 s de celebración y animación de fin).

## Escalado

`vida = 40 · 1,5^(fase-1) · jugadores^1,15` (`vidaMaster` en `reglas.ts`). La cura es una fracción de esa vida (1,2 % a 3 % por segundo según la fase), así que también escala.

Equilibrada para **un jugador**: con cartas al azar y entre 3 y 5 toques/s, la partida dura de 2 a 8 minutos y nunca pasa de 10. El exponente 1,15 (algo más que proporcional) compensa que con varios jugadores las cartas se complementan; simulado con 1, 2, 4 y 6 jugadores, la duración sale parecida (unos 3-5 min de media). Si en pruebas reales sale corta o larga con varios, se toca solo ese exponente.

Vida de ejemplo, 1 jugador: 40, 60, 90, 135, 203, 304, 456, 683, 1025, 1538.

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

- `juego.ts`: el incremental de un jugador (cartas, daño por golpe, auto-ataque, sangrado), lógica pura. `movil.ts` lo lleva en el móvil, sin retraso al tocar, y manda el daño a la tele en lotes cada 150 ms (`dano`) y la carta elegida (`carta`).
- `tele.ts`: la tele es la autoridad del **Máster común**: resta el daño, cura si nadie golpea, reescala la vida si entra o sale alguien, espera las cartas entre fases y avisa del estado a los móviles (`mundo`, cada 0,2 s). Dibuja el Máster, su vida y, por jugador, su daño aportado y sus cartas, y avisa si la conexión de alguno va mal. Guarda las cartas de cada uno para devolverlas (`restaurar`) si un móvil se recarga.
- El indicador de red del móvil (📶 ms) es el eco de la batalla 3.
- Reglas en la tele: `src/sesion/reglas.ts` (4), con «Jugar (n/n)» como las demás.

## Para ampliar

- **Cartas nuevas**: añadir una entrada a `CARTAS` (y un campo a `Bonos` si hace falta). Nada más.
- **Más fases o más duras**: `FASES` y `vidaMaster`/`regenMaster`.
- **Ideas pendientes**: Máster con ataques o habilidades distintas por fase, jefes en las fases 5 y 10, cartas raras, ayudar a otro jugador (regalar daño), puntuación final.
