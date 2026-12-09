import { z } from 'zod';
import { Generatore } from './casuale.ts';
import { leggiAzione } from './azioni.ts';
import { casellaObbligatoria } from './mappa.ts';
import type {
  CodiceErrore,
  EventoGioco,
  Giocatore,
  Mappa,
  RisultatoAzione,
  StatoPartita,
  TipoGiocatore,
} from './tipi.ts';

export const DADO_BASE = 12;
export const TURNI_PREDEFINITI = 30;
export const MIN_GIOCATORI = 2;
export const MAX_GIOCATORI = 4;

export interface ConfigPartita {
  giocatori: { nome: string; tipo: TipoGiocatore }[];
  /** Turni a testa. Predefinito 30. */
  turniTotali?: number;
  /** Mappa già controllata da `caricaMappa`. */
  mappa: Mappa;
}

/** Errore nella configurazione di una nuova partita. */
export class ErroreConfig extends Error {
  override name = 'ErroreConfig';
}

const SchemaGiocatori = z
  .array(
    z
      .object({
        nome: z.string().trim().min(1).max(20),
        tipo: z.enum(['umano', 'bot']),
      })
      .strict(),
  )
  .min(MIN_GIOCATORI)
  .max(MAX_GIOCATORI);

const SchemaTurni = z.number().int().min(1).max(200);

/** Crea lo stato iniziale. Tutti partono dalla casella di partenza. */
export function nuovaPartita(config: ConfigPartita, seme: number): StatoPartita {
  const giocatori = SchemaGiocatori.safeParse(config.giocatori);
  if (!giocatori.success) throw new ErroreConfig('giocatori non validi');
  const turni = SchemaTurni.safeParse(config.turniTotali ?? TURNI_PREDEFINITI);
  if (!turni.success) throw new ErroreConfig('numero di turni non valido');
  if (!Number.isSafeInteger(seme)) throw new ErroreConfig('seme non valido');
  casellaObbligatoria(config.mappa, config.mappa.partenza);

  return {
    versione: 1,
    semeIniziale: seme >>> 0,
    seme: seme >>> 0,
    mappa: structuredClone(config.mappa),
    giocatori: giocatori.data.map((g, i) => ({
      id: `g${i + 1}`,
      nome: g.nome,
      tipo: g.tipo,
      posizione: config.mappa.partenza,
      gloria: 0,
      casellePercorse: 0,
    })),
    turno: 1,
    turniTotali: turni.data,
    indiceGiocatore: 0,
    fase: { tipo: 'attesaTiro' },
  };
}

/**
 * Applica un'azione e restituisce il nuovo stato con gli eventi da mostrare.
 * Lo stato passato non viene mai modificato. Le azioni non valide sono rifiutate.
 */
export function applicaAzione(stato: StatoPartita, datiAzione: unknown): RisultatoAzione {
  const azione = leggiAzione(datiAzione);
  if (!azione) return rifiuta('azioneNonValida');
  if (stato.fase.tipo === 'finita') return rifiuta('partitaFinita');

  const attivo = stato.giocatori[stato.indiceGiocatore];
  if (!attivo || azione.giocatore !== attivo.id) return rifiuta('fuoriTurno');

  const nuovo = structuredClone(stato);
  const giocatore = nuovo.giocatori[nuovo.indiceGiocatore]!;
  const rng = new Generatore(nuovo.seme);
  const eventi: EventoGioco[] = [];

  switch (azione.tipo) {
    case 'tira': {
      if (stato.fase.tipo !== 'attesaTiro') return rifiuta('faseSbagliata');
      const valore = rng.dado(DADO_BASE);
      eventi.push({ tipo: 'dadoTirato', giocatore: giocatore.id, facce: DADO_BASE, valore });
      muovi(nuovo, giocatore, valore, null, eventi);
      break;
    }
    case 'scegliBivio': {
      if (stato.fase.tipo !== 'sceltaBivio') return rifiuta('faseSbagliata');
      if (!stato.fase.opzioni.includes(azione.verso)) return rifiuta('sceltaNonValida');
      muovi(nuovo, giocatore, stato.fase.passiRimanenti, azione.verso, eventi);
      break;
    }
  }

  nuovo.seme = rng.seme;
  return { ok: true, stato: nuovo, eventi };
}

/** Chi deve giocare adesso (undefined a partita finita). */
export function giocatoreAttivo(stato: StatoPartita): Giocatore | undefined {
  return stato.fase.tipo === 'finita' ? undefined : stato.giocatori[stato.indiceGiocatore];
}

function rifiuta(errore: CodiceErrore): RisultatoAzione {
  return { ok: false, errore };
}

/**
 * Muove il giocatore di `passi` caselle. Se incontra un bivio senza una scelta
 * si ferma e chiede la direzione (fase sceltaBivio). `scelta` vale per il primo bivio.
 */
function muovi(
  stato: StatoPartita,
  giocatore: Giocatore,
  passi: number,
  scelta: string | null,
  eventi: EventoGioco[],
): void {
  let sceltaDaUsare = scelta;
  let rimanenti = passi;
  while (rimanenti > 0) {
    const corrente = casellaObbligatoria(stato.mappa, giocatore.posizione);
    let prossima: string;
    if (corrente.successivi.length > 1) {
      if (sceltaDaUsare === null) {
        stato.fase = { tipo: 'sceltaBivio', passiRimanenti: rimanenti, opzioni: [...corrente.successivi] };
        eventi.push({ tipo: 'bivioRaggiunto', giocatore: giocatore.id, casella: corrente.id, opzioni: [...corrente.successivi] });
        return;
      }
      prossima = sceltaDaUsare;
      sceltaDaUsare = null;
    } else {
      prossima = corrente.successivi[0]!;
    }
    eventi.push({ tipo: 'passo', giocatore: giocatore.id, da: corrente.id, a: prossima });
    giocatore.posizione = prossima;
    giocatore.casellePercorse++;
    rimanenti--;
  }
  eventi.push({ tipo: 'fermato', giocatore: giocatore.id, casella: giocatore.posizione });
  fineTurno(stato, giocatore, eventi);
}

function fineTurno(stato: StatoPartita, giocatore: Giocatore, eventi: EventoGioco[]): void {
  eventi.push({ tipo: 'turnoFinito', giocatore: giocatore.id });
  stato.fase = { tipo: 'attesaTiro' };
  stato.indiceGiocatore++;
  if (stato.indiceGiocatore < stato.giocatori.length) return;

  stato.indiceGiocatore = 0;
  if (stato.turno >= stato.turniTotali) {
    stato.fase = { tipo: 'finita' };
    eventi.push({ tipo: 'partitaFinita' });
    return;
  }
  stato.turno++;
  eventi.push({ tipo: 'nuovoTurno', turno: stato.turno });
}
