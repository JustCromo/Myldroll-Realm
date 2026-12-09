import { z } from 'zod';
import { Generatore } from './casuale.ts';
import { leggiAzione } from './azioni.ts';
import { casellaObbligatoria } from './mappa.ts';
import { turniComparsa } from './draghi.ts';
import {
  affrontaCreatura,
  compra,
  costoFuga,
  definizioneUsabile,
  eDado,
  ePrimo,
  esciNegozio,
  muovi,
  muoviConAggiusto,
  prezzoPer,
  risolviEvento,
  ritira,
  scegliReliquia,
  scegliSfida,
  scegliStatistica,
  definizioneDrago,
  moneteIniziali,
  tira,
  usaPortale,
  usaUsabile,
  type Contesto,
} from './flusso.ts';
import type { CodiceErrore, Contenuti, Giocatore, Mappa, RisultatoAzione, StatoPartita, TipoGiocatore } from './tipi.ts';

export { LUNGHEZZA_STORIA } from './flusso.ts';

export const TURNI_PREDEFINITI = 30;
export const MIN_GIOCATORI = 2;
export const MAX_GIOCATORI = 4;

export interface ConfigPartita {
  giocatori: { nome: string; tipo: TipoGiocatore; avatar?: string }[];
  /** Turni a testa. Predefinito 30. */
  turniTotali?: number;
  /** Mappa già controllata da `caricaMappa`. */
  mappa: Mappa;
  /** Contenuti già controllati da `caricaContenuti`. */
  contenuti: Contenuti;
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
        avatar: z.string().regex(/^[a-z][a-z0-9_-]{0,39}$/).optional(),
      })
      .strict(),
  )
  .min(MIN_GIOCATORI)
  .max(MAX_GIOCATORI)
  .refine((lista) => {
    const avatar = lista.flatMap((g) => (g.avatar === undefined ? [] : [g.avatar]));
    return new Set(avatar).size === avatar.length;
  });

const SchemaTurni = z.number().int().min(1).max(200);

/** Crea lo stato iniziale. Tutti partono dalla casella di partenza. */
export function nuovaPartita(config: ConfigPartita, seme: number): StatoPartita {
  const giocatori = SchemaGiocatori.safeParse(config.giocatori);
  if (!giocatori.success) throw new ErroreConfig('giocatori non validi');
  const turni = SchemaTurni.safeParse(config.turniTotali ?? TURNI_PREDEFINITI);
  if (!turni.success) throw new ErroreConfig('numero di turni non valido');
  if (!Number.isSafeInteger(seme)) throw new ErroreConfig('seme non valido');
  casellaObbligatoria(config.mappa, config.mappa.partenza);
  const stat = config.contenuti.regole.statisticaIniziale;

  // I draghi della partita si pescano subito (tutti diversi), in ordine di comparsa; l'ultimo è il Reame.
  const rng = new Generatore(seme >>> 0);
  const ids = config.contenuti.draghi.map((d) => d.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = rng.intero(0, i);
    [ids[i], ids[j]] = [ids[j]!, ids[i]!];
  }
  const turniDraghi = turniComparsa(config.contenuti.regole, turni.data);
  const scelti = ids.slice(0, Math.min(ids.length, turniDraghi.length));
  const draghi = scelti.map((id, i) => ({
    id,
    turno: turniDraghi[i]!,
    comparso: false,
    reame: i === scelti.length - 1,
    santuari: [] as string[],
  }));
  // Poi il Presagio e i titoli bonus in palio.
  const presagi = config.contenuti.presagi;
  const presagio = presagi.length > 0 ? presagi[rng.intero(0, presagi.length - 1)]!.id : null;
  const titoli = config.contenuti.titoli.map((t) => t.id);
  for (let i = titoli.length - 1; i > 0; i--) {
    const j = rng.intero(0, i);
    [titoli[i], titoli[j]] = [titoli[j]!, titoli[i]!];
  }
  const sentieriAperti = presagi
    .find((p) => p.id === presagio)
    ?.modificatori.some((m) => m.tipo === 'scorciatoieAperte');

  return {
    versione: 1,
    semeIniziale: seme >>> 0,
    seme: rng.seme,
    mappa: structuredClone(config.mappa),
    contenuti: structuredClone(config.contenuti),
    giocatori: giocatori.data.map((g, i) => ({
      id: `g${i + 1}`,
      nome: g.nome,
      tipo: g.tipo,
      avatar: g.avatar ?? null,
      posizione: config.mappa.partenza,
      gloria: 0,
      monete: moneteIniziali(config.contenuti, presagio),
      forza: stat,
      fortuna: stat,
      astuzia: stat,
      usabili: [],
      aggiusti: stat,
      moneteSpese: 0,
      reliquie: [],
      creatureBattute: 0,
      eventiRischiosi: 0,
      giri: 0,
      sfida: null,
      sfideCompletate: [],
      ritiriUsati: 0,
      premiInSospeso: [],
      turniDaSaltare: 0,
      casellePercorse: 0,
      storia: [],
      viaDaRipassare: false,
    })),
    turno: 1,
    turniTotali: turni.data,
    indiceGiocatore: 0,
    fase: { tipo: 'attesaTiro' },
    scorciatoieAperte: sentieriAperti ? config.mappa.scorciatoie.map((s) => s.id) : [],
    trappole: [],
    usabileUsato: false,
    mazziEventi: {},
    mazziCreature: {},
    draghi,
    reame: null,
    presagio,
    titoli: titoli.slice(0, config.contenuti.regole.titoli.perPartita),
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

  // Controlli prima di copiare lo stato: un'azione rifiutata non consuma nulla.
  const problema = controlla(stato, attivo, azione);
  if (problema) return rifiuta(problema);

  const nuovo = structuredClone(stato);
  const ctx: Contesto = { stato: nuovo, rng: new Generatore(nuovo.seme), eventi: [] };
  const g = nuovo.giocatori[nuovo.indiceGiocatore]!;
  const fase = nuovo.fase;

  switch (azione.tipo) {
    case 'tira':
      tira(ctx, g, azione.dado);
      break;
    case 'muovi':
      muoviConAggiusto(ctx, g, azione.aggiusto);
      break;
    case 'ritira':
      ritira(ctx, g);
      break;
    case 'scegliSfida':
      scegliSfida(ctx, g, azione.drago);
      break;
    case 'scegliStatistica':
      scegliStatistica(ctx, g, azione.statistica);
      break;
    case 'scegliBivio':
      if (fase.tipo === 'sceltaBivio') muovi(ctx, g, fase.passiRimanenti, fase.motivo, azione.verso);
      break;
    case 'scegliEvento':
      if (fase.tipo === 'sceltaEvento') risolviEvento(ctx, g, fase.evento, azione.scelta);
      break;
    case 'scegliPortale':
      usaPortale(ctx, g, azione.usa);
      break;
    case 'usaUsabile':
      // Già verificato in `controlla` su una copia: qui non può fallire.
      if (!usaUsabile(ctx, g, azione.usabile, azione.bersaglio)) return rifiuta('usabileNonUsabile');
      break;
    case 'compra': {
      const costo = prezzoPer(nuovo, g, azione.usabile);
      if (costo === null) return rifiuta('nonInVendita');
      compra(ctx, g, azione.usabile, costo);
      break;
    }
    case 'esciNegozio':
      esciNegozio(ctx, g);
      break;
    case 'affrontaCreatura':
      affrontaCreatura(ctx, g, azione.scelta);
      break;
    case 'scegliReliquia':
      scegliReliquia(ctx, g, azione.reliquia, azione.scarta);
      break;
  }

  nuovo.seme = ctx.rng.seme;
  return { ok: true, stato: nuovo, eventi: ctx.eventi };
}

type Azione = NonNullable<ReturnType<typeof leggiAzione>>;

/** Restituisce il motivo per cui l'azione non si può fare adesso, o null se va bene. */
function controlla(stato: StatoPartita, g: Giocatore, azione: Azione): CodiceErrore | null {
  const fase = stato.fase;
  switch (azione.tipo) {
    case 'tira': {
      if (fase.tipo !== 'attesaTiro') return 'faseSbagliata';
      if (azione.dado === undefined) return null;
      if (!g.usabili.includes(azione.dado)) return 'usabileNonPosseduto';
      if (stato.usabileUsato) return 'usabileGiaUsato';
      if (!eDado(definizioneUsabile(stato, azione.dado))) return 'usabileNonUsabile';
      return null;
    }
    case 'muovi': {
      if (fase.tipo !== 'sceltaAggiusto') return 'faseSbagliata';
      const costo = Math.abs(azione.aggiusto);
      if (costo > g.aggiusti || fase.valore + azione.aggiusto < 1) return 'aggiustoNonValido';
      return null;
    }
    case 'ritira':
      if (fase.tipo !== 'sceltaAggiusto') return 'faseSbagliata';
      return fase.ritiro ? null : 'ritiroNonDisponibile';
    case 'scegliSfida': {
      if (fase.tipo !== 'sceltaSantuario') return 'faseSbagliata';
      if (azione.drago === null) return null;
      if (!fase.draghi.includes(azione.drago)) return 'sfidaNonValida';
      return g.monete >= (definizioneDrago(stato, azione.drago)?.costo ?? 0) ? null : 'moneteInsufficienti';
    }
    case 'scegliStatistica':
      return fase.tipo === 'sceltaStatistica' ? null : 'faseSbagliata';
    case 'scegliBivio':
      if (fase.tipo !== 'sceltaBivio') return 'faseSbagliata';
      return fase.opzioni.includes(azione.verso) ? null : 'sceltaNonValida';
    case 'scegliEvento':
      return fase.tipo === 'sceltaEvento' ? null : 'faseSbagliata';
    case 'scegliPortale':
      if (fase.tipo !== 'sceltaPortale') return 'faseSbagliata';
      return azione.usa && g.monete < fase.prezzo ? 'moneteInsufficienti' : null;
    case 'usaUsabile': {
      if (fase.tipo !== 'attesaTiro') return 'faseSbagliata';
      if (!g.usabili.includes(azione.usabile)) return 'usabileNonPosseduto';
      if (stato.usabileUsato) return 'usabileGiaUsato';
      // Prova su una copia: se l'usabile non ha effetto (nessun bersaglio, già una trappola…) si rifiuta.
      const prova = structuredClone(stato);
      const ctx: Contesto = { stato: prova, rng: new Generatore(prova.seme), eventi: [] };
      const ok = usaUsabile(ctx, prova.giocatori[prova.indiceGiocatore]!, azione.usabile, azione.bersaglio);
      return ok ? null : 'usabileNonUsabile';
    }
    case 'compra': {
      if (fase.tipo !== 'negozio') return 'faseSbagliata';
      if (!fase.offerte.includes(azione.usabile) || fase.comprati.includes(azione.usabile)) return 'nonInVendita';
      const def = definizioneUsabile(stato, azione.usabile);
      const costo = prezzoPer(stato, g, azione.usabile);
      if (!def || costo === null) return 'nonInVendita';
      if (def.tipo === 'fulmine' && ePrimo(stato, g)) return 'nonInVendita';
      if (g.usabili.length >= stato.contenuti.regole.maxUsabili) return 'inventarioPieno';
      if (g.monete < costo) return 'moneteInsufficienti';
      return null;
    }
    case 'esciNegozio':
      return fase.tipo === 'negozio' ? null : 'faseSbagliata';
    case 'affrontaCreatura':
      if (fase.tipo !== 'sceltaCreatura') return 'faseSbagliata';
      return azione.scelta === 'fuggi' && g.monete < costoFuga(stato, g) ? 'moneteInsufficienti' : null;
    case 'scegliReliquia': {
      if (fase.tipo !== 'sceltaReliquia') return 'faseSbagliata';
      if (azione.reliquia === null) return azione.scarta === undefined ? null : 'reliquiaNonValida';
      if (!fase.opzioni.includes(azione.reliquia)) return 'reliquiaNonValida';
      const pieno = g.reliquie.length >= stato.contenuti.regole.reliquie.massimo;
      if (!pieno) return azione.scarta === undefined ? null : 'reliquiaNonValida';
      return azione.scarta !== undefined && g.reliquie.includes(azione.scarta) ? null : 'reliquiaNonValida';
    }
  }
}

/** Chi deve giocare adesso (undefined a partita finita). */
export function giocatoreAttivo(stato: StatoPartita): Giocatore | undefined {
  return stato.fase.tipo === 'finita' ? undefined : stato.giocatori[stato.indiceGiocatore];
}

function rifiuta(errore: CodiceErrore): RisultatoAzione {
  return { ok: false, errore };
}
