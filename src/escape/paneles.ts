import { COLOR_HEX, ICONO, CASAS_TABLERO, type AccionPanel, type Panel } from './acertijos.ts';
import { COLORES, type Color } from './tipos.ts';

// El panel de cada acertijo en HTML. El mismo dibujo sirve para el móvil de la protagonista
// (que lo toca) y para la tele (que lo enseña a todos). Cada cosa que se puede tocar lleva su
// acción en data-ac.

const CARAS = ['⚀', '⚁', '⚂', '⚃', '⚄', ICONO];

const ac = (a: AccionPanel) => `data-ac='${JSON.stringify(a)}'`;

export function htmlPanel(p: Panel, op: { resuelto: boolean; fichas: Color[]; secuencia?: number[] }): string {
  switch (p.tipo) {
    case 'candado':
      return `<p class="pregunta">Gira las ruedas del candado</p><div class="candado">${p.ruedas.map((v, i) =>
        `<div class="rueda"><button ${ac({ a: 'rueda', i, d: 1 })}>▲</button><b>${v}</b><button ${ac({ a: 'rueda', i, d: -1 })}>▼</button></div>`).join('')}</div>`;
    case 'orden':
      return `<p class="pregunta">${p.pregunta}</p><div class="rejilla" style="--cols:${p.cols}">${p.piezas.map((x, i) =>
        `<button class="pieza${p.sel === i ? ' sel' : ''}" style="--c:${x.color ?? '#555'}" ${ac({ a: 'tocar', i })}>` +
        `<b>${x.txt}</b>${x.sub ? `<small>${x.sub}</small>` : ''}</button>`).join('')}</div>`;
    case 'dados':
      return `<p class="pregunta">Toca un dado para girarlo hasta ver ${ICONO} en los cuatro</p><div class="dados">${p.caras.map((c, i) =>
        `<button class="dado${c === 5 ? ' bien' : ''}" ${ac({ a: 'tocar', i })}>${CARAS[c]}</button>`).join('')}</div>`;
    case 'rascar':
      // Un parchís con la esquina de abajo a la derecha tapada de negro. En el móvil la tapa es un
      // lienzo que se rasca con el dedo.
      return `<p class="pregunta">${p.rascado ? 'Debajo de lo negro había unos números' : 'Rasca con el dedo la esquina negra'}</p>` +
        `<div class="rascar"><i style="--c:${COLOR_HEX.amarilla}"></i><i style="--c:${COLOR_HEX.azul}"></i>` +
        `<i style="--c:${COLOR_HEX.verde}"></i><i class="esquina"><span>${(op.secuencia ?? []).join(' · ')}</span>` +
        `${p.rascado ? '' : '<span class="tapa"></span>'}</i></div>`;
    case 'secuencia':
      return `<p class="pregunta">Gira el dado de la caja fuerte</p><div class="entrada">${p.entrada.map((n) => CARAS[n - 1]).join(' ') || '·'}</div>` +
        `<div class="dados seis">${[1, 2, 3, 4, 5, 6].map((n) => `<button class="dado" ${ac({ a: 'numero', n })}>${CARAS[n - 1]}</button>`).join('')}</div>`;
    case 'tablero': {
      const puestas = new Set(p.casas.filter(Boolean));
      return '<p class="pregunta">Toca una ficha y luego su casa</p>' +
        `<div class="tablero">${CASAS_TABLERO.map((c, i) => {
          const f = p.casas[i];
          return `<button class="casa" style="--c:${COLOR_HEX[c]}" ${ac({ a: 'tocar', i })}>${f ? `<span class="ficha" style="--c:${COLOR_HEX[f]}"></span>` : ''}</button>`;
        }).join('')}<div class="centro">🏁</div></div>` +
        `<div class="fichasMano">${COLORES.filter((c) => op.fichas.includes(c) && !puestas.has(c)).map((c) =>
          `<button class="ficha${p.sel === c ? ' sel' : ''}" style="--c:${COLOR_HEX[c]}" ${ac({ a: 'ficha', c })}></button>`).join('')}</div>`;
    }
  }
}
