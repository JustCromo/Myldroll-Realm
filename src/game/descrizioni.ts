import type { DefinizioneEvento, Effetto } from '../engine/tipi.ts';
import { formatta, testi } from '../i18n/testi.ts';

/** Testo breve di un effetto, es. "+2 Monete" o "indietro di 3". */
export function descriviEffetto(e: Effetto): string {
  const t = testi.effetti;
  switch (e.tipo) {
    case 'monete':
      return formatta(e.valore >= 0 ? t.monetePiu : t.moneteMeno, { n: Math.abs(e.valore) });
    case 'gloria':
      return formatta(e.valore >= 0 ? t.gloriaPiu : t.gloriaMeno, { n: Math.abs(e.valore) });
    case 'avanza':
      return formatta(t.avanza, { n: e.passi });
    case 'indietreggia':
      return formatta(t.indietreggia, { n: e.passi });
    case 'saltaTurno':
      return t.saltaTurno;
    case 'usabile':
      return formatta(t.usabile, { rarita: testi.rarita[e.rarita] });
    case 'statistica':
      return formatta(e.valore >= 0 ? t.statisticaPiu : t.statisticaMeno, {
        n: Math.abs(e.valore),
        statistica: testi.statistiche[e.statistica],
      });
    case 'nulla':
      return t.nulla;
  }
}

export function descriviEffetti(effetti: Effetto[]): string {
  return effetti.map(descriviEffetto).join(testi.effetti.separatore);
}

/** Testi già pronti per mostrare un evento e le sue due scelte. */
export function testiEvento(evento: DefinizioneEvento): {
  titolo: string;
  testo: string;
  sicura: string;
  rischiosa: string;
} {
  const t = testi.eventi[evento.id as keyof typeof testi.eventi];
  const r = evento.rischiosa;
  const prova = r.statistica
    ? formatta(testi.evento.prova, { statistica: testi.statistiche[r.statistica], soglia: r.soglia })
    : formatta(testi.evento.provaSemplice, { soglia: r.soglia });
  return {
    titolo: t?.titolo ?? evento.id,
    testo: t?.testo ?? '',
    sicura: `${t?.sicura ?? ''} (${descriviEffetti(evento.sicura)})`,
    rischiosa: [
      `${t?.rischiosa ?? ''} (${prova})`,
      formatta(testi.evento.seRiesci, { effetti: descriviEffetti(r.successo) }),
      formatta(testi.evento.seFallisci, { effetti: descriviEffetti(r.fallimento) }),
    ].join('\n'),
  };
}

export function descrizioneUsabile(id: string): string {
  return testi.descrizioniUsabili[id as keyof typeof testi.descrizioniUsabili] ?? '';
}

export function nomeUsabile(id: string): string {
  return testi.usabili[id as keyof typeof testi.usabili] ?? id;
}
