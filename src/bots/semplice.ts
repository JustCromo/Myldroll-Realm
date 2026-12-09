import type { Azione, StatoPartita } from '../engine/tipi.ts';

/**
 * Bot di prova: tira quando tocca a lui e ai bivi alterna le strade in base al turno.
 * Usa le stesse azioni dei giocatori. Restituisce null se non tocca a un bot.
 */
export function azioneBotSemplice(stato: StatoPartita): Azione | null {
  if (stato.fase.tipo === 'finita') return null;
  const giocatore = stato.giocatori[stato.indiceGiocatore];
  if (!giocatore) return null;
  if (stato.fase.tipo === 'attesaTiro') return { tipo: 'tira', giocatore: giocatore.id };
  const opzioni = stato.fase.opzioni;
  const verso = opzioni[(stato.turno + stato.indiceGiocatore) % opzioni.length]!;
  return { tipo: 'scegliBivio', giocatore: giocatore.id, verso };
}
