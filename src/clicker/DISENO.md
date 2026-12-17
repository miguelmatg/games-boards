# Batalla 4 · Contra el Máster (clicker)

Diseño y cómo ampliarlo. Todos los números están en `reglas.ts`.

## Idea

Un clicker en equipo que empuja a **automatizar**: tocar es el tutorial y luego el juego es mejorar el auto-ataque y ver bajar la barra.

## Reglas

- **Un solo Máster para todos y una sola barra de vida** (sin números ni fase visibles) para todo el combate. Nunca se rellena. El daño de todos se suma. El máster (rol) no juega: mira y puede terminar la batalla.
- **Fases internas** (10, ocultas): cada una vale 1/10 de la barra. Al acabar una, el juego **se pausa para todos** y cada jugador elige 1 de 3 cartas como premio (hasta que todos eligen o pasan 30 s), sin avisar de que ha acabado una fase. Las fases deciden qué se abre en la tienda.
- **El golpe**: el mismo para la mano y para el auto-ataque. Tiene **recarga** (anillo en el botón; si pulsas antes, no pasa nada), así que la velocidad es una estadística de verdad. Daño, velocidad, crítico y dinero por golpe valen igual a mano y en automático.
  - Recarga a mano: 0,8 s ÷ velocidad (mínimo 0,25 s).
  - Recarga del auto: 1 s ÷ velocidad (mínimo 0,05 s), y **varias manos a la vez** (golpes por tanda).
  - Así el auto acaba haciendo muchísimo más daño por segundo que la mano, pero la mano sigue contando y da lo mismo por golpe.
- **Dinero**: cada golpe da tanto dinero como daño hace (× ganancia).

## Tienda (se abre con el botón 🛒, que brilla cuando hay algo nuevo o comprable)

| Mejora | Desde la fase | Efecto |
|--------|---------------|--------|
| 👊 Fuerza | 2 | daño ×1,25 por nivel |
| ⏱ Rapidez | 2 | +25 % de velocidad por nivel (12 niveles) |
| 🤖 Auto-ataque | 3 | golpea solo (se compra una vez) |
| 🤲 Más manos | 4 | +1 golpe automático por tanda (hasta 40) |
| 🎯 Crítico | 4 | +4 % por nivel (×2, 12 niveles) |
| 💰 Ganancia | 5 | +25 % de dinero por golpe (20 niveles) |

Fase 1: solo a mano y sin tienda. Fase 2: se mejora lo manual. Fase 3: aparece el auto-ataque. Las mejoras suben de precio (×1,5 a ×1,7 por nivel).

## Cartas

Multiplicadores simples, para la mano y el auto: 💥 daño ×1,3 (rara ×1,7), ⚡ velocidad ×1,25 (rara ×1,5), 💰 dinero ×1,3 (rara ×1,7). Salen 3 al azar y se acumulan multiplicándose. Para no elegir sin querer, están bloqueadas 1,5 s y hay que tocar una y confirmarla.

## Escalado y duración

Objetivo: **de 8 a 10 minutos** (mejor pasarse hasta 12 que quedarse corto).

- La vida de cada fase es una tabla calibrada por simulación (`VIDA_BASE`), porque lo que se vuelve más fuerte el jugador no es una curva suave (el auto-ataque y las manos disparan el daño). Se multiplica por el número de jugadores.
- **Ajuste por tiempo**: al acabar cada fase, la tele compara lo que ha tardado con su objetivo (`OBJETIVO_FASE`, 28 a 50 s) y corrige las siguientes (`AJUSTE_FUERZA` 0,6). Así la duración casi no depende del número de jugadores ni de lo rápido que juegue cada uno.
- La barra que se ve avanza 1/10 por fase, haya el daño que haya, y nunca sube.

Simulado con 1, 2, 4 y 6 jugadores (30 partidas cada uno, compras «lo más barato primero», cartas al azar, 1-6 toques/s): mediana de 8,6 a 8,9 min; de 7,4 a 10,8 en total. Con las pausas de las cartas reales (confirmar) en la práctica suma algo más.

## Números en pantalla

`formato.ts`: se abrevian con k, M, B, T… y nunca pasan de 5 cifras con decimales (7,5 · 640 · 1,23k · 12,3k · 123k · 4,56M).

## Cómo está hecho

- `juego.ts`: el incremental de un jugador (dinero, niveles, cartas, recarga), lógica pura. `movil.ts` lo lleva en el móvil, sin retraso al tocar; manda el daño en lotes cada 150 ms (`dano`), la carta confirmada (`carta`) y, cada 2 s y al comprar, lo que lleva (`guardar`).
- `tele.ts`: la tele lleva el **Máster común**: resta el daño, calcula la barra, pausa para las cartas, reescala la vida si entra o sale alguien y avisa a los móviles (`mundo`, cada 0,2 s). Guarda lo de cada móvil para devolverlo (`restaurar`) si se recarga.
- Indicador de red (📶 ms): el eco de la batalla 3. Reglas en la tele: `src/sesion/reglas.ts`.

## Para ampliar

- **Mejoras nuevas**: una entrada en `MEJORAS` (con su fase de apertura) y leer su nivel en `Partida`. **Cartas**: una entrada en `CARTAS`.
- **Recalibrar** si se tocan números: cambiar `VIDA_BASE` hasta que cada fase dure su objetivo en simulación.
- **Pendiente de arte**: icono de la tienda (`tienda.webp`) y de «Más manos»/«Ganancia»; mientras, se usan un emoji y los de auto y moneda.
