import type { EventoGioco, StatoPartita } from '../engine/tipi.ts';
import { formatta, testi } from '../i18n/testi.ts';
import { nomeUsabile } from './descrizioni.ts';

/** Riga del registro per un evento del motore, o null se l'evento non va scritto. */
export function rigaRegistro(e: EventoGioco, stato: StatoPartita): string | null {
  const t = testi.registro;
  const nome = 'giocatore' in e ? (stato.giocatori.find((g) => g.id === e.giocatore)?.nome ?? '') : '';
  switch (e.tipo) {
    case 'dadoTirato':
      return formatta(t.dado, { nome, valore: e.valore });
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
    case 'nuovoTurno':
      return formatta(t.nuovoTurno, { turno: e.turno });
    default:
      return null;
  }
}
