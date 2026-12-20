import type { AccionPanel, Panel, PistaOculta } from './acertijos.ts';
import type { Motor } from './motor.ts';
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

/** Imagen ya en perspectiva, con su sitio en el lienzo de 1920 × 1080. */
export interface DibujoFijo {
  src: string;
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

/** Imagen fija de un objeto (mueble, cofre…). Se pinta apoyada en el suelo, centrada. */
export interface ImagenObjeto {
  src: string;
  /** Ancho en metros; el alto sale de la proporción de la imagen. */
  ancho: number;
  /** Dibujo que lo sustituye al resolverlo (el cofre, ya abierto). */
  resuelto?: ImagenObjeto;
}

export type TipoObjeto =
  /** Un acertijo. De momento se da por resuelto con el botón de prueba. */
  | 'acertijo'
  /** Una pista: al usarla muestra su texto. */
  | 'pista'
  /** Mueble o decorado sin interacción. */
  | 'decorado'
  /**
   * Parece decorado, pero al tocarlo le llega a un ayudante una pista con imágenes (o a la
   * protagonista, si juega sola). Lo que significa cada uno está en acertijos.ts (pistaOculta).
   */
  | 'oculto'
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
  /** Dibujo ya en perspectiva (alfombra, tablero, escalera apoyada…): dónde va en el lienzo de 1920 × 1080. */
  enSuelo?: DibujoFijo;
  /** Puerta encajada en la pared, también en perspectiva: con candado y abierta. */
  enPared?: { cerrada: DibujoFijo; abierta: DibujoFijo };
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

export const DIRECCIONES: Direccion[] = ['arriba', 'abajo', 'izquierda', 'derecha'];
/**
 * Mientras se arrastra el joystick, el móvil repite la dirección cada tanto; si la tele deja de
 * oírla (se ha perdido el «suelta» o la red va a tirones), María se para sola.
 */
export const REPITE_MOVER_MS = 150, SIN_MOVER_MS = 500;

export type MensajeMovil =
  | { t: 'mover'; x: number; y: number }
  | { t: 'usar' }
  /** Un paso de la cruceta, en el agua de la habitación verde. */
  | { t: 'paso'; d: Direccion }
  | { t: 'resolver' }
  /** La protagonista toca el panel del acertijo abierto. */
  | { t: 'panel'; ac: AccionPanel }
  | { t: 'cerrar' }
  /** Solo el máster. */
  | { t: 'master'; a: AccionMaster };

/** Lo que puede hacer el máster desde su panel. */
export type AccionMaster =
  /** Enseñar una pista o un mensaje: en la tele, en el móvil de un jugador o en el de todos los ayudantes. */
  | { a: 'pista'; texto: string; para: 'tele' | 'ayudantes' | string }
  | { a: 'quitarPista' }
  | { a: 'resolver'; id: string }
  | { a: 'sala'; c: Color }
  | { a: 'reiniciar' };

export type EstadoAdmin = ReturnType<Motor['admin']> & { jugadores: { id: string; nombre: string; rol: string | null }[] };

export interface EstadoMovil {
  fase: 'lobby' | 'juego' | 'victoria';
  sala: Color;
  salaNombre: string;
  color: string;
  fichas: Color[];
  /**
   * Hay un acertijo sin resolver al alcance (solo para el botón de prueba). Nada más: lo que hay
   * cerca no se dice, hay que tocarlo para descubrirlo.
   */
  resoluble?: boolean;
  mensaje: string;
  /** María está en el agua: el mando cambia el joystick por la cruceta. */
  cruceta?: boolean;
  /** Acertijo abierto en el móvil de la protagonista (la tele también lo enseña). */
  abierto?: { id: string; nombre: string; panel: Panel; resuelto: boolean; secuencia?: number[] };
  /** Pista general de la tele, si llevan un rato sin avanzar. */
  pista?: string;
  /** Las pistas que el máster ha mandado a este móvil (la más nueva primero). */
  misPistas?: string[];
  /** Los objetos ocultos de la sala que le han tocado a este móvil (el más nuevo primero). */
  ocultos?: { id: string; nombre: string; pista: PistaOculta }[];
}

export type MensajeTele = { t: 'estado'; e: EstadoMovil } | { t: 'admin'; a: EstadoAdmin };
