// Reglas de Lluvia de recursos. Todo lo que se puede ajustar para hacerlo más fácil o más
// difícil está aquí.

export type Recurso = 'madera' | 'piedra' | 'oveja' | 'trigo';
export const RECURSOS: readonly Recurso[] = ['madera', 'piedra', 'oveja', 'trigo'];
export const NOMBRE_RECURSO: Record<Recurso, string> = { madera: 'Madera', piedra: 'Piedra', oveja: 'Oveja', trigo: 'Trigo' };

export interface Pedido { nombre: string; cartas: Recurso[]; puntos: number }
export const PEDIDOS: readonly Pedido[] = [
  { nombre: 'Camino', cartas: ['madera', 'piedra'], puntos: 1 },
  { nombre: 'Poblado', cartas: ['madera', 'trigo', 'oveja'], puntos: 2 },
  { nombre: 'Ciudad', cartas: ['trigo', 'trigo', 'piedra', 'piedra'], puntos: 3 },
];

export const reglas = {
  /** Puntos para ganar. */
  meta: 12,
  /** Segundos del primer intento. */
  tiempo: 120,
  /** Segundos de más en cada nuevo intento si se acaba el tiempo. */
  tiempoExtra: 15,
  /** Cartas que caben en el carro. */
  mano: 6,
  /** Cartas que roba el ladrón. */
  roba: 2,
  /** Probabilidad de que caiga un ladrón, al principio y al final de la partida. */
  ladron: [0.12, 0.24] as [number, number],
  /** Segundos entre carta y carta, al principio y al final. */
  cadencia: [0.75, 0.45] as [number, number],
  /** Velocidad de caída (px/s en el lienzo de 1920 × 1080), al principio y al final. */
  caida: [260, 450] as [number, number],
  /** Velocidad máxima del carro (px/s). */
  velCarro: 1700,
  /** Cuánto mueve el carro arrastrar el dedo de un lado a otro del móvil, en anchos de tele. */
  sensibilidad: 1.4,
};

export type Ayuda = 'perro' | 'grande' | 'iman';
export const AYUDAS: readonly Ayuda[] = ['perro', 'grande', 'iman'];

export const DEF_AYUDA: Record<Ayuda, { nombre: string; emoji: string; texto: string; espera: number; dura: number }> = {
  perro: { nombre: 'Perro pastor', emoji: '🐕', texto: 'Espanta a todos los ladrones que están cayendo.', espera: 10, dura: 1.4 },
  grande: { nombre: 'Carro grande', emoji: '🛒', texto: 'El carro se hace mucho más ancho un rato.', espera: 15, dura: 6 },
  iman: { nombre: 'Imán', emoji: '🧲', texto: 'Las cartas que pide el pedido van solas al carro.', espera: 15, dura: 5 },
};
