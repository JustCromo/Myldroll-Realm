import datiAvatar from '../assets/avatars/avatars.json' with { type: 'json' };
import { caricaAvatar, type DatiAvatar } from './avatar.ts';

/**
 * Indirizzi delle immagini, preparati da Vite al momento della build
 * (con il codice di versione nel nome del file, così il browser non usa copie vecchie).
 */
const immagini = import.meta.glob<string>('../assets/**/*.png', { eager: true, query: '?url', import: 'default' });

function indirizzo(percorso: string): string {
  const url = immagini[`../assets/${percorso}`];
  if (!url) throw new Error(`immagine mancante: ${percorso}`);
  return url;
}

export const AVATAR: DatiAvatar = caricaAvatar(datiAvatar);

export const urlAvatar = (nome: string) => indirizzo(`avatars/${nome}.png`);
export const urlCasella = (tipo: string) => indirizzo(`tiles/${tipo}.png`);
export const urlIcona = (nome: string) => indirizzo(`ui/${nome}.png`);

/** Tipi di casella che hanno già il loro disegno pixel; gli altri si disegnano con forme semplici. */
export const CASELLE_DISEGNATE = ['normale', 'fortuna', 'sfortuna', 'evento', 'negozio', 'creatura', 'santuario'] as const;
