// Reglas de cada juego: se enseñan en la tele antes de empezar (y en cada móvil, las de su rol).
// Solo las batallas que ya tienen juego; las demás pasan directamente a su cartel.

export interface ReglasJuego {
  titulo: string;
  /** Lo que hace la protagonista, una frase por línea. */
  protagonista: string[];
  /** Lo que hacen los ayudantes. */
  ayudantes: string[];
  /** Qué cambia si la protagonista juega sola (sin ayudantes). */
  sola: string;
  /** Lo que hace el máster, si lo hay. */
  master: string;
}

export const reglasJuego: Partial<Record<1 | 2 | 3 | 4, ReglasJuego>> = {
  1: {
    titulo: 'El escape room de los 4 colores',
    protagonista: [
      'Mueve a María con el joystick del móvil por las cuatro habitaciones: roja, azul, verde y amarilla.',
      'Toca el móvil para mirar lo que tiene delante y resolver los acertijos.',
      'Cada habitación da su ficha de color, que abre la puerta de la siguiente.',
      'Con las 4 fichas, colócalas en su casa del tablero de la habitación amarilla para escapar.',
    ],
    ayudantes: [
      'Mirad la tele y ayudad a María hablando: ¡cuatro ojos ven más que dos!',
      'Cuando María toca algo escondido, a uno de vosotros le llega al móvil una pista que nadie más tiene.',
      '¡Contádsela! Sin vuestras pistas no se pueden resolver los acertijos.',
    ],
    sola: 'Si la protagonista juega sola, las pistas escondidas le llegan a su propio móvil.',
    master: 'El máster ve las soluciones y manda pistas cuando hace falta.',
  },
  2: {
    titulo: 'Lluvia de recursos',
    protagonista: [
      'Mantén pulsada la mitad izquierda o derecha del móvil para mover el carro.',
      'Recoge las cartas de recursos que caen para completar los pedidos y ganar puntos.',
      '¡Esquiva a los ladrones! Si uno cae en el carro, se levanta y se lleva tus cartas en una bolsa.',
    ],
    ayudantes: [
      'Cada ayudante tiene un color. En vuestro móvil veréis la lluvia de cartas encima de lo que hace María.',
      'Tocad las cartas de vuestro color para destruirlas antes de que lleguen al suelo.',
      'Si una cae al suelo, se convierte en un ladrón que roba todas las cartas del carro.',
    ],
    sola: 'Si la protagonista juega sola no hay cartas de colores: solo tiene que esquivar a los ladrones.',
    master: 'El máster mira la tele y puede terminar la batalla desde su móvil.',
  },
  3: {
    titulo: 'Juntos hasta la puerta',
    protagonista: [
      'Mantén ◀ o ▶ (abajo a la izquierda) para andar y pulsa Saltar (abajo a la derecha). Con un pulgar en cada lado, saltos en diagonal.',
      'La llave está alta: súbete encima de los demás para cogerla (en el nivel 1, por una escalera de todos). Solo María puede llevarla a la puerta.',
      'Hay 5 niveles y cada uno se hace para los que sois: sin todos, no se pasa. En el último vais atados con una cuerda.',
    ],
    ayudantes: [
      'Cada uno mueve su muñeco (el primero, a Lucas) con los mismos botones que María.',
      'Todos hacéis falta: la escalera de personas, la báscula, el fardo, los botones, la balsa y el ascensor piden a todos. El puente solo está mientras alguien pisa el botón azul.',
      'El nivel se acaba cuando habéis entrado todos por la puerta.',
    ],
    sola: 'Si la protagonista juega sola, mueve también a Lucas: con un botón del móvil pasa de María a Lucas y al revés.',
    master: 'El máster mira la tele y puede terminar la batalla desde su móvil.',
  },
  4: {
    titulo: 'Contra el Máster',
    protagonista: [
      'Pulsa el botón en tu móvil para golpear al Máster. Es un solo Máster para todos: el daño de cada uno baja la misma barra de vida.',
      'Cada golpe tiene su recarga, así que pulsar más rápido no sirve. Cada golpe te da dinero 💰: gástalo en la tienda 🛒 cuando quieras.',
      'Según avanza la batalla se te abren mejoras nuevas, hasta el auto-ataque 🤖: golpea solo, con tu mismo daño, y mucho más rápido.',
      'De vez en cuando sale una carta de premio para todos: multiplica el daño, la velocidad o el dinero. Espera un momento y confirma la que quieras.',
    ],
    ayudantes: [
      'Jugáis igual que la protagonista: cada uno con su dinero, sus mejoras y sus cartas, todos contra el mismo Máster.',
      'En la tele veis la barra del Máster, cuánto daño mete cada uno y sus cartas.',
      'Cuando la barra se acabe, termina la batalla. Cuantos más seáis, más aguanta.',
    ],
    sola: 'Si la protagonista juega sola, el Máster aguanta menos: es todo para ella.',
    master: 'El máster mira la tele y puede terminar la batalla desde su móvil.',
  },
};
