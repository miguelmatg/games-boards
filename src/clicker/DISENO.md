# Batalla 4 · Contra el Máster (clicker)

Diseño y cómo ampliarlo. Todos los números están en `reglas.ts`.

## Reglas

- **El Máster es de todos**: una sola barra de vida (sin números) en la tele y en cada móvil. Cada jugador (protagonista y ayudantes) la golpea desde su móvil y el daño de todos se suma. El máster (rol) no juega: mira y puede terminar la batalla.
- **10 fases.** En cada una hay que vaciar la barra. Si **nadie** golpea durante 1,2 s, el Máster se cura un poco.
- **Incremental personal** (cada uno el suyo):
  - **Dinero 💰**: cada golpe, a mano o automático, da tanto dinero como daño hace (× la carta de dinero).
  - **Tienda**: cada jugador gasta su dinero cuando quiere, en lo que quiera. Mejoras con niveles que suben de precio:
    - 🤖 **Auto-ataque** (una vez): golpea solo 1 vez/s. Al principio todo es a mano.
    - 👊 **Fuerza**: +1 de daño por golpe por nivel.
    - ⚡ **Velocidad**: +20 % por nivel; acelera el auto-ataque y sube el tope de toques por segundo a mano.
    - 🎯 **Crítico**: +4 % por nivel (×2), hasta 12 niveles.
- **Cartas** entre fases: cada jugador recibe **3 al azar** y elige 1. Son multiplicadores simples que se acumulan, y valen igual para el golpe a mano y el automático:
  - 💥 Daño ×1,3 (rara ×1,7) · ⚡ Velocidad ×1,25 (rara ×1,5) · 💰 Dinero ×1,3 (rara ×1,7).
  - **Para no elegir sin querer** mientras se sigue golpeando: las cartas están bloqueadas 1,5 s al salir, y hay que tocar una y **confirmarla** con un botón.
  - La fase siguiente empieza cuando todos han confirmado (o a los 30 s).
- Gana el equipo al derrotar al Máster de la fase 10 (3 s de celebración y animación de fin).

## Escalado y duración

Objetivo: **de 8 a 10 minutos** (mejor pasarse hasta 12 que quedarse corto), juegue quien juegue.

`vida = 300 · 1,9^(fase-1) · jugadores · ajuste` (`vidaMaster`). El **ajuste** es un escalado suave por tiempo: al acabar cada fase, la tele compara lo que ha tardado en caer el Máster con el objetivo (`OBJETIVO_FASE` = 43 s luchando, más unos 6 s de cartas) y corrige la vida de las siguientes (`AJUSTE_FUERZA` 0,8, entre ×0,4 y ×10). Si el equipo va muy rápido, el Máster aguanta más; si va lento, menos. Así la duración casi no depende del número de jugadores, de las compras ni de la rapidez de los dedos. La cura sube de 1,2 % a 3 % de la vida por segundo según la fase.

Simulado con 1, 2, 4 y 6 jugadores (30 partidas cada uno, compras «lo más barato primero», cartas al azar, 2-6,5 toques/s): mediana de unos 9 minutos, de 8,0 a 10,0 en total.

## Cómo está hecho

- `juego.ts`: el incremental de un jugador (dinero, niveles, cartas), lógica pura. `movil.ts` lo lleva en el móvil, sin retraso al tocar; manda el daño en lotes cada 150 ms (`dano`), la carta confirmada (`carta`) y, cada 2 s y al comprar, lo que lleva (`guardar`).
- `tele.ts`: la tele es la autoridad del **Máster común**: resta el daño, cura si nadie golpea, reescala la vida si entra o sale alguien, espera las cartas entre fases y avisa del estado a los móviles (`mundo`, cada 0,2 s). Dibuja el Máster, su barra y, por jugador, su % del daño y sus cartas, y avisa si la conexión de alguno va mal. Si un móvil se recarga, le devuelve lo guardado (`restaurar`).
- El indicador de red del móvil (📶 ms) es el eco de la batalla 3.
- Reglas en la tele: `src/sesion/reglas.ts` (4), con «Jugar (n/n)» como las demás.

## Para ampliar

- **Mejoras nuevas**: una entrada en `MEJORAS` y leer su nivel en `Partida`.
- **Cartas nuevas**: una entrada en `CARTAS` (y un tipo en `Multiplicadores` si es de otra cosa).
- **Más fases o más duras**: `FASES` y `vidaMaster`.
- **Ideas pendientes**: Máster con ataques o habilidades por fase, jefes en las fases 5 y 10, regalar dinero a otro jugador, puntuación final.
