/**
 * Regole pure dei draghi: esito delle sfide, probabilità di riuscita e turni di comparsa.
 * Niente stato di partita qui: le usano il motore, i bot e la grafica.
 */
import type { CondizioneTiro, EsitoSfida, Regole, SfidaDrago } from './tipi.ts';

function rispetta(c: CondizioneTiro, tiro: number): boolean {
  if ('parita' in c) return c.parita === 'pari' ? tiro % 2 === 0 : tiro % 2 === 1;
  return tiro >= c.da && tiro <= c.a;
}

/**
 * Esito della sfida dopo i tiri fatti finora. Finisce appena l'esito è sicuro:
 * riuscita al primo momento utile, fallita quando non si può più riuscire.
 * `facce` è il risultato più alto possibile in un tiro (il dado più grande del gioco).
 */
export function esitoSfida(sfida: SfidaDrago, tiri: number[], totaleTiri: number, facce = 12): EsitoSfida {
  const rimasti = totaleTiri - tiri.length;
  switch (sfida.tipo) {
    case 'somma': {
      const somma = tiri.reduce((a, b) => a + b, 0);
      const minimo = somma + rimasti;
      const massimo = somma + rimasti * facce;
      if (minimo >= sfida.min && massimo <= sfida.max) return 'riuscita';
      if (massimo < sfida.min || minimo > sfida.max) return 'fallita';
      return rimasti <= 0 ? 'fallita' : 'inCorso';
    }
    case 'coppia':
    case 'vicini': {
      for (let i = 1; i < tiri.length; i++) {
        const a = tiri[i - 1]!;
        const b = tiri[i]!;
        const ok = sfida.tipo === 'coppia' ? rispetta(sfida.primo, a) && rispetta(sfida.secondo, b) : Math.abs(a - b) <= sfida.differenza;
        if (ok) return 'riuscita';
      }
      return rimasti <= 0 ? 'fallita' : 'inCorso';
    }
    case 'almeno': {
      const fatti = tiri.filter((t) => t >= sfida.da && t <= sfida.a).length;
      if (fatti >= sfida.volte) return 'riuscita';
      return fatti + rimasti < sfida.volte ? 'fallita' : 'inCorso';
    }
  }
}

/** Probabilità esatta di riuscire la sfida tirando sempre lo stesso dado (di base il d12). */
export function probabilitaSfida(sfida: SfidaDrago, totaleTiri: number, tiri: number[] = [], facce = 12): number {
  const esito = esitoSfida(sfida, tiri, totaleTiri, facce);
  if (esito === 'riuscita') return 1;
  if (esito === 'fallita') return 0;
  let somma = 0;
  for (let f = 1; f <= facce; f++) somma += probabilitaSfida(sfida, totaleTiri, [...tiri, f], facce);
  return somma / facce;
}

/** Turni in cui compaiono i draghi, scalati sulla durata della partita (mai prima del turno 2). */
export function turniComparsa(regole: Regole, turniTotali: number): number[] {
  const d = regole.draghi;
  return d.comparsa
    .slice(0, d.perPartita)
    .map((t) => Math.max(2, Math.min(turniTotali, Math.round((t * turniTotali) / d.turniRiferimento))));
}
