import { z } from 'zod';
import { Generatore } from './casuale.ts';
import { leggiAzione } from './azioni.ts';
import { casellaObbligatoria, primoPrecedente, successiviAttuali } from './mappa.ts';
import type {
  Area,
  CodiceErrore,
  Contenuti,
  Effetto,
  EventoGioco,
  Giocatore,
  Mappa,
  MotivoMovimento,
  Rarita,
  RisultatoAzione,
  StatoPartita,
  TipoGiocatore,
} from './tipi.ts';

export const TURNI_PREDEFINITI = 30;
export const MIN_GIOCATORI = 2;
export const MAX_GIOCATORI = 4;
/** Quante caselle ricorda la storia di un giocatore per tornare indietro. */
export const LUNGHEZZA_STORIA = 30;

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

  return {
    versione: 1,
    semeIniziale: seme >>> 0,
    seme: seme >>> 0,
    mappa: structuredClone(config.mappa),
    contenuti: structuredClone(config.contenuti),
    giocatori: giocatori.data.map((g, i) => ({
      id: `g${i + 1}`,
      nome: g.nome,
      tipo: g.tipo,
      avatar: g.avatar ?? null,
      posizione: config.mappa.partenza,
      gloria: 0,
      monete: 0,
      forza: stat,
      fortuna: stat,
      astuzia: stat,
      usabili: [],
      turniDaSaltare: 0,
      casellePercorse: 0,
      storia: [],
      viaDaRipassare: false,
    })),
    turno: 1,
    turniTotali: turni.data,
    indiceGiocatore: 0,
    fase: { tipo: 'attesaTiro' },
    scorciatoieAperte: [],
    mazziEventi: {},
  };
}

/** Quello che serve alle regole durante un'azione: stato (copia modificabile), caso ed eventi. */
interface Contesto {
  stato: StatoPartita;
  rng: Generatore;
  eventi: EventoGioco[];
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

  const fase = stato.fase;
  // Controlli prima di copiare lo stato: un'azione rifiutata non consuma nulla.
  switch (azione.tipo) {
    case 'tira':
      if (fase.tipo !== 'attesaTiro') return rifiuta('faseSbagliata');
      break;
    case 'scegliBivio':
      if (fase.tipo !== 'sceltaBivio') return rifiuta('faseSbagliata');
      if (!fase.opzioni.includes(azione.verso)) return rifiuta('sceltaNonValida');
      break;
    case 'scegliEvento':
      if (fase.tipo !== 'sceltaEvento') return rifiuta('faseSbagliata');
      break;
    case 'scegliPortale':
      if (fase.tipo !== 'sceltaPortale') return rifiuta('faseSbagliata');
      if (azione.usa && attivo.monete < fase.prezzo) return rifiuta('moneteInsufficienti');
      break;
  }

  const nuovo = structuredClone(stato);
  const ctx: Contesto = { stato: nuovo, rng: new Generatore(nuovo.seme), eventi: [] };
  const g = nuovo.giocatori[nuovo.indiceGiocatore]!;
  const faseNuova = nuovo.fase;

  switch (azione.tipo) {
    case 'tira': {
      const facce = nuovo.contenuti.regole.dadoBase;
      const valore = ctx.rng.dado(facce);
      ctx.eventi.push({ tipo: 'dadoTirato', giocatore: g.id, facce, valore });
      muovi(ctx, g, valore, 'tiro', null);
      break;
    }
    case 'scegliBivio': {
      if (faseNuova.tipo !== 'sceltaBivio') break;
      muovi(ctx, g, faseNuova.passiRimanenti, faseNuova.motivo, azione.verso);
      break;
    }
    case 'scegliEvento': {
      if (faseNuova.tipo !== 'sceltaEvento') break;
      risolviEvento(ctx, g, faseNuova.evento, azione.scelta);
      break;
    }
    case 'scegliPortale': {
      if (faseNuova.tipo !== 'sceltaPortale') break;
      if (azione.usa) {
        cambiaMonete(ctx, g, -faseNuova.prezzo);
        ctx.eventi.push({ tipo: 'teletrasporto', giocatore: g.id, da: g.posizione, a: faseNuova.destinazione });
        g.posizione = faseNuova.destinazione;
        g.storia = [];
      }
      fineTurno(ctx, g);
      break;
    }
  }

  nuovo.seme = ctx.rng.seme;
  return { ok: true, stato: nuovo, eventi: ctx.eventi };
}

/** Chi deve giocare adesso (undefined a partita finita). */
export function giocatoreAttivo(stato: StatoPartita): Giocatore | undefined {
  return stato.fase.tipo === 'finita' ? undefined : stato.giocatori[stato.indiceGiocatore];
}

function rifiuta(errore: CodiceErrore): RisultatoAzione {
  return { ok: false, errore };
}

// ======================= MOVIMENTO =======================

/**
 * Muove in avanti di `passi` caselle. A un bivio senza scelta si ferma e chiede la strada
 * (fase sceltaBivio). `scelta` vale per il primo bivio incontrato.
 * Alla fine: col tiro si attiva la casella, con un effetto il turno finisce.
 */
function muovi(ctx: Contesto, g: Giocatore, passi: number, motivo: MotivoMovimento, scelta: string | null): void {
  let sceltaDaUsare = scelta;
  let rimanenti = passi;
  while (rimanenti > 0) {
    const opzioni = successiviAttuali(ctx.stato, g.posizione);
    let prossima: string;
    if (opzioni.length > 1) {
      if (sceltaDaUsare === null) {
        ctx.stato.fase = { tipo: 'sceltaBivio', passiRimanenti: rimanenti, opzioni, motivo };
        ctx.eventi.push({ tipo: 'bivioRaggiunto', giocatore: g.id, casella: g.posizione, opzioni: [...opzioni] });
        return;
      }
      prossima = sceltaDaUsare;
      sceltaDaUsare = null;
    } else {
      prossima = opzioni[0]!;
    }
    passoAvanti(ctx, g, prossima);
    rimanenti--;
  }
  ctx.eventi.push({ tipo: 'fermato', giocatore: g.id, casella: g.posizione });
  if (motivo === 'tiro') attivaCasella(ctx, g);
  else fineTurno(ctx, g);
}

function passoAvanti(ctx: Contesto, g: Giocatore, prossima: string): void {
  ctx.eventi.push({ tipo: 'passo', giocatore: g.id, da: g.posizione, a: prossima });
  g.storia.push(g.posizione);
  if (g.storia.length > LUNGHEZZA_STORIA) g.storia.shift();
  g.posizione = prossima;
  g.casellePercorse++;

  if (prossima === ctx.stato.mappa.partenza) {
    if (g.viaDaRipassare) {
      g.viaDaRipassare = false;
      ctx.eventi.push({ tipo: 'viaSenzaBonus', giocatore: g.id });
    } else {
      const bonus = ctx.stato.contenuti.regole.via;
      ctx.eventi.push({ tipo: 'passaggioVia', giocatore: g.id, gloria: bonus.gloria, monete: bonus.monete });
      cambiaGloria(ctx, g, bonus.gloria);
      cambiaMonete(ctx, g, bonus.monete);
    }
  }
}

/** Torna indietro sulla strada fatta (o, senza storia, verso la casella precedente). Nessun bivio da scegliere. */
function indietreggia(ctx: Contesto, g: Giocatore, passi: number): void {
  for (let i = 0; i < passi; i++) {
    const precedente = g.storia.pop() ?? primoPrecedente(ctx.stato, g.posizione);
    // Tornare indietro oltre il Via: il prossimo passaggio in avanti non vale come giro.
    if (g.posizione === ctx.stato.mappa.partenza) g.viaDaRipassare = true;
    ctx.eventi.push({ tipo: 'passo', giocatore: g.id, da: g.posizione, a: precedente });
    g.posizione = precedente;
  }
  ctx.eventi.push({ tipo: 'fermato', giocatore: g.id, casella: g.posizione });
}

// ======================= CASELLE ED EFFETTI =======================

/** Effetto della casella su cui ci si ferma col tiro. */
function attivaCasella(ctx: Contesto, g: Giocatore): void {
  const casella = casellaObbligatoria(ctx.stato.mappa, g.posizione);
  switch (casella.tipo) {
    case 'fortuna':
    case 'sfortuna': {
      const dado = ctx.rng.dado(12);
      const totale = Math.min(12, dado + g.fortuna);
      ctx.eventi.push({ tipo: 'tiroTabella', giocatore: g.id, tabella: casella.tipo, dado, bonus: g.fortuna, totale });
      const riga = ctx.stato.contenuti.tabelle[casella.tipo].find((r) => totale >= r.da && totale <= r.a);
      applicaEffetti(ctx, g, riga ? riga.effetti : [{ tipo: 'nulla' }]);
      return;
    }
    case 'evento': {
      const evento = pescaEvento(ctx, casella.area);
      ctx.stato.fase = { tipo: 'sceltaEvento', evento };
      ctx.eventi.push({ tipo: 'eventoPescato', giocatore: g.id, evento });
      return;
    }
    case 'leva': {
      const scorciatoia = casella.leva;
      if (scorciatoia !== undefined && !ctx.stato.scorciatoieAperte.includes(scorciatoia)) {
        ctx.stato.scorciatoieAperte.push(scorciatoia);
        ctx.eventi.push({ tipo: 'scorciatoiaAperta', giocatore: g.id, scorciatoia });
        cambiaMonete(ctx, g, ctx.stato.contenuti.regole.leva.monete);
      }
      fineTurno(ctx, g);
      return;
    }
    case 'portale': {
      const portale = casella.portale;
      if (portale && g.monete >= portale.prezzo) {
        ctx.stato.fase = { tipo: 'sceltaPortale', destinazione: portale.destinazione, prezzo: portale.prezzo };
        ctx.eventi.push({ tipo: 'portaleRaggiunto', giocatore: g.id, ...portale });
        return;
      }
      fineTurno(ctx, g);
      return;
    }
    default:
      // Creature (tappa 5), Negozio (tappa 4) e Santuario (tappa 6) arriveranno più avanti.
      fineTurno(ctx, g);
  }
}

/** Pesca un evento dal mazzo dell'area; quando il mazzo finisce si rimescola. */
function pescaEvento(ctx: Contesto, area: Area): string {
  let mazzo = ctx.stato.mazziEventi[area];
  if (!mazzo || mazzo.length === 0) {
    mazzo = mescola(
      ctx.rng,
      ctx.stato.contenuti.eventi.filter((e) => e.area === area).map((e) => e.id),
    );
  }
  const evento = mazzo.pop();
  if (evento === undefined) throw new Error('nessun evento per l\'area');
  ctx.stato.mazziEventi[area] = mazzo;
  return evento;
}

function risolviEvento(ctx: Contesto, g: Giocatore, idEvento: string, scelta: 'sicura' | 'rischiosa'): void {
  const evento = ctx.stato.contenuti.eventi.find((e) => e.id === idEvento);
  if (!evento) throw new Error('stato di partita incoerente');
  ctx.eventi.push({ tipo: 'eventoScelto', giocatore: g.id, evento: idEvento, scelta });
  if (scelta === 'sicura') {
    applicaEffetti(ctx, g, evento.sicura);
    return;
  }
  const r = evento.rischiosa;
  const dado = ctx.rng.dado(12);
  const bonus = r.statistica ? g[r.statistica] : 0;
  const totale = dado + bonus;
  const riuscito = totale >= r.soglia;
  ctx.eventi.push({ tipo: 'tiroEvento', giocatore: g.id, dado, bonus, totale, soglia: r.soglia, riuscito });
  applicaEffetti(ctx, g, riuscito ? r.successo : r.fallimento);
}

/** Applica gli effetti in ordine; l'eventuale movimento per ultimo. Poi il turno finisce. */
function applicaEffetti(ctx: Contesto, g: Giocatore, effetti: Effetto[]): void {
  let movimento: Extract<Effetto, { tipo: 'avanza' | 'indietreggia' }> | null = null;
  for (const e of effetti) {
    switch (e.tipo) {
      case 'monete':
        cambiaMonete(ctx, g, e.valore);
        break;
      case 'gloria':
        cambiaGloria(ctx, g, e.valore);
        break;
      case 'saltaTurno':
        g.turniDaSaltare++;
        ctx.eventi.push({ tipo: 'saltaProssimoTurno', giocatore: g.id });
        break;
      case 'usabile':
        daiUsabile(ctx, g, e.rarita);
        break;
      case 'nulla':
        ctx.eventi.push({ tipo: 'nessunEffetto', giocatore: g.id });
        break;
      case 'avanza':
      case 'indietreggia':
        movimento = e;
        break;
    }
  }
  if (movimento?.tipo === 'avanza') {
    muovi(ctx, g, movimento.passi, 'effetto', null);
    return;
  }
  if (movimento?.tipo === 'indietreggia') indietreggia(ctx, g, movimento.passi);
  fineTurno(ctx, g);
}

function cambiaMonete(ctx: Contesto, g: Giocatore, valore: number): void {
  const prima = g.monete;
  g.monete = Math.max(0, g.monete + valore);
  const variazione = g.monete - prima;
  if (variazione !== 0 || valore !== 0) {
    ctx.eventi.push({ tipo: 'monete', giocatore: g.id, variazione, totale: g.monete });
  }
}

function cambiaGloria(ctx: Contesto, g: Giocatore, valore: number): void {
  const prima = g.gloria;
  g.gloria = Math.max(0, g.gloria + valore);
  ctx.eventi.push({ tipo: 'gloria', giocatore: g.id, variazione: g.gloria - prima, totale: g.gloria });
}

function daiUsabile(ctx: Contesto, g: Giocatore, rarita: Rarita): void {
  const candidati = ctx.stato.contenuti.usabili.filter((u) => u.rarita === rarita);
  if (candidati.length === 0) return;
  const usabile = candidati[ctx.rng.intero(0, candidati.length - 1)]!.id;
  if (g.usabili.length >= ctx.stato.contenuti.regole.maxUsabili) {
    ctx.eventi.push({ tipo: 'usabileScartato', giocatore: g.id, usabile });
    return;
  }
  g.usabili.push(usabile);
  ctx.eventi.push({ tipo: 'usabileOttenuto', giocatore: g.id, usabile });
}

function mescola<T>(rng: Generatore, lista: T[]): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = rng.intero(0, i);
    [copia[i], copia[j]] = [copia[j]!, copia[i]!];
  }
  return copia;
}

// ======================= TURNI =======================

/** Passa al prossimo giocatore; chi deve saltare il turno viene saltato. */
function fineTurno(ctx: Contesto, g: Giocatore): void {
  const stato = ctx.stato;
  ctx.eventi.push({ tipo: 'turnoFinito', giocatore: g.id });
  stato.fase = { tipo: 'attesaTiro' };

  for (;;) {
    stato.indiceGiocatore++;
    if (stato.indiceGiocatore >= stato.giocatori.length) {
      stato.indiceGiocatore = 0;
      if (stato.turno >= stato.turniTotali) {
        stato.fase = { tipo: 'finita' };
        ctx.eventi.push({ tipo: 'partitaFinita' });
        return;
      }
      stato.turno++;
      ctx.eventi.push({ tipo: 'nuovoTurno', turno: stato.turno });
    }
    const prossimo = stato.giocatori[stato.indiceGiocatore]!;
    if (prossimo.turniDaSaltare <= 0) return;
    prossimo.turniDaSaltare--;
    ctx.eventi.push({ tipo: 'turnoSaltato', giocatore: prossimo.id });
  }
}
