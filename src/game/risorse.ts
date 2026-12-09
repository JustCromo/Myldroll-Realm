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
export const urlStruttura = (nome: string) => indirizzo(`map/strutture/${nome}.png`);
export const urlDecorazione = (nome: string) => indirizzo(`map/decorazioni/${nome}.png`);
export const urlTerreno = (area: string, variante: number) => indirizzo(`map/terreni/${area}_${variante}.png`);

/** Nome del file di un usabile: gli id sono camelCase, i file snake_case (dadoDoppio → dado_doppio). */
export function fileOggetto(id: string): string {
  return id.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);
}

/** Icona di un usabile, o null se non è (ancora) disegnata. */
export function urlOggetto(id: string): string | null {
  return immagini[`../assets/items/${fileOggetto(id)}.png`] ?? null;
}

/** Tipi di casella che hanno il loro disegno pixel (ora tutti); gli altri si disegnano con forme semplici. */
export const CASELLE_DISEGNATE = [
  'normale',
  'fortuna',
  'sfortuna',
  'evento',
  'negozio',
  'creatura',
  'santuario',
  'leva',
  'portale',
  'bivio',
  'via',
] as const;
