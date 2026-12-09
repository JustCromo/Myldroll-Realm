import type { EventoGioco, StatoPartita } from '../engine/tipi.ts';
import { formatta, testi } from '../i18n/testi.ts';
import { nomeCreatura, nomeDrago, nomeReliquia, nomeTitolo, nomeUsabile } from './descrizioni.ts';

/** Riga del registro per un evento del motore, o null se l'evento non va scritto. */
export function rigaRegistro(e: EventoGioco, stato: StatoPartita): string | null {
  const t = testi.registro;
  const nome = 'giocatore' in e ? (stato.giocatori.find((g) => g.id === e.giocatore)?.nome ?? '') : '';
  switch (e.tipo) {
    case 'dadoTirato':
      if (e.dado === `d${stato.contenuti.regole.dadoBase}`) return formatta(t.dado, { nome, valore: e.valore });
      return formatta(t.dadoSpeciale, { nome, dado: nomeUsabile(e.dado), valore: e.valore });
    case 'aggiustoUsato':
      return formatta(t.aggiustoUsato, { nome, aggiusto: e.aggiusto > 0 ? `+${e.aggiusto}` : e.aggiusto, passi: e.passi });
    case 'aggiustiRicaricati':
      return formatta(t.aggiustiRicaricati, { nome, n: e.aggiusti });
    case 'usabileUsato':
      return formatta(t.usabileUsato, { nome, usabile: nomeUsabile(e.usabile) });
    case 'negozioAperto':
      return formatta(t.negozioAperto, { nome });
    case 'acquisto':
      return formatta(t.acquisto, { nome, usabile: nomeUsabile(e.usabile), prezzo: e.prezzo });
    case 'scudoUsato':
      return formatta(t.scudoUsato, { nome });
    case 'trappolaPiazzata':
      return formatta(t.trappolaPiazzata, { nome });
    case 'trappolaScattata':
      return formatta(t.trappolaScattata, { nome, proprietario: nomeDi(stato, e.proprietario), n: e.monete });
    case 'scambio':
      return formatta(t.scambio, { nome, altro: nomeDi(stato, e.con) });
    case 'fulmine':
      return formatta(t.fulmine, { nome, colpiti: e.colpiti.map((id) => nomeDi(stato, id)).join(', ') });
    case 'statistica':
      if (e.variazione === 0) return null;
      return formatta(e.variazione > 0 ? t.statisticaPiu : t.statisticaMeno, {
        nome,
        statistica: testi.statistiche[e.statistica],
        n: Math.abs(e.variazione),
        totale: e.totale,
      });
    case 'passaggioVia':
      return formatta(t.passaggioVia, { nome, gloria: e.gloria, monete: e.monete });
    case 'viaSenzaBonus':
      return formatta(t.viaSenzaBonus, { nome });
    case 'tiroTabella':
      return formatta(e.tabella === 'fortuna' ? t.tiroFortuna : t.tiroSfortuna, e);
    case 'monete':
      if (e.variazione > 0) return formatta(t.monetePiu, { nome, n: e.variazione });
      if (e.variazione < 0) return formatta(t.moneteMeno, { nome, n: -e.variazione });
      return formatta(t.moneteNessuna, { nome });
    case 'gloria':
      if (e.variazione > 0) return formatta(t.gloriaPiu, { nome, n: e.variazione });
      if (e.variazione < 0) return formatta(t.gloriaMeno, { nome, n: -e.variazione });
      return null;
    case 'usabileOttenuto':
      return formatta(t.usabileOttenuto, { nome, usabile: nomeUsabile(e.usabile) });
    case 'usabileScartato':
      return formatta(t.usabileScartato, {
        nome,
        usabile: nomeUsabile(e.usabile),
        max: stato.contenuti.regole.maxUsabili,
      });
    case 'saltaProssimoTurno':
      return formatta(t.saltaProssimoTurno, { nome });
    case 'turnoSaltato':
      return formatta(t.turnoSaltato, { nome });
    case 'nessunEffetto':
      return t.nessunEffetto;
    case 'scorciatoiaAperta':
      return formatta(t.scorciatoiaAperta, { nome });
    case 'portaleRaggiunto':
      return formatta(t.portaleRaggiunto, { nome });
    case 'teletrasporto':
      return formatta(t.teletrasporto, { nome });
    case 'eventoPescato': {
      const titolo = testi.eventi[e.evento as keyof typeof testi.eventi]?.titolo ?? e.evento;
      return formatta(t.eventoPescato, { titolo });
    }
    case 'eventoScelto':
      return formatta(e.scelta === 'sicura' ? t.sceltaSicura : t.sceltaRischiosa, { nome });
    case 'tiroEvento':
      return formatta(e.riuscito ? t.tiroEventoRiuscito : t.tiroEventoFallito, {
        dado: e.dado,
        bonus: e.bonus,
        totale: e.totale,
        soglia: e.soglia,
      });
    case 'creaturaIncontrata':
      return formatta(t.creaturaIncontrata, { nome, creatura: nomeCreatura(e.creatura) });
    case 'tiroCreatura':
      return formatta(e.riuscito ? t.tiroCreaturaRiuscito : t.tiroCreaturaFallito, { dado: e.dado, bonus: e.bonus, totale: e.totale, soglia: e.soglia });
    case 'fuga':
      return formatta(t.fuga, { nome, monete: e.monete });
    case 'creaturaBattuta':
      return formatta(t.creaturaBattuta, { nome, creatura: nomeCreatura(e.creatura) });
    case 'reliquiaOfferta':
      return formatta(t.reliquiaOfferta, { nome });
    case 'reliquiaOttenuta':
      return formatta(t.reliquiaOttenuta, { nome, reliquia: nomeReliquia(e.reliquia) });
    case 'reliquiaScartata':
      return formatta(t.reliquiaScartata, { nome, reliquia: nomeReliquia(e.reliquia) });
    case 'reliquiaRifiutata':
      return formatta(t.reliquiaRifiutata, { nome });
    case 'reliquiaAttivata':
      return formatta(t.reliquiaAttivata, { nome, reliquia: nomeReliquia(e.reliquia) });
    case 'dadoRitirato':
      return formatta(t.dadoRitirato, { nome });
    case 'dragoComparso':
      return formatta(e.reame ? t.dragoComparsoReame : t.dragoComparso, { drago: nomeDrago(e.drago) });
    case 'trasformazione':
      return formatta(t.trasformazione, { drago: nomeDrago(e.drago) });
    case 'santuarioRaggiunto':
      return formatta(t.santuarioRaggiunto, { nome, drago: e.draghi.map(nomeDrago).join(', ') });
    case 'dragoPartito':
      return formatta(t.dragoPartito, { drago: nomeDrago(e.drago) });
    case 'sfidaTiro':
      return formatta(t.sfidaTiro, { drago: nomeDrago(e.drago), tiri: e.tiri.join(', ') });
    case 'sfidaRiuscita':
      return formatta(t.sfidaRiuscita, { nome, drago: nomeDrago(e.drago) });
    case 'sfidaFallita':
      return formatta(t.sfidaFallita, { nome, drago: nomeDrago(e.drago) });
    case 'vento':
      return formatta(t.vento, { nome, passi: e.passi > 0 ? `+${e.passi}` : e.passi });
    case 'scivolata':
      return formatta(t.scivolata, { nome });
    case 'braceBrucia':
      return formatta(t.braceBrucia, { nome });
    case 'bonusMovimento':
      return formatta(t.bonusMovimento, { valore: e.valore > 0 ? `+${e.valore}` : e.valore });
    case 'aiutoRimonta':
      return formatta(e.aiuto === 'monete' ? t.aiutoRimontaMonete : t.aiutoRimontaSfortuna, { nome, valore: e.valore });
    case 'titoloAssegnato':
      return formatta(t.titoloAssegnato, {
        titolo: nomeTitolo(e.titolo),
        nomi: e.giocatori.map((id) => stato.giocatori.find((g) => g.id === id)?.nome ?? id).join(', '),
        gloria: e.gloria,
      });
    case 'nuovoTurno':
      return formatta(t.nuovoTurno, { turno: e.turno });
    default:
      return null;
  }
}

function nomeDi(stato: StatoPartita, id: string): string {
  return stato.giocatori.find((g) => g.id === id)?.nome ?? '';
}
