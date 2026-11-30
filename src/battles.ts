// Fuente única de las direcciones de batalla. Van impresas en los QR del cómic:
// no se cambian nunca (ADR-0002 del proyecto 2026-Maria).

export const baseUrl = 'https://miguelmatg.github.io/games-boards/';

export interface Battle {
  /** Número de batalla, de 1 a 4. */
  id: number;
  /** Ruta relativa a la base, siempre `${id}/`. */
  path: string;
  /** Dirección completa que codifica el QR. */
  url: string;
  /** Página del cómic donde está el QR. */
  qrPage: number;
  /** Página del cómic donde se sigue leyendo. */
  continuePage: number;
}

const qrPages = [17, 22, 27, 32] as const;

export const battles: readonly Battle[] = qrPages.map((qrPage, index) => {
  const id = index + 1;
  const path = `${id}/`;
  return { id, path, url: baseUrl + path, qrPage, continuePage: qrPage + 1 };
});

export function findBattle(id: number): Battle | undefined {
  return battles.find((battle) => battle.id === id);
}
