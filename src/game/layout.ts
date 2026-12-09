export interface Punto {
  x: number;
  y: number;
}

/** Spostamento fisso della pedina rispetto al centro della casella, così 4 pedine non si coprono. */
export function scostamentoPedina(indiceGiocatore: number, distanza: number): Punto {
  const angoli = [-135, -45, 135, 45];
  const gradi = angoli[((indiceGiocatore % 4) + 4) % 4]!;
  const rad = (gradi * Math.PI) / 180;
  return { x: Math.round(Math.cos(rad) * distanza * 100) / 100, y: Math.round(Math.sin(rad) * distanza * 100) / 100 };
}
