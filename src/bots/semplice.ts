import { arrivoConAggiusto, bonusCreatura, costoFuga, definizioneDrago, definizioneUsabile, ePrimo, prezzoPer, reameAttivo, sogliaCreatura } from '../engine/flusso.ts';
import { probabilitaSfida } from '../engine/draghi.ts';
import { trovaCasella } from '../engine/mappa.ts';
import type { Azione, Giocatore, StatoPartita, TipoCasella } from '../engine/tipi.ts';

/**
 * Bot di prova. Usa le stesse azioni dei giocatori e non tocca il generatore della partita.
 * - prima di tirare usa un usabile se gli conviene (Fulmine se non è primo, Trappola, Scambio
 *   con chi è più avanti, Portale tascabile) oppure un dado grande;
 * - con gli aggiusti punta alla casella migliore che può raggiungere;
 * - al negozio compra l'oggetto più caro che può pagare, tenendo da parte qualche Moneta;
 * - ai bivi alterna le strade; negli eventi rischia se ha almeno il 50%; usa i portali se può.
 * Restituisce null se non tocca a nessuno (partita finita).
 */
export function azioneBotSemplice(stato: StatoPartita): Azione | null {
  const fase = stato.fase;
  if (fase.tipo === 'finita') return null;
  const g = stato.giocatori[stato.indiceGiocatore];
  if (!g) return null;

  switch (fase.tipo) {
    case 'attesaTiro':
      return usabileUtile(stato, g) ?? { tipo: 'tira', giocatore: g.id };
    case 'sceltaAggiusto': {
      const { aggiusto, punteggio } = aggiustoMigliore(stato, g, fase.valore);
      // Se anche il migliore porta su una Sfortuna e può ritirare, ritira.
      if (punteggio < 0 && fase.ritiro) return { tipo: 'ritira', giocatore: g.id };
      return { tipo: 'muovi', giocatore: g.id, aggiusto };
    }
    case 'sceltaSantuario': {
      // Accetta la sfida più facile tra quelle possibili.
      const tiri = stato.contenuti.regole.draghi.tiriSfida;
      const migliore = [...fase.draghi].sort((a, b) => {
        const pa = probabilitaSfida(definizioneDrago(stato, a)!.sfida, tiri);
        const pb = probabilitaSfida(definizioneDrago(stato, b)!.sfida, tiri);
        return pb - pa;
      })[0];
      return { tipo: 'scegliSfida', giocatore: g.id, drago: migliore ?? null };
    }
    case 'sceltaStatistica': {
      const statistica = (['forza', 'fortuna', 'astuzia'] as const).reduce((a, b) => (g[b] < g[a] ? b : a));
      return { tipo: 'scegliStatistica', giocatore: g.id, statistica };
    }
    case 'negozio': {
      const scelta = fase.offerte
        .filter((id) => !fase.comprati.includes(id))
        .map((id) => ({ id, prezzo: prezzoPer(stato, g, id) ?? Infinity }))
        .filter((o) => o.prezzo <= g.monete && !(o.id === 'fulmine' && ePrimo(stato, g)))
        .sort((a, b) => b.prezzo - a.prezzo)[0];
      if (scelta && g.usabili.length < stato.contenuti.regole.maxUsabili) {
        return { tipo: 'compra', giocatore: g.id, usabile: scelta.id };
      }
      return { tipo: 'esciNegozio', giocatore: g.id };
    }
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
    case 'sceltaCreatura': {
      // Fugge solo se ha poche speranze e la sconfitta fa saltare un turno.
      const c = stato.contenuti.creature.find((x) => x.id === fase.creatura);
      const p = c ? probabilitaRiuscita(sogliaCreatura(stato, c), bonusCreatura(stato, g)) : 1;
      const grave = c?.sconfitta.some((e) => e.tipo === 'saltaTurno') ?? false;
      const fugge = grave && p < 0.3 && g.monete >= costoFuga(stato, g);
      return { tipo: 'affrontaCreatura', giocatore: g.id, scelta: fugge ? 'fuggi' : 'combatti' };
    }
    case 'sceltaReliquia':
      // Prende la prima offerta; con le reliquie al massimo non cambia nulla.
      if (g.reliquie.length >= stato.contenuti.regole.reliquie.massimo) {
        return { tipo: 'scegliReliquia', giocatore: g.id, reliquia: null };
      }
      return { tipo: 'scegliReliquia', giocatore: g.id, reliquia: fase.opzioni[0] ?? null };
  }
}

/** Primo usabile che conviene usare adesso, o null. */
function usabileUtile(stato: StatoPartita, g: Giocatore): Azione | null {
  if (stato.usabileUsato) return null;
  for (const id of g.usabili) {
    const def = definizioneUsabile(stato, id);
    if (!def) continue;
    switch (def.tipo) {
      case 'dado':
        // Solo i dadi che in media vanno più lontano del d12.
        if ((def.facce + 1) / 2 * def.quanti > (stato.contenuti.regole.dadoBase + 1) / 2) {
          return { tipo: 'tira', giocatore: g.id, dado: id };
        }
        break;
      case 'fulmine':
        if (!ePrimo(stato, g)) return { tipo: 'usaUsabile', giocatore: g.id, usabile: id };
        break;
      case 'trappola':
        if (!stato.trappole.some((t) => t.casella === g.posizione)) return { tipo: 'usaUsabile', giocatore: g.id, usabile: id };
        break;
      case 'scambio': {
        const davanti = stato.giocatori
          .filter((x) => x.id !== g.id && x.casellePercorse > g.casellePercorse + 6)
          .sort((a, b) => b.casellePercorse - a.casellePercorse)[0];
        if (davanti) return { tipo: 'usaUsabile', giocatore: g.id, usabile: id, bersaglio: davanti.id };
        break;
      }
      case 'portaleTascabile':
        return { tipo: 'usaUsabile', giocatore: g.id, usabile: id };
      case 'scudo':
        break;
    }
  }
  return null;
}

const VALORE_CASELLA: Partial<Record<TipoCasella, number>> = {
  fortuna: 3,
  leva: 2,
  evento: 1,
  portale: 1,
  negozio: 1,
  sfortuna: -3,
  santuario: 2,
};

/** Aggiusto che porta sulla casella migliore; a parità, quello che costa meno. */
function aggiustoMigliore(stato: StatoPartita, g: Giocatore, valore: number): { aggiusto: number; punteggio: number } {
  // Con l'Ombra il bot vede solo le caselle già scoperte, come le persone.
  const coperta = (id: string) => reameAttivo(stato)?.tipo === 'ombra' && !stato.reame!.scoperte.includes(id);
  let migliore = 0;
  let punteggio = -Infinity;
  const candidati = [0];
  for (let a = 1; a <= g.aggiusti; a++) candidati.push(a, -a);
  for (const a of candidati) {
    if (valore + a < 1) continue;
    const arrivo = arrivoConAggiusto(stato, g, valore, a);
    const tipo = trovaCasella(stato.mappa, arrivo.casella)?.tipo ?? 'normale';
    const p = arrivo.bivio || coperta(arrivo.casella) ? 0 : (VALORE_CASELLA[tipo] ?? 0);
    if (p > punteggio) {
      punteggio = p;
      migliore = a;
    }
  }
  return { aggiusto: migliore, punteggio };
}

/** Probabilità che d12 + bonus faccia almeno `soglia`. */
export function probabilitaRiuscita(soglia: number, bonus: number): number {
  const buoni = Array.from({ length: 12 }, (_, i) => i + 1).filter((d) => d + bonus >= soglia).length;
  return buoni / 12;
}
