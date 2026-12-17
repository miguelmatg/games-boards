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

## Escalado y duración

Objetivo: **de 8 a 10 minutos** (mejor pasarse hasta 12 que quedarse corto), juegue quien juegue.

`vida = 140 · 1,35^(fase-1) · jugadores · ajuste` (`vidaMaster` en `reglas.ts`). El **ajuste** es un escalado suave por tiempo: al acabar cada fase, la tele compara lo que ha tardado en caer el Máster con el objetivo (`OBJETIVO_FASE` = 43 s luchando, más unos 6 s de cartas) y corrige la vida de las fases siguientes (`AJUSTE_FUERZA` 0,8; entre ×0,4 y ×6). Si el equipo va muy rápido (muchos jugadores, buenas cartas, dedos veloces), el Máster aguanta más; si va lento, menos. Así la duración casi no depende del número de jugadores ni de la suerte con las cartas. La cura sube de 1,2 % a 3 % de la vida por segundo según la fase.

Las cartas valen todas parecido (en torno a +30 % de daño total) para que la suerte importe poco.

Simulado con 1, 2, 3, 4 y 6 jugadores (40 partidas cada uno, cartas al azar, 2-6,5 toques/s por jugador): mediana de 9,2 minutos en todos; de 8,7 a 12,3 en el peor caso con un jugador, y de 9 a 10 con varios.

## Cartas

| Carta | Efecto (se acumula) | Peso |
|-------|---------------------|------|
| 🤖 Auto-ataque | Golpea solo 1/s. Una vez. | siempre en la 1.ª oferta |
| 🥊 Guantes pesados | +30 % de daño | 2 |
| 🔨 Martillo | +50 % de daño | 1 |
| ⚡ Manos rápidas | +35 % de velocidad del auto-ataque | 2 |
| 🎯 Ojo de lince | +20 % de crítico (×2), máx. 75 % | 2 |
| 🩸 Sangrado | Cada segundo, sin tocar, el 40 % de un golpe | 2 |

Daño por golpe = `(1 + planos) · (1 + porcentaje)` (los planos están en `Bonos` por si se añade alguna carta).

## Cómo está hecho

- `juego.ts`: el incremental de un jugador (cartas, daño por golpe, auto-ataque, sangrado), lógica pura. `movil.ts` lo lleva en el móvil, sin retraso al tocar, y manda el daño a la tele en lotes cada 150 ms (`dano`) y la carta elegida (`carta`).
- `tele.ts`: la tele es la autoridad del **Máster común**: resta el daño, cura si nadie golpea, reescala la vida si entra o sale alguien, espera las cartas entre fases y avisa del estado a los móviles (`mundo`, cada 0,2 s). Dibuja el Máster, su vida y, por jugador, su daño aportado y sus cartas, y avisa si la conexión de alguno va mal. Guarda las cartas de cada uno para devolverlas (`restaurar`) si un móvil se recarga.
- El indicador de red del móvil (📶 ms) es el eco de la batalla 3.
- Reglas en la tele: `src/sesion/reglas.ts` (4), con «Jugar (n/n)» como las demás.

## Para ampliar

- **Cartas nuevas**: añadir una entrada a `CARTAS` (y un campo a `Bonos` si hace falta). Nada más.
- **Más fases o más duras**: `FASES` y `vidaMaster`/`regenMaster`.
- **Ideas pendientes**: Máster con ataques o habilidades distintas por fase, jefes en las fases 5 y 10, cartas raras, ayudar a otro jugador (regalar daño), puntuación final.
