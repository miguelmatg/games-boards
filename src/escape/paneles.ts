import { AGUA, CARA_DADO, ORDEN_PARCHIS, COLOR_HEX, CASAS_TABLERO, SIMBOLOS, type AccionPanel, type Panel, type PistaOculta } from './acertijos.ts';
import { icono } from '../sesion/iconos.ts';
import { COLORES, type Color } from './tipos.ts';

// El panel de cada acertijo en HTML. El mismo dibujo sirve para el móvil de la protagonista
// (que lo toca) y para la tele (que lo enseña a todos). Cada cosa que se puede tocar lleva su
// acción en data-ac. No se explica qué hay que hacer: se ve y se descubre.

const CARAS = CARA_DADO;

/** Los símbolos de los dados, en el mismo orden que SIMBOLOS. */
const DIBUJO_SIMBOLO = ['luna', 'estrella', 'sol', 'trebol', 'corazon', 'robot'];
const simbolo = (i: number) => icono(`assets/escape/icono-${DIBUJO_SIMBOLO[i]}.webp`, SIMBOLOS[i]);
const ficha = (c: Color) => icono(`assets/escape/ficha-${c}.webp`, c);

const ac = (a: AccionPanel) => `data-ac='${JSON.stringify(a)}'`;

/** El parchís del juego en pequeño: sus colores en las esquinas y ↻ (el sentido de las agujas del reloj). */
export function htmlOrdenParchis() {
  const [a, b, c, d] = ORDEN_PARCHIS.map((x) => COLOR_HEX[x]);
  return `<div class="ordenParchis" title="Así van los colores del parchís"><i style="--c:${a}"></i><i style="--c:${b}"></i>` +
    `<i style="--c:${d}"></i><i style="--c:${c}"></i><b>↻</b></div>`;
}

export function htmlPanel(p: Panel, op: { resuelto: boolean; fichas: Color[]; secuencia?: number[] }): string {
  switch (p.tipo) {
    case 'candado':
      return `<div class="candado">${p.ruedas.map((v, i) =>
        `<div class="rueda"><button ${ac({ a: 'rueda', i, d: 1 })}>▲</button><b>${v}</b><button ${ac({ a: 'rueda', i, d: -1 })}>▼</button></div>`).join('')}</div>`;
    case 'orden':
      return `${p.leyenda ? htmlOrdenParchis() : ''}${p.pregunta ? `<p class="pregunta">${p.pregunta}</p>` : ''}<div class="rejilla" style="--cols:${p.cols}">${p.piezas.map((x, i) =>
        `<button class="pieza${p.sel === i ? ' sel' : ''}" style="--c:${x.color ?? '#555'}" ${ac({ a: 'tocar', i })}>` +
        `<b>${x.txt}</b>${x.sub ? `<small>${x.sub}</small>` : ''}</button>`).join('')}</div>`;
    case 'dados':
      return `<div class="dados">${p.caras.map((c, i) =>
        `<button class="dado" ${ac({ a: 'tocar', i })}>${simbolo(c)}</button>`).join('')}</div>`;
    case 'rascar':
      // Un parchís con la esquina de abajo a la derecha tapada de negro. En el móvil la tapa es un
      // lienzo que se rasca con el dedo. Rejilla por filas: ↖ ↗ / ↙ (↘ tapada), en el orden del parchís.
      return `<div class="rascar"><i style="--c:${COLOR_HEX[ORDEN_PARCHIS[0]]}"></i><i style="--c:${COLOR_HEX[ORDEN_PARCHIS[1]]}"></i>` +
        `<i style="--c:${COLOR_HEX[ORDEN_PARCHIS[3]]}"></i><i class="esquina"><span>${(op.secuencia ?? []).join(' ')}</span>` +
        `${p.rascado ? '' : '<span class="tapa"></span>'}</i></div>`;
    case 'secuencia':
      return `<div class="entrada">${p.entrada.map((n) => CARAS[n - 1]).join(' ') || '·'}</div>` +
        `<div class="dados seis">${[1, 2, 3, 4, 5, 6].map((n) => `<button class="dado" ${ac({ a: 'numero', n })}>${CARAS[n - 1]}</button>`).join('')}</div>`;
    case 'ver':
      return `<div class="ver${p.marco ? ' marcos' : ''}${p.dado ? ' grande' : ''}">${p.piezas.map((x) => `<span>${x.txt}</span>`).join('')}</div>`;
    case 'huecos': {
      // Un trozo del camino del parchís: casillas en fila, hacia la flecha. Debajo, las cuatro fichas
      // (una sobra). Se toca una ficha y luego su casilla.
      const puestas = new Set(p.huecos.filter(Boolean));
      return `<div class="huecos">${p.huecos.map((f, i) =>
          `<button class="hueco" ${ac({ a: 'tocar', i })}><small>${i + 1}</small>${f ? `<span class="ficha">${ficha(f)}</span>` : ''}</button>`).join('')}` +
        `<b class="flecha">➜</b></div>` +
        `<div class="fichasMano">${ORDEN_PARCHIS.filter((c) => !puestas.has(c)).map((c) =>
          `<button class="ficha${p.sel === c ? ' sel' : ''}" ${ac({ a: 'ficha', c })}>${ficha(c)}</button>`).join('')}</div>`;
    }
    case 'tablero': {
      // Las casas van en el sentido del reloj y la rejilla, por filas: abajo, primero la izquierda.
      const puestas = new Set(p.casas.filter(Boolean));
      return `<div class="tablero">${[0, 1, 3, 2].map((i) => {
          const c = CASAS_TABLERO[i], f = p.casas[i];
          return `<button class="casa" style="--c:${COLOR_HEX[c]}" ${ac({ a: 'tocar', i })}>${f ? `<span class="ficha">${ficha(f)}</span>` : ''}</button>`;
        }).join('')}<div class="centro">🏁</div></div>` +
        `<div class="fichasMano">${COLORES.filter((c) => op.fichas.includes(c) && !puestas.has(c)).map((c) =>
          `<button class="ficha${p.sel === c ? ' sel' : ''}" ${ac({ a: 'ficha', c })}>${ficha(c)}</button>`).join('')}</div>`;
    }
  }
}

/**
 * Lo que le llega a un ayudante al encontrar un objeto oculto: una imagen animada, sin texto.
 * Las animaciones son de CSS (estilos.css, «Objetos ocultos»).
 */
export function htmlOculta(o: PistaOculta): string {
  switch (o.k) {
    case 'reloj':
      return `<div class="oc-reloj${o.sentido === -1 ? ' alreves' : ''}"><i class="hora"></i><i class="min"></i></div>`;
    case 'tachado':
      return `<div class="oc-tachado"><span>${o.txt}</span></div>`;
    case 'volcado':
      return `<div class="oc-volcado${o.abajo ? ' abajo' : ''}"><span>🎲</span><b>${o.abajo ? '⬇️' : '⬆️'}</b></div>`;
    case 'espejo': {
      const caras = o.desc ? [...CARA_DADO].reverse() : CARA_DADO;
      return `<div class="oc-espejo">${caras.map((c, i) => `<span style="--i:${i}">${c}</span>`).join('')}</div>`;
    }
    case 'simbolo':
      return `<div class="oc-simbolo"><span>${simbolo(SIMBOLOS.indexOf(o.txt))}</span></div>`;
    case 'arriba':
      return `<div class="oc-arriba"><i style="--c:${o.color}"></i><i></i><i></i><i></i></div>`;
    case 'huellas': {
      // Mapa del agua visto desde arriba (el fondo arriba, delante abajo), con las orillas: por
      // dónde se entra a la izquierda y la puerta a la derecha.
      const ini = o.camino[0], fin = o.camino[o.camino.length - 1];
      const filas = [...Array(AGUA.carriles).keys()].reverse().map((f) => [
        `<i class="orilla">${f === ini.f ? '➡️' : ''}</i>`,
        ...[...Array(AGUA.columnas).keys()].map((c) =>
          `<i>${o.camino.some((k) => k.c === c && k.f === f) ? '👣' : ''}</i>`),
        `<i class="orilla">${f === fin.f ? '🚪' : ''}</i>`,
      ].join(''));
      return `<div class="oc-huellas" style="--cols:${AGUA.columnas + 2}">${filas.join('')}</div>`;
    }
    case 'empezar':
      return `<div class="oc-empezar"><span style="--c:${o.color}">🪣</span><b style="--c:${o.color}"></b></div>`;
    case 'escalera':
      return `<div class="oc-escalera${o.sube ? '' : ' baja'}"><span>🪜</span><b>${o.sube ? '⚂ ➜ ⚃' : '⚃ ➜ ⚂'}</b></div>`;
  }
}
