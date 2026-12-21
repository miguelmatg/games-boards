import type { AjustesSonido } from './sonidos.ts';

// Panel ⚙️ de ajustes, el mismo en la tele y en el móvil. En el móvil, el sonido de la tele solo
// lo tocan la protagonista y el máster; la vibración es de cada móvil.

export interface OpcionesPanel {
  /** Enseña los controles del sonido de la tele. */
  sonido: boolean;
  /** Enseña el ajuste de vibración (solo en el móvil). */
  vibracion?: { activa: boolean; cambiar: (v: boolean) => void };
  /** Enseña el ajuste de pantalla siempre encendida (solo en el móvil). */
  pantalla?: { activa: boolean; cambiar: (v: boolean) => void };
  /** Enseña el ajuste de los sonidos del juego en este móvil (solo en el móvil). */
  sonidosMovil?: { activa: boolean; cambiar: (v: boolean) => void };
  cambiar: (c: Partial<AjustesSonido>) => void;
  /** Pasa a la siguiente canción de la música de la tele. */
  siguiente?: () => void;
  /** Lleva la tele al menú principal (deja la batalla a medias; al volver, sigue donde estaba). */
  salirAlMenu?: () => void;
}

const pct = (v: number) => `${Math.round(v * 100)} %`;

/** Monta el panel en `caja` y devuelve cómo repintarlo cuando cambian los ajustes. */
export function montarPanelAjustes(caja: HTMLElement, op: OpcionesPanel) {
  caja.innerHTML = `
    <h2>⚙️ Ajustes</h2>
    <div class="aj-sonido">
      <label class="aj-rango">🎵 Música <output data-o="musica"></output>
        <input type="range" min="0" max="1" step="0.05" data-k="musica"></label>
      <label class="aj-rango">🎬 Animaciones y efectos <output data-o="efectos"></output>
        <input type="range" min="0" max="1" step="0.05" data-k="efectos"></label>
      <button class="aj-siguiente secundario">⏭ Siguiente canción</button>
      <label class="aj-si"><input type="checkbox" data-k="silencio"> 🔇 Silenciar la tele</label>
      <label class="aj-si"><input type="checkbox" data-k="leyendo"> 📖 Música mientras leéis el cómic</label>
    </div>
    <label class="aj-si aj-vibracion"><input type="checkbox" data-k="vibracion"> 📳 Vibración en este móvil</label>
    <label class="aj-si aj-pantalla"><input type="checkbox" data-k="pantalla"> 🔆 Que no se bloquee este móvil</label>
    <label class="aj-si aj-sonidosmovil"><input type="checkbox" data-k="sonidosMovil"> 🔔 Sonidos del juego en este móvil</label>
    <button class="aj-menu" hidden>🏠 Salir al menú principal</button>
    <button class="aj-cerrar">Cerrar</button>
    <small class="aj-version">Versión ${__VERSION__}</small>`;
  (caja.querySelector('.aj-sonido') as HTMLElement).hidden = !op.sonido;
  (caja.querySelector('.aj-vibracion') as HTMLElement).hidden = !op.vibracion;
  (caja.querySelector('.aj-sonidosmovil') as HTMLElement).hidden = !op.sonidosMovil;
  (caja.querySelector('.aj-pantalla') as HTMLElement).hidden = !op.pantalla;
  const campo = (k: string) => caja.querySelector<HTMLInputElement>(`input[data-k="${k}"]`)!;
  for (const k of ['musica', 'efectos'] as const) {
    campo(k).addEventListener('input', () => {
      caja.querySelector(`output[data-o="${k}"]`)!.textContent = pct(Number(campo(k).value));
      op.cambiar({ [k]: Number(campo(k).value) });
    });
  }
  for (const k of ['silencio', 'leyendo'] as const) campo(k).addEventListener('change', () => op.cambiar({ [k]: campo(k).checked }));
  if (op.vibracion) {
    const v = op.vibracion;
    campo('vibracion').checked = v.activa;
    campo('vibracion').addEventListener('change', () => v.cambiar(campo('vibracion').checked));
  }
  if (op.pantalla) {
    const v = op.pantalla;
    campo('pantalla').checked = v.activa;
    campo('pantalla').addEventListener('change', () => v.cambiar(campo('pantalla').checked));
  }
  caja.querySelector('.aj-siguiente')!.addEventListener('click', () => op.siguiente?.());
  if (op.sonidosMovil) {
    const v = op.sonidosMovil;
    campo('sonidosMovil').checked = v.activa;
    campo('sonidosMovil').addEventListener('change', () => v.cambiar(campo('sonidosMovil').checked));
  }
  caja.querySelector('.aj-cerrar')!.addEventListener('click', () => { caja.hidden = true; });
  const menu = caja.querySelector('.aj-menu') as HTMLElement;
  menu.addEventListener('click', () => { caja.hidden = true; op.salirAlMenu?.(); });

  return {
    pintar(a: AjustesSonido) {
      for (const k of ['musica', 'efectos'] as const) {
        // Mientras se arrastra, no se le cambia debajo del dedo.
        if (document.activeElement !== campo(k)) campo(k).value = String(a[k]);
        caja.querySelector(`output[data-o="${k}"]`)!.textContent = pct(a[k]);
      }
      campo('silencio').checked = a.silencio;
      campo('leyendo').checked = a.leyendo;
    },
    sonido(ver: boolean) { (caja.querySelector('.aj-sonido') as HTMLElement).hidden = !ver; },
    /** Enseña «Salir al menú principal» (si se pasó `salirAlMenu`). */
    menu(ver: boolean) { menu.hidden = !ver || !op.salirAlMenu; },
  };
}
