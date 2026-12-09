import type { CondizioneTiro, DefinizioneCreatura, DefinizioneEvento, Effetto, EffettoReliquia, SfidaDrago } from '../engine/tipi.ts';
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
    case 'reliquia':
      return e.rara ? t.reliquiaRara : t.reliquia;
    case 'nulla':
      return t.nulla;
  }
}

/** Cosa fa una reliquia, in una frase. */
export function descriviReliquia(e: EffettoReliquia): string {
  const t = testi.effettiReliquia;
  switch (e.tipo) {
    case 'bonusTiro':
      return formatta(t.bonusTiro, { valore: e.valore, contesto: testi.contestiBonus[e.contesto] });
    case 'moneteSuTiro':
      return formatta(t.moneteSuTiro, e);
    case 'moneteNegozio':
      return formatta(t.moneteNegozio, e);
    case 'aggiustiExtra':
    case 'gloriaCreatura':
    case 'moneteCreatura':
    case 'moneteVia':
    case 'scontoNegozio':
    case 'scontoFuga':
      return formatta(t[e.tipo], { valore: e.valore });
    case 'ritiro':
      return formatta(t.ritiro, { volte: e.volte });
  }
}

/** Testo della sfida di un drago, es. "Nei prossimi 3 tiri: somma almeno 22". */
/** Testo della sfida; `breve` = senza la frase sui turni (es. "somma almeno 22"). */
export function descriviSfida(s: SfidaDrago, tiri: number, breve = false): string {
  const t = testi.sfide;
  const condizione = (c: CondizioneTiro) =>
    'parita' in c
      ? t[c.parita]
      : c.da === c.a
        ? String(c.da)
        : c.a >= 100
          ? formatta(t.oPiu, { da: c.da })
          : formatta(t.intervallo, { da: c.da, a: c.a });
  let testo: string;
  switch (s.tipo) {
    case 'somma':
      testo = s.max >= 100 * tiri ? formatta(t.sommaAlmeno, { min: s.min }) : formatta(t.sommaTra, { min: s.min, max: s.max });
      break;
    case 'coppia':
      testo = formatta(t.coppia, { primo: condizione(s.primo), secondo: condizione(s.secondo) });
      break;
    case 'vicini':
      testo = formatta(t.vicini, { differenza: s.differenza });
      break;
    case 'almeno':
      testo =
        s.volte === 1
          ? formatta(t.almeno, { condizione: condizione(s) })
          : formatta(t.almenoVolte, { volte: s.volte, condizione: condizione(s) });
      break;
  }
  return breve ? testo.charAt(0).toUpperCase() + testo.slice(1) : formatta(t.prefisso, { tiri, testo });
}

export function nomeDrago(id: string): string {
  return testi.draghi[id as keyof typeof testi.draghi]?.nome ?? id;
}

/** Nome senza "Drago del/della/di/dell'/d'": "Drago dell'Ombra" → "Ombra". */
export function nomeDragoBreve(id: string): string {
  return nomeDrago(id).replace(/^Drago (del |della |di |dell'|d')?/, '');
}

export function descriviReame(id: string): string {
  return testi.draghi[id as keyof typeof testi.draghi]?.reame ?? '';
}

export function nomeCreatura(id: string): string {
  return testi.nomiCreature[id as keyof typeof testi.nomiCreature] ?? id;
}

export function nomeReliquia(id: string): string {
  return testi.nomiReliquie[id as keyof typeof testi.nomiReliquie] ?? id;
}

/** Ricompensa di una creatura battuta (senza la reliquia, che è a parte), es. "+3 Gloria, +2 Monete". */
export function premioCreatura(c: DefinizioneCreatura): string {
  const premio: Effetto[] = [];
  if (c.gloria > 0) premio.push({ tipo: 'gloria', valore: c.gloria });
  if (c.monete > 0) premio.push({ tipo: 'monete', valore: c.monete });
  return descriviEffetti(premio.length > 0 ? premio : [{ tipo: 'nulla' }]);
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

export function nomePresagio(id: string): string {
  return testi.presagi[id as keyof typeof testi.presagi]?.nome ?? id;
}

export function descriviPresagio(id: string): string {
  return testi.presagi[id as keyof typeof testi.presagi]?.testo ?? '';
}

export function nomeTitolo(id: string): string {
  return testi.titoli[id as keyof typeof testi.titoli]?.nome ?? id;
}

export function descriviTitolo(id: string): string {
  return testi.titoli[id as keyof typeof testi.titoli]?.testo ?? '';
}
