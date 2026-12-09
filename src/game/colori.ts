import type { Area, TipoCasella } from '../engine/tipi.ts';

/**
 * Palette "Pergamena calda", scelta da Ivan (vedi documento di progettazione).
 * Sono gli stessi colori di tools/pixel/sprites.py: qui non se ne inventano di nuovi.
 */
export const PALETTE = {
  contorno: '#4A3A2A', // K
  contornoScuro: '#2E2419', // k
  crema: '#FFF8E8', // W
  pergamena: '#F3E6C8', // P
  sentiero: '#D2B07A', // p
  terra: '#8A6A42', // e
  gloria: '#E2B33C', // Y
  gloriaChiaro: '#F3D27A', // y
  bosco: '#6E9B5A',
  paludi: '#7C8F66',
  gole: '#B9784A',
  cascate: '#5FA3B8',
  rovine: '#8E7DB0',
  fortuna: '#7CB860',
  sfortuna: '#C8553D',
  evento: '#6C8FD4',
  pietra: '#9A8F80', // S
} as const;

/** "#RRGGBB" → numero, come lo vuole Phaser per le forme. */
export function numero(colore: string): number {
  return Number.parseInt(colore.slice(1), 16);
}

export const COLORE_SFONDO: string = PALETTE.pergamena;
export const COLORE_PANNELLO = numero(PALETTE.crema);
export const COLORE_TESTO: string = PALETTE.contorno;
export const COLORE_TESTO_SPENTO: string = PALETTE.terra;
export const COLORE_EVIDENZA: string = PALETTE.gloria;
export const COLORE_EVIDENZA_NUM = numero(PALETTE.evento);
export const COLORE_RIGA_ATTIVA = numero(PALETTE.gloriaChiaro);
export const COLORE_STRADA = numero(PALETTE.sentiero);
export const COLORE_BORDO = numero(PALETTE.contorno);

/** Colore di ogni tipo di casella: per la legenda e per le caselle ancora senza disegno. */
export const COLORI_CASELLA: Record<TipoCasella, number> = {
  normale: numero(PALETTE.sentiero),
  fortuna: numero(PALETTE.fortuna),
  sfortuna: numero(PALETTE.sfortuna),
  evento: numero(PALETTE.evento),
  creatura: numero(PALETTE.rovine),
  negozio: numero(PALETTE.gole),
  bivio: numero(PALETTE.crema),
  leva: numero(PALETTE.pietra),
  portale: numero(PALETTE.cascate),
  santuario: numero(PALETTE.cascate),
  via: numero(PALETTE.gloria),
};

export const COLORI_AREA: Record<Area, number> = {
  bosco: numero(PALETTE.bosco),
  paludi: numero(PALETTE.paludi),
  gole: numero(PALETTE.gole),
  cascate: numero(PALETTE.cascate),
  rovine: numero(PALETTE.rovine),
};

/** Colore di ogni drago (anelli dei Santuari, cartelli): solo colori della palette. */
export const COLORI_DRAGO: Record<string, string> = {
  fuoco: PALETTE.sfortuna,
  marea: PALETTE.evento,
  tempesta: PALETTE.terra,
  pietra: PALETTE.pietra,
  gelo: PALETTE.cascate,
  bosco: PALETTE.bosco,
  oro: PALETTE.gloria,
  ombra: PALETTE.rovine,
};

export function coloreDrago(id: string): string {
  return COLORI_DRAGO[id] ?? PALETTE.contorno;
}
