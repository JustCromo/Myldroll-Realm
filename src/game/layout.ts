import type { Mappa } from '../engine/tipi.ts';

export interface Riquadro {
  x: number;
  y: number;
  larghezza: number;
  altezza: number;
}

export interface Punto {
  x: number;
  y: number;
}

/**
 * Scala e centra le coordinate della mappa dentro il riquadro, mantenendo le proporzioni.
 * Restituisce la posizione a schermo di ogni casella.
 */
export function adattaMappa(mappa: Mappa, riquadro: Riquadro, margine: number): Map<string, Punto> {
  const caselle = Object.values(mappa.caselle);
  const xs = caselle.map((c) => c.x);
  const ys = caselle.map((c) => c.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const largMappa = Math.max(...xs) - minX;
  const altMappa = Math.max(...ys) - minY;

  const largUtile = Math.max(0, riquadro.larghezza - 2 * margine);
  const altUtile = Math.max(0, riquadro.altezza - 2 * margine);
  const scale = [largMappa > 0 ? largUtile / largMappa : Infinity, altMappa > 0 ? altUtile / altMappa : Infinity];
  const scala = Math.min(...scale) === Infinity ? 1 : Math.min(...scale);

  const offX = riquadro.x + (riquadro.larghezza - largMappa * scala) / 2;
  const offY = riquadro.y + (riquadro.altezza - altMappa * scala) / 2;

  const posizioni = new Map<string, Punto>();
  for (const c of caselle) {
    posizioni.set(c.id, { x: offX + (c.x - minX) * scala, y: offY + (c.y - minY) * scala });
  }
  return posizioni;
}

/** Spostamento fisso della pedina rispetto al centro della casella, così 4 pedine non si coprono. */
export function scostamentoPedina(indiceGiocatore: number, distanza: number): Punto {
  const angoli = [-135, -45, 135, 45];
  const gradi = angoli[((indiceGiocatore % 4) + 4) % 4]!;
  const rad = (gradi * Math.PI) / 180;
  return { x: Math.round(Math.cos(rad) * distanza * 100) / 100, y: Math.round(Math.sin(rad) * distanza * 100) / 100 };
}
