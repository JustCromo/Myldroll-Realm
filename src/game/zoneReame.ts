/**
 * Aspetto delle zone trasformate dal Drago del Reame: dentro ogni cerchio il terreno passa a una scala
 * di 4 toni del drago (secondo la luminosità, così rilievi e alberi restano leggibili), i contorni scuri
 * restano, il bordo sfuma col dithering e qualche motivo sparso (braci, fiori, cristalli…) dà carattere.
 * Lavora su RGBA puri, senza DOM: si prova coi test.
 */
import type { ZonaReame } from '../engine/tipi.ts';

type Rgb = readonly [number, number, number];

const esadecimale = (h: string): Rgb => [1, 3, 5].map((i) => Number.parseInt(h.slice(i, i + 2), 16)) as unknown as Rgb;

/** Scala dal tono più scuro al più chiaro, più il colore dei motivi. */
export const RAMPE: Record<string, { toni: [string, string, string, string]; accento: string }> = {
  fuoco: { toni: ['#2E2419', '#5A2E22', '#8A3B2A', '#C8553D'], accento: '#F3A03C' },
  marea: { toni: ['#2C4F63', '#3F7A92', '#5FA3B8', '#9CCBD6'], accento: '#FFF8E8' },
  tempesta: { toni: ['#3B4250', '#5C6577', '#8792A5', '#B8C0CC'], accento: '#FFF8E8' },
  pietra: { toni: ['#4A4038', '#6E655A', '#9A8F80', '#C2B8A8'], accento: '#4A3A2A' },
  gelo: { toni: ['#6F8FA6', '#A8C6D6', '#D6E8EE', '#FFFFFF'], accento: '#5FA3B8' },
  bosco: { toni: ['#2F5A2E', '#4C8040', '#6FAE52', '#A6D46E'], accento: '#E58FB0' },
  oro: { toni: ['#7A5A1E', '#B08428', '#E2B33C', '#F3D27A'], accento: '#FFF8E8' },
  ombra: { toni: ['#1E1A2A', '#2F2840', '#4A3F63', '#6A5C8A'], accento: '#8E7DB0' },
};

/** Contorni della palette: non si ricolorano. */
const CONTORNI = ['#4A3A2A', '#2E2419'].map(esadecimale);
const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
/** Larghezza del bordo sfumato, in pixel. */
export const BORDO = 10;

/** Toni RGB della scala di un drago (null se il drago non ne ha una). */
export function toniDrago(drago: string): Rgb[] | null {
  if (!Object.hasOwn(RAMPE, drago)) return null;
  return RAMPE[drago]!.toni.map(esadecimale);
}

/** True se il pixel (x, y) cambia: dentro il cerchio, e nel bordo solo dove il dithering lo vuole. */
export function dentroZona(x: number, y: number, z: ZonaReame): boolean {
  const d = Math.hypot(x - z.x, y - z.y);
  if (d > z.raggio) return false;
  if (d <= z.raggio - BORDO) return true;
  return ((z.raggio - d) / BORDO) * 16 > BAYER[y & 3]![x & 3]!;
}

/** Ricolora in place i pixel RGBA `dati` (larghezza × altezza) nelle zone, con lo stile del drago. */
export function trasformaZone(dati: Uint8ClampedArray, larghezza: number, altezza: number, zone: readonly ZonaReame[], drago: string, seme: number): void {
  const toni = toniDrago(drago);
  if (!toni) return;
  const accento = esadecimale(RAMPE[drago]!.accento);
  // Prima si ricolora l'unione delle zone (un pixel una volta sola, anche dove si sovrappongono)…
  const cambiati = new Uint8Array(larghezza * altezza);
  for (const z of zone) {
    const x0 = Math.max(0, Math.floor(z.x - z.raggio));
    const x1 = Math.min(larghezza - 1, Math.ceil(z.x + z.raggio));
    const y0 = Math.max(0, Math.floor(z.y - z.raggio));
    const y1 = Math.min(altezza - 1, Math.ceil(z.y + z.raggio));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const p = y * larghezza + x;
        if (cambiati[p] || !dentroZona(x, y, z)) continue;
        cambiati[p] = 1;
        const i = p * 4;
        if (dati[i + 3] === 0) continue;
        const r = dati[i]!;
        const g = dati[i + 1]!;
        const b = dati[i + 2]!;
        if (CONTORNI.some((c) => c[0] === r && c[1] === g && c[2] === b)) continue;
        const l = 0.3 * r + 0.59 * g + 0.11 * b;
        const t = toni[l < 70 ? 0 : l < 125 ? 1 : l < 180 ? 2 : 3]!;
        dati[i] = t[0];
        dati[i + 1] = t[1];
        dati[i + 2] = t[2];
      }
    }
  }
  // …poi i motivi.
  for (const z of zone) {
    // Motivi sparsi, sempre gli stessi a parità di seme.
    let stato = (seme ^ Math.imul(z.x | 0, 73856093) ^ Math.imul(z.y | 0, 19349663)) >>> 0;
    const caso = () => {
      stato = (Math.imul(stato, 1664525) + 1013904223) >>> 0;
      return stato / 2 ** 32;
    };
    const quanti = Math.floor((z.raggio * z.raggio) / 260);
    for (let n = 0; n < quanti; n++) {
      const a = caso() * 2 * Math.PI;
      const d = Math.sqrt(caso()) * Math.max(0, z.raggio - BORDO - 4);
      motivo(dati, larghezza, altezza, Math.floor(z.x + Math.cos(a) * d), Math.floor(z.y + Math.sin(a) * d), drago, toni, accento, caso);
    }
  }
}

function motivo(dati: Uint8ClampedArray, W: number, H: number, x: number, y: number, drago: string, toni: Rgb[], accento: Rgb, caso: () => number): void {
  const metti = (px: number, py: number, c: Rgb) => {
    if (px < 0 || py < 0 || px >= W || py >= H) return;
    const i = (py * W + px) * 4;
    if (dati[i + 3] === 0) return;
    dati[i] = c[0];
    dati[i + 1] = c[1];
    dati[i + 2] = c[2];
  };
  const croce = (centro: Rgb, bracci: Rgb) => {
    metti(x, y, centro);
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) metti(x + dx, y + dy, bracci);
  };
  switch (drago) {
    case 'fuoco':
      metti(x, y, accento);
      metti(x + 1, y, esadecimale('#E2B33C'));
      metti(x, y + 1, toni[3]!);
      break;
    case 'marea':
      for (let i = 0; i < 4; i++) metti(x + i, y + (i % 2), accento);
      break;
    case 'tempesta': {
      const lunga = 4 + Math.floor(caso() * 4);
      for (let i = 0; i < lunga; i++) metti(x + i, y, accento);
      break;
    }
    case 'pietra':
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) metti(x + dx, y + dy, toni[3]!);
      for (const [dx, dy] of [[2, 1], [0, 2], [1, 2]] as const) metti(x + dx, y + dy, CONTORNI[0]!);
      break;
    case 'gelo':
      croce(accento, toni[2]!);
      break;
    case 'bosco':
      croce(esadecimale('#E2B33C'), accento);
      break;
    case 'oro':
      croce(accento, toni[3]!);
      break;
    case 'ombra':
      metti(x, y, accento);
      metti(x + 2, y, accento);
      break;
  }
}
