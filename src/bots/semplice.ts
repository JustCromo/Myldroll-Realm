import type { Azione, StatoPartita } from '../engine/tipi.ts';

/**
 * Bot di prova. Usa le stesse azioni dei giocatori e non tocca il generatore della partita.
 * - tira quando tocca a lui;
 * - ai bivi alterna le strade in base al turno;
 * - negli eventi sceglie la strada rischiosa se ha almeno il 50% di riuscirci;
 * - usa i portali se può pagarli.
 * Restituisce null se non tocca a nessuno (partita finita).
 */
export function azioneBotSemplice(stato: StatoPartita): Azione | null {
  const fase = stato.fase;
  if (fase.tipo === 'finita') return null;
  const g = stato.giocatori[stato.indiceGiocatore];
  if (!g) return null;

  switch (fase.tipo) {
    case 'attesaTiro':
      return { tipo: 'tira', giocatore: g.id };
    case 'sceltaBivio': {
      const verso = fase.opzioni[(stato.turno + stato.indiceGiocatore) % fase.opzioni.length]!;
      return { tipo: 'scegliBivio', giocatore: g.id, verso };
    }
    case 'sceltaEvento': {
      const evento = stato.contenuti.eventi.find((e) => e.id === fase.evento);
      if (!evento) return { tipo: 'scegliEvento', giocatore: g.id, scelta: 'sicura' };
      const bonus = evento.rischiosa.statistica ? g[evento.rischiosa.statistica] : 0;
      return { tipo: 'scegliEvento', giocatore: g.id, scelta: probabilitaRiuscita(evento.rischiosa.soglia, bonus) >= 0.5 ? 'rischiosa' : 'sicura' };
    }
    case 'sceltaPortale':
      return { tipo: 'scegliPortale', giocatore: g.id, usa: g.monete >= fase.prezzo };
  }
}

/** Probabilità che d12 + bonus faccia almeno `soglia`. */
export function probabilitaRiuscita(soglia: number, bonus: number): number {
  const buoni = Array.from({ length: 12 }, (_, i) => i + 1).filter((d) => d + bonus >= soglia).length;
  return buoni / 12;
}
