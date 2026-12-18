import type { JuegoTele, JugadorTele, Sesion } from '../sesion/tele.ts';
import { dibujar, precargar } from './dibujo.ts';
import { Motor, type Entra } from './motor.ts';
import { MAX_MUNECOS, NIVELES, OTROS } from './niveles.ts';
import { ECO_MAL, REPITE_DIR_MS, type EstadoJuntos, type MensajeMovil, type MensajeTele } from './tipos.ts';

// «Juntos hasta la puerta» en la tele. La protagonista mueve a María, el primer ayudante a
// Lucas y cada uno de los demás una ficha de parchís de su color. Si la protagonista juega sola,
// mueve a María o a Lucas y cambia de uno a otro desde el móvil.

const $ = (id: string) => document.getElementById(id)!;

export function crearJuntosTele(sesion: Sesion): JuegoTele {
  const lienzo = $('lienzo') as HTMLCanvasElement;
  let m = new Motor();
  let activo = false, avisado = false, pintura = 0, envio = 0;
  /** Si juega sola: a quién mueve ahora la protagonista. */
  let sel: 'maria' | 'lucas' = 'maria';
  /** Lo que mantiene pulsado cada jugador y hasta cuándo vale (si el móvil calla, se para). */
  const dirs = new Map<string, { d: -1 | 0 | 1; hasta: number }>();
  /** Orden de llegada de los ayudantes: el primero que está lleva a Lucas. Y el aspecto de los demás. */
  const llegada: string[] = [];
  const aspectos = new Map<string, number>();
  let cambioDesde = 0;
  const ultimos = new Map<string, string>();
  /** Lo que mide cada móvil de su conexión con la tele, para avisar en la tele si va mal. */
  const redes = new Map<string, { ms: number; servidor: boolean; t: number }>();
  precargar();

  // Teclado para probar sin móviles: flechas y ↑ o espacio, María; A, D y W, Lucas; C cambia.
  const teclas = new Set<string>();
  addEventListener('keydown', (e) => {
    if (!activo || e.repeat) return;
    teclas.add(e.code);
    if (e.code === 'ArrowUp' || e.code === 'Space') m.saltar(soloAhora() ? sel : 'maria');
    if (e.code === 'KeyW') m.saltar('lucas');
    if (e.code === 'KeyC') cambiar();
    if (e.code === 'KeyR') m.reiniciar();
  });
  addEventListener('keyup', (e) => teclas.delete(e.code));
  addEventListener('blur', () => teclas.clear());

  const ayudantes = () => sesion.jugadores().filter((j) => j.rol === 'ayudante');
  const soloAhora = () => ayudantes().length === 0;
  const lucasDe = () => {
    const hay = new Set(ayudantes().map((j) => j.id));
    return llegada.find((id) => hay.has(id));
  };

  /** El muñeco que mueve cada jugador (undefined: ninguno, como el máster). */
  function claveDe(j: JugadorTele): string | undefined {
    if (j.rol === 'protagonista') return soloAhora() ? sel : 'maria';
    if (j.rol !== 'ayudante') return undefined;
    if (lucasDe() === j.id) return 'lucas';
    return m.muneco(j.id) ? j.id : undefined;
  }

  /**
   * Quién juega: María, Lucas (siempre: si no hay ayudantes lo mueve la protagonista) y un muñeco
   * por cada ayudante de más, hasta 6 en total. Los que pasen de 6 miran.
   */
  function verMunecos() {
    for (const j of ayudantes()) if (!llegada.includes(j.id)) llegada.push(j.id);
    const lucas = lucasDe();
    const lista: Entra[] = [{ clave: 'maria', nombre: 'María', tipo: 'maria' }, { clave: 'lucas', nombre: 'Lucas', tipo: 'lucas' }];
    const hay = new Set(ayudantes().map((j) => j.id));
    for (const id of llegada) {
      const j = ayudantes().find((x) => x.id === id);
      if (!j || id === lucas || lista.length >= MAX_MUNECOS) continue;
      let c = aspectos.get(id);
      if (c === undefined || [...aspectos].some(([otro, k]) => otro !== id && k === c && hay.has(otro) && llegada.indexOf(otro) < llegada.indexOf(id))) {
        const usados = new Set([...aspectos].filter(([otro]) => otro !== id && hay.has(otro)).map(([, k]) => k));
        c = OTROS.findIndex((_, k) => !usados.has(k));
        aspectos.set(id, c);
      }
      // Los ayudantes se llaman por número (el de su color), escrito encima en ese color.
      lista.push({ clave: id, nombre: `Ayudante ${c + 1}`, tipo: 'otro', aspecto: c });
    }
    // Si cambia cuántos son, el nivel empieza otra vez hecho para ellos, pero solo si el cambio
    // dura unos segundos: un móvil que pierde la red un momento no lo reinicia.
    if (Math.max(2, lista.length) !== m.hechoPara && m.fase === 'juego') {
      cambioDesde ||= performance.now();
      if (performance.now() - cambioDesde < 3000) return;
    }
    cambioDesde = 0;
    m.ponerMunecos(lista);
    // Si el que mueve la protagonista ya ha entrado por la puerta, pasa al otro.
    if (soloAhora() && m.muneco(sel)?.dentro) sel = sel === 'maria' ? 'lucas' : 'maria';
  }

  function cambiar() {
    if (!soloAhora()) return;
    const otro = sel === 'maria' ? 'lucas' : 'maria';
    if (m.muneco(otro)?.dentro) return;
    const antes = m.muneco(sel);
    if (antes) antes.dir = 0;
    sel = otro;
  }

  function estado(j: JugadorTele): EstadoJuntos {
    const clave = claveDe(j), mu = clave ? m.muneco(clave) : undefined;
    const otro = sel === 'maria' ? 'lucas' : 'maria';
    const color = !mu ? '#ffe66d' : mu.tipo === 'otro' ? OTROS[mu.aspecto]?.ropa ?? '#ffe66d' : mu.tipo === 'maria' ? '#ff8fc3' : '#7fd3ff';
    return {
      nivel: m.n + 1, niveles: NIVELES.length, nombreNivel: m.nivel.nombre,
      muneco: mu ? (mu.tipo === 'otro' ? `tu muñeco ${OTROS[mu.aspecto]?.nombre.toLowerCase() ?? ''}` : mu.nombre) : null,
      color,
      cambiarA: j.rol === 'protagonista' && soloAhora() && !m.muneco(otro)?.dentro ? m.muneco(otro)?.nombre ?? null : null,
      pista: m.pista(),
    };
  }

  function mandar(j: JugadorTele, forzar = false) {
    const e = estado(j), json = JSON.stringify(e);
    if (!forzar && ultimos.get(j.id) === json) return;
    ultimos.set(j.id, json);
    sesion.enviar(j, { t: 'estado', e } satisfies MensajeTele);
  }

  /** Los móviles con mala conexión ahora mismo: solo se ven en la tele cuando va mal. */
  function malaRed() {
    const ahora = performance.now();
    return sesion.jugadores().flatMap((j) => {
      const r = redes.get(j.id);
      return r && ahora - r.t < 3000 && r.ms >= ECO_MAL ? [`${j.nombre}: ${r.ms} ms${r.servidor ? ' (por internet)' : ''}`] : [];
    });
  }

  return {
    entrar() {
      activo = true;
      // Si se vuelve a esta batalla sin acabarla, se sigue donde se dejó.
      if (m.fase === 'victoria') m = new Motor();
      avisado = false;
      ultimos.clear();
      verMunecos();
    },
    salir() {
      activo = false;
      teclas.clear();
      dirs.clear();
    },
    alUnirse(j) {
      verMunecos();
      mandar(j, true);
    },
    recibir(j, dato) {
      const msg = dato as MensajeMovil, clave = claveDe(j);
      if (msg.t === 'dir') dirs.set(j.id, { d: Math.sign(Number(msg.d) || 0) as -1 | 0 | 1, hasta: performance.now() + REPITE_DIR_MS * 3 });
      if (msg.t === 'saltar' && clave) m.saltar(clave);
      if (msg.t === 'eco') {
        sesion.enviar(j, { t: 'eco', n: Number(msg.n) } satisfies MensajeTele);
        if (Number.isFinite(msg.ms)) redes.set(j.id, { ms: Number(msg.ms), servidor: msg.servidor === true, t: performance.now() });
      }
      if (msg.t === 'cambiar' && j.rol === 'protagonista') { cambiar(); mandar(j); }
      if (msg.t === 'reiniciar' && (j.rol === 'protagonista' || j.rol === 'master')) m.reiniciar();
    },
    frame(dt) {
      // Lo que mantiene pulsado cada uno, en su muñeco; el teclado, en María y Lucas.
      const ahora = performance.now(), quiere = new Map<string, number>();
      for (const j of sesion.jugadores()) {
        const k = claveDe(j), d = dirs.get(j.id);
        if (k && d && ahora < d.hasta && d.d) quiere.set(k, d.d);
      }
      const tecla = (a: string, b: string) => (teclas.has(b) ? 1 : 0) - (teclas.has(a) ? 1 : 0);
      const flechas = tecla('ArrowLeft', 'ArrowRight'), ad = tecla('KeyA', 'KeyD');
      if (flechas) quiere.set(soloAhora() ? sel : 'maria', flechas);
      if (ad) quiere.set('lucas', ad);
      for (const mu of m.munecos) mu.dir = Math.sign(quiere.get(mu.clave) ?? 0) as -1 | 0 | 1;
      const nivel = m.n;
      m.solo = soloAhora();
      m.actualizar(dt);
      if (m.n !== nivel) { sel = 'maria'; verMunecos(); }
      // Se simula en cada fotograma pero se pinta como mucho a 30 por segundo.
      pintura += dt;
      if (pintura >= 1 / 31) { pintura = 0; dibujar(lienzo, m, soloAhora() ? sel : null, malaRed()); }
      // Al ganar, un momento de celebración y la tele pasa a la animación de fin de batalla.
      if (m.fase === 'victoria' && m.t > 2.6 && !avisado) { avisado = true; sesion.terminar(); }
      envio += dt;
      if (envio > 0.25) {
        envio = 0;
        verMunecos();
        for (const j of sesion.jugadores()) mandar(j);
      }
    },
  };
}
