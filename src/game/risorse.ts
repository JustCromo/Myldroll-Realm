import datiAvatar from '../assets/avatars/avatars.json' with { type: 'json' };
import { caricaAvatar, type DatiAvatar } from './avatar.ts';
import { nomeFile } from './fogli.ts';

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

/** Icona di un usabile, o null se non è (ancora) disegnata. */
export function urlOggetto(id: string): string | null {
  return immagini[`../assets/items/${nomeFile(id)}.png`] ?? null;
}

/** Immagine di una cartella del pacchetto (creature, draghi, reliquie, presagi, titoli, effetti, arena), o null se manca. */
export function urlPacchetto(cartella: string, id: string): string | null {
  return immagini[`../assets/${cartella}/${nomeFile(id)}.png`] ?? null;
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
