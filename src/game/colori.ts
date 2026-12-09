import type { Area, TipoCasella } from '../engine/tipi.ts';

/**
 * Colori PROVVISORI della grafica di prova. La palette definitiva si sceglie
 * con Ivan, con un'anteprima, nella tappa 9.
 */
export const COLORE_SFONDO = 0x1f2b33;
export const COLORE_PANNELLO = 0x16202a;
export const COLORE_STRADA = 0x5d7182;
export const COLORE_TESTO = '#f2efe6';
export const COLORE_TESTO_SPENTO = '#8c9aa5';
export const COLORE_EVIDENZA = '#ffd75e';
export const COLORE_EVIDENZA_NUM = 0xffd75e;

export const COLORI_CASELLA: Record<TipoCasella, number> = {
  normale: 0xd9d3c4,
  fortuna: 0x7fc97f,
  sfortuna: 0xd9534f,
  evento: 0x9b7fd1,
  creatura: 0xb5651d,
  negozio: 0xf0c040,
  bivio: 0xffffff,
  leva: 0x7d8790,
  portale: 0x3fb6d0,
  santuario: 0xe377c2,
  via: 0xffd700,
};

export const COLORI_AREA: Record<Area, number> = {
  bosco: 0x4caf50,
  paludi: 0x6b8e23,
  gole: 0xa0522d,
  cascate: 0x2196f3,
  rovine: 0x9e9e9e,
};

export const COLORI_GIOCATORI = [0xe63946, 0x3a86ff, 0x2ec4b6, 0xff9f1c] as const;

export function coloreGiocatore(indice: number): number {
  return COLORI_GIOCATORI[indice % COLORI_GIOCATORI.length]!;
}
