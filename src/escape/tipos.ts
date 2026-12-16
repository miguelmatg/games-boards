import type { AccionPanel, Panel } from './acertijos.ts';
// Tipos del motor del escape room. Todo lo que cambia entre habitaciones o personajes
// vive en datos (salas.ts y personajes.ts); el motor no sabe nada de cada sala concreta.

export type Color = 'roja' | 'azul' | 'verde' | 'amarilla';
export const COLORES: readonly Color[] = ['roja', 'azul', 'verde', 'amarilla'];

/** Punto en el lienzo de referencia de 1920 × 1080 (el tamaño al que se pintan los fondos). */
export interface Punto {
  x: number;
  y: number;
}

/** Hoja de sprites de un personaje: fotogramas del mismo tamaño en filas. */
export interface HojaSprites {
  /** Ruta dentro de public/, por ejemplo 'assets/escape/madre.webp'. */
  src: string;
  frameAncho: number;
  frameAlto: number;
  /** Fotogramas de la animación de andar en cada fila. */
  frames: number;
  /** Fotogramas por segundo al andar. */
  fps: number;
  /**
   * Fila de cada dirección. Si falta `izquierda`, se usa `derecha` en espejo.
   * Con una sola fila, pon todas a 0.
   */
  filas: { abajo: number; arriba: number; derecha: number; izquierda?: number };
  /** Fotograma de estar quieto (por defecto 0). */
  quieto?: number;
}

export interface DefPersonaje {
  id: string;
  nombre: string;
  /** Altura en metros: decide su tamaño en pantalla según la profundidad. */
  altura: number;
  /** Radio en el suelo, en metros, para chocar con muebles. */
  radio: number;
  /** Color del placeholder mientras no hay sprite. */
  color: string;
  sprite?: HojaSprites;
}

/** Imagen fija de un objeto (mueble, cofre…). Se pinta apoyada en el suelo, centrada. */
export interface ImagenObjeto {
  src: string;
  /** Ancho en metros; el alto sale de la proporción de la imagen. */
  ancho: number;
}

export type TipoObjeto =
  /** Un acertijo. De momento se da por resuelto con el botón de prueba. */
  | 'acertijo'
  /** Una pista: al usarla muestra su texto. */
  | 'pista'
  /** Mueble o decorado sin interacción. */
  | 'decorado'
  /** Puerta a la sala siguiente: pide la ficha de la sala. */
  | 'puerta'
  /** Tablero final: pide las 4 fichas. */
  | 'tablero';

export interface DefObjeto {
  id: string;
  nombre: string;
  tipo: TipoObjeto;
  /** Emoji del placeholder. */
  emoji: string;
  /** Posición en el suelo, en metros. x: de izquierda a derecha. z: 0 delante, sala.fondo al fondo. */
  x: number;
  z: number;
  /** Tamaño del placeholder en metros. */
  ancho: number;
  alto: number;
  /** Metros sobre el suelo (cuadros colgados en la pared). */
  elevacion?: number;
  /** Se pinta tumbado en el suelo (alfombras, casillas). `alto` es entonces la profundidad. */
  plano?: boolean;
  /** Los personajes no lo atraviesan. Radio de choque = ancho / 2. */
  solido?: boolean;
  /** Acertijos que hay que tener resueltos antes de usarlo. */
  requiere?: string[];
  /** Ficha que se consigue al resolver este acertijo. */
  da?: Color;
  /** Texto de una pista. */
  texto?: string;
  imagen?: ImagenObjeto;
}

export interface DefSala {
  id: Color;
  nombre: string;
  ambiente: string;
  /** Color principal (fichas, rótulos). */
  color: string;
  colorPared: string;
  colorSuelo: string;
  /** Imagen de fondo de 1920 × 1080 (opcional). Sin ella se pinta un decorado placeholder. */
  fondo?: string;
  /**
   * Esquinas del suelo en el fondo, en el lienzo de 1920 × 1080:
   * [fondo-izquierda, fondo-derecha, delante-derecha, delante-izquierda].
   * Al cambiar el fondo por una imagen, basta con marcar aquí las esquinas del suelo pintado.
   */
  suelo: [Punto, Punto, Punto, Punto];
  /** Medidas del suelo en metros. */
  ancho: number;
  fondoM: number;
  /** Dónde aparece la madre al entrar. */
  inicio: { x: number; z: number };
  /** Sala a la que lleva la puerta. */
  siguiente?: Color;
  objetos: DefObjeto[];
}

export type Direccion = 'abajo' | 'arriba' | 'derecha' | 'izquierda';

/** Un personaje en movimiento por el suelo. */
export interface Cuerpo {
  def: DefPersonaje;
  x: number;
  z: number;
  vx: number;
  vz: number;
  dir: Direccion;
  /** Tiempo andando, para la animación. */
  paso: number;
}

// ---- Mensajes del escape room entre la tele y los móviles (van dentro de la sesión) ----

export type MensajeMovil =
  | { t: 'mover'; x: number; y: number }
  | { t: 'usar' }
  | { t: 'resolver' }
  /** La protagonista toca el panel del acertijo abierto. */
  | { t: 'panel'; ac: AccionPanel }
  | { t: 'cerrar' }
  /** Mini mapa: tocar un objeto (usarlo o ir hasta él) o un punto del suelo (ir allí), en metros. */
  | { t: 'objeto'; id: string }
  | { t: 'ir'; x: number; z: number };

export interface EstadoMovil {
  fase: 'lobby' | 'juego' | 'victoria';
  sala: Color;
  salaNombre: string;
  color: string;
  fichas: Color[];
  cerca?: { nombre: string; tipo: TipoObjeto; resoluble: boolean };
  mensaje: string;
  /** Acertijo abierto en el móvil de la protagonista (la tele también lo enseña). */
  abierto?: { id: string; nombre: string; panel: Panel; resuelto: boolean; secuencia?: number[] };
  /** Pista general de la tele, si llevan un rato sin avanzar. */
  pista?: string;
  /** Para el mini mapa de la protagonista: posiciones (m) y lo que cambia del suelo. */
  mapa?: {
    m: [number, number];
    l: [number, number];
    resueltos: string[];
    /** Objetos que María alcanza ahora (se pueden usar con un toque). */
    cercanos: string[];
    /** Casillas de la alfombra, si está levantada. */
    alfombra?: Color[];
    pisadas?: string[];
    /** Columna verde de cada fila del camino, si ya está el puente. */
    camino?: number[];
  };
  /** Las pistas repartidas que le tocan a este móvil (cada uno recibe las suyas). */
  misPistas?: string[];
}

export type MensajeTele = { t: 'estado'; e: EstadoMovil };
