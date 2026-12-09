/**
 * Stile dei testi del gioco: un solo posto per font e dimensioni.
 * Jersey 10 per tutti i testi, Silkscreen per le piccole etichette maiuscole (font OFL in assets/font).
 * Le dimensioni si danno "logiche" (come un sans-serif): Jersey è stretto e piccolo, quindi si ingrandisce.
 */
import type * as Phaser from 'phaser';
import { COLORE_TESTO } from './colori.ts';

export const FONT = '"Jersey 10", sans-serif';
export const FONT_ETICHETTA = 'Silkscreen, sans-serif';
/** Jersey 10 a parità di dimensione è più piccolo di un sans-serif: questo lo pareggia. */
export const SCALA_FONT = 1.4;

export interface OpzioniTesto {
  /** Contorno del colore indicato, per leggere il testo sopra la mappa. */
  bordo?: string;
  larghezza?: number;
  allinea?: 'left' | 'center' | 'right';
  interlinea?: number;
}

export function stile(dimensione: number, colore: string = COLORE_TESTO, o: OpzioniTesto = {}): Phaser.Types.GameObjects.Text.TextStyle {
  const px = Math.round(dimensione * SCALA_FONT);
  return {
    fontFamily: FONT,
    fontSize: `${px}px`,
    color: colore,
    ...(o.bordo ? { stroke: o.bordo, strokeThickness: px >= 30 ? 6 : 4 } : {}),
    ...(o.larghezza ? { wordWrap: { width: o.larghezza } } : {}),
    ...(o.allinea ? { align: o.allinea } : {}),
    ...(o.interlinea !== undefined ? { lineSpacing: o.interlinea } : {}),
  };
}

/** Piccola etichetta maiuscola (es. "IN CORSO", "OGGETTI"). */
export function stileEtichetta(dimensione: number, colore: string = COLORE_TESTO): Phaser.Types.GameObjects.Text.TextStyle {
  return { fontFamily: FONT_ETICHETTA, fontSize: `${dimensione}px`, color: colore };
}

/** Aspetta che i font siano pronti (Phaser disegna i testi subito: con un font non caricato userebbe il ripiego). */
export async function caricaFont(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  await Promise.all([document.fonts.load(`24px ${FONT}`), document.fonts.load(`12px ${FONT_ETICHETTA}`), document.fonts.load(`bold 12px ${FONT_ETICHETTA}`)]).catch(() => {});
}
