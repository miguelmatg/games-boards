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
  /** Probabilidad de que caiga un ladrón, al principio y al final de la partida. Si cae en el carro, se lo lleva todo. */
  ladron: [0.08, 0.16] as [number, number],
  /**
   * Margen (px) a cada lado del carro para coger una carta. El ladrón tiene menos: tiene que caer
   * bien dentro para colarse, así que es más fácil esquivarlo.
   */
  margen: 30,
  margenLadron: -40,
  /**
   * Si María juega sola, los ladrones no caen a menos de esta distancia (px) de los bordes, para
   * que pegada a un borde esté a salvo.
   */
  bordeSinLadron: 330,
  /**
   * Probabilidad de que una carta caiga con el color de un ayudante, al principio y al final.
   * Solo si hay ayudantes: cada uno destruye las de su color desde el móvil.
   */
  deColor: [0.3, 0.45] as [number, number],
  /** Segundos entre carta y carta, al principio y al final. */
  cadencia: [0.75, 0.45] as [number, number],
  /** Velocidad de caída (px/s en el lienzo de 1920 × 1080), al principio y al final. */
  caida: [260, 450] as [number, number],
  /** Velocidad máxima del carro (px/s). */
  velCarro: 1700,
  /** Velocidad del ladrón corriendo hacia el carro y huyendo con la bolsa (px/s). */
  velLadron: 2200,
};

/**
 * El color de cada ayudante (se reparte al entrar, el que menos gente tenga). Las cartas de su
 * color las tiene que destruir él antes de que lleguen al suelo.
 */
export const COLORES = [
  { nombre: 'Rojo', css: '#ff4d4d', emoji: '🟥' },
  { nombre: 'Azul', css: '#3d8bff', emoji: '🟦' },
  { nombre: 'Verde', css: '#2ecc71', emoji: '🟩' },
  { nombre: 'Amarillo', css: '#ffd23f', emoji: '🟨' },
] as const;
