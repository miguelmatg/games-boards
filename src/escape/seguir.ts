import type { Cuerpo } from './tipos.ts';

// Lucas sigue a la madre: no va a donde está ella, sino a donde estuvo hace `retardo` segundos,
// y su velocidad cambia como mucho `aceleracion` m/s² por segundo. Así arranca un poco tarde,
// acelera, frena al llegar y nunca se pega a ella al instante.

export interface ParamsSeguir {
  retardo: number;
  distancia: number;
  aceleracion: number;
  velMax: number;
}

interface Huella {
  t: number;
  x: number;
  z: number;
}

export class Seguidor {
  private rastro: Huella[] = [];
  private params: ParamsSeguir;

  constructor(params: ParamsSeguir) {
    this.params = params;
  }

  /** Borra el rastro (al cambiar de sala). */
  reiniciar() {
    this.rastro = [];
  }

  /** Punto del rastro de hace `retardo` segundos, interpolado. */
  private objetivo(ahora: number, lider: Cuerpo) {
    const t = ahora - this.params.retardo;
    const r = this.rastro;
    if (!r.length || r[0].t > t) return r[0] ?? lider;
    for (let i = r.length - 1; i > 0; i--) {
      if (r[i - 1].t <= t) {
        const a = r[i - 1], b = r[i], k = (t - a.t) / Math.max(1e-6, b.t - a.t);
        return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
      }
    }
    return r[0];
  }

  actualizar(dt: number, ahora: number, lider: Cuerpo, yo: Cuerpo) {
    const p = this.params;
    this.rastro.push({ t: ahora, x: lider.x, z: lider.z });
    while (this.rastro.length > 2 && this.rastro[1].t < ahora - p.retardo - 0.5) this.rastro.shift();

    const obj = this.objetivo(ahora, lider);
    const dLider = Math.hypot(lider.x - yo.x, lider.z - yo.z);
    const ox = obj.x - yo.x, oz = obj.z - yo.z, dObj = Math.hypot(ox, oz);

    // Velocidad deseada: hacia el rastro, más despacio al acercarse; parado si ya está cerca.
    let dvx = 0, dvz = 0;
    if (dLider > p.distancia && dObj > 0.05) {
      const rapidez = Math.min(p.velMax, (dLider - p.distancia) * 3 + 0.6);
      dvx = (ox / dObj) * rapidez;
      dvz = (oz / dObj) * rapidez;
    }
    acelerarHacia(yo, dvx, dvz, p.aceleracion, dt);
  }
}

/** Cambia la velocidad hacia la deseada sin pasar de `aceleracion` m/s². */
export function acelerarHacia(c: Cuerpo, dvx: number, dvz: number, aceleracion: number, dt: number) {
  const ax = dvx - c.vx, az = dvz - c.vz, d = Math.hypot(ax, az), max = aceleracion * dt;
  if (d > max) {
    c.vx += (ax / d) * max;
    c.vz += (az / d) * max;
  } else {
    c.vx = dvx;
    c.vz = dvz;
  }
}
