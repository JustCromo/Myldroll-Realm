/**
 * Regole del turno: movimento, caselle, negozio, usabili, effetti, fine turno.
 * Tutte le funzioni lavorano su una COPIA dello stato (dentro il Contesto) e annotano gli eventi.
 * `partita.ts` controlla le azioni prima di chiamarle.
 */
import { Generatore } from './casuale.ts';
import { anteprimaArrivo, casellaObbligatoria, piuVicinaAvanti, primoPrecedente, successiviAttuali } from './mappa.ts';
import type {
  Area,
  DefinizioneUsabile,
  Effetto,
  EventoGioco,
  Giocatore,
  MotivoMovimento,
  Rarita,
  Statistica,
  StatoPartita,
  UsabileDado,
} from './tipi.ts';

/** Quante caselle ricorda la storia di un giocatore per tornare indietro. */
export const LUNGHEZZA_STORIA = 30;

export interface Contesto {
  stato: StatoPartita;
  rng: Generatore;
  eventi: EventoGioco[];
}

// ======================= UTILITÀ =======================

export function definizioneUsabile(stato: StatoPartita, id: string): DefinizioneUsabile | undefined {
  return stato.contenuti.usabili.find((u) => u.id === id);
}

export function eDado(u: DefinizioneUsabile | undefined): u is UsabileDado {
  return u?.tipo === 'dado';
}

/** True se il giocatore ha la Gloria più alta (anche a pari merito). */
export function ePrimo(stato: StatoPartita, g: Giocatore): boolean {
  return g.gloria >= Math.max(...stato.giocatori.map((x) => x.gloria));
}

/** Prezzo di un usabile al negozio (null = non si vende). */
export function prezzo(stato: StatoPartita, id: string): number | null {
  return definizioneUsabile(stato, id)?.prezzo ?? null;
}

// ======================= TIRO E AGGIUSTI =======================

/** Tira il d12 o un dado speciale (già controllato e posseduto, che si consuma). */
export function tira(ctx: Contesto, g: Giocatore, idDado: string | undefined): void {
  const regole = ctx.stato.contenuti.regole;
  let facce = regole.dadoBase;
  let quanti = 1;
  let dado = `d${regole.dadoBase}`;
  if (idDado !== undefined) {
    const def = definizioneUsabile(ctx.stato, idDado);
    if (!eDado(def)) throw new Error('dado non valido');
    ({ facce, quanti } = def);
    dado = def.id;
    togliUsabile(g, idDado);
    ctx.stato.usabileUsato = true;
    ctx.eventi.push({ tipo: 'usabileUsato', giocatore: g.id, usabile: idDado });
  }
  const tiri = Array.from({ length: quanti }, () => ctx.rng.dado(facce));
  const valore = tiri.reduce((a, b) => a + b, 0);
  ctx.eventi.push({ tipo: 'dadoTirato', giocatore: g.id, dado, facce, tiri, valore });

  if (g.aggiusti > 0) {
    ctx.stato.fase = { tipo: 'sceltaAggiusto', valore };
    return;
  }
  muovi(ctx, g, valore, 'tiro', null);
}

/** Applica l'aggiusto scelto (già controllato) e parte. */
export function muoviConAggiusto(ctx: Contesto, g: Giocatore, valore: number, aggiusto: number): void {
  if (aggiusto !== 0) {
    g.aggiusti -= Math.abs(aggiusto);
    ctx.eventi.push({ tipo: 'aggiustoUsato', giocatore: g.id, aggiusto, passi: valore + aggiusto });
  }
  muovi(ctx, g, valore + aggiusto, 'tiro', null);
}

// ======================= MOVIMENTO =======================

/**
 * Muove in avanti di `passi` caselle. A un bivio senza scelta si ferma e chiede la strada.
 * Col tiro, passando su un Negozio ci si ferma a comprare. Alla fine: col tiro si attiva
 * la casella, con un effetto il turno finisce.
 */
export function muovi(ctx: Contesto, g: Giocatore, passi: number, motivo: MotivoMovimento, scelta: string | null): void {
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
    if (motivo === 'tiro' && apriNegozio(ctx, g, rimanenti)) return;
  }
  fermati(ctx, g, motivo);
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
      if (g.aggiusti < g.astuzia) {
        g.aggiusti = g.astuzia;
        ctx.eventi.push({ tipo: 'aggiustiRicaricati', giocatore: g.id, aggiusti: g.aggiusti });
      }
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
}

/** Fine di un movimento: trappole, poi la casella (col tiro) o la fine del turno. */
function fermati(ctx: Contesto, g: Giocatore, motivo: MotivoMovimento): void {
  ctx.eventi.push({ tipo: 'fermato', giocatore: g.id, casella: g.posizione });
  scattaTrappola(ctx, g);
  if (motivo === 'tiro') attivaCasella(ctx, g);
  else fineTurno(ctx, g);
}

function teletrasporta(ctx: Contesto, g: Giocatore, verso: string): void {
  ctx.eventi.push({ tipo: 'teletrasporto', giocatore: g.id, da: g.posizione, a: verso });
  g.posizione = verso;
  g.storia = [];
}

// ======================= NEGOZIO =======================

/** Apre il negozio se il giocatore è su un Negozio e può comprare qualcosa. True se si è fermato. */
function apriNegozio(ctx: Contesto, g: Giocatore, passiRimanenti: number): boolean {
  const casella = casellaObbligatoria(ctx.stato.mappa, g.posizione);
  if (casella.tipo !== 'negozio') return false;
  if (g.usabili.length >= ctx.stato.contenuti.regole.maxUsabili) return false;
  const candidati = candidatiNegozio(ctx.stato, g, casella.area);
  // Se non può permettersi nemmeno l'oggetto più economico, non lo si ferma per niente.
  if (candidati.length === 0 || g.monete < Math.min(...candidati.map((c) => c.prezzo))) return false;

  const offerte = pescaPesata(ctx.rng, candidati, ctx.stato.contenuti.regole.negozio.offerte).map((c) => c.id);
  ctx.stato.fase = { tipo: 'negozio', offerte, comprati: [], passiRimanenti };
  ctx.eventi.push({ tipo: 'negozioAperto', giocatore: g.id, casella: casella.id, offerte });
  return true;
}

/** Usabili che quel negozio può offrire, con il loro peso nell'area. Il Fulmine non si vende a chi è primo. */
function candidatiNegozio(stato: StatoPartita, g: Giocatore, area: Area): { id: string; prezzo: number; peso: number }[] {
  const pesi = stato.contenuti.assortimento[area] ?? {};
  const primo = ePrimo(stato, g);
  return stato.contenuti.usabili.flatMap((u) => {
    if (u.prezzo === null) return [];
    if (u.tipo === 'fulmine' && primo) return [];
    const peso = Object.hasOwn(pesi, u.id) ? pesi[u.id]! : 1;
    return peso > 0 ? [{ id: u.id, prezzo: u.prezzo, peso }] : [];
  });
}

/** Pesca `quanti` elementi diversi, ognuno con probabilità proporzionale al suo peso. */
function pescaPesata<T extends { peso: number }>(rng: Generatore, lista: T[], quanti: number): T[] {
  const rimasti = [...lista];
  const scelti: T[] = [];
  while (scelti.length < quanti && rimasti.length > 0) {
    const totale = rimasti.reduce((a, b) => a + b.peso, 0);
    let soglia = rng.numero() * totale;
    let indice = rimasti.findIndex((x) => (soglia -= x.peso) < 0);
    if (indice < 0) indice = rimasti.length - 1;
    scelti.push(rimasti.splice(indice, 1)[0]!);
  }
  return scelti;
}

/** Compra un usabile già controllato (in offerta, pagabile, posto libero). */
export function compra(ctx: Contesto, g: Giocatore, id: string, costo: number): void {
  const fase = ctx.stato.fase;
  if (fase.tipo !== 'negozio') throw new Error('fase sbagliata');
  cambiaMonete(ctx, g, -costo);
  g.moneteSpese += costo;
  g.usabili.push(id);
  fase.comprati.push(id);
  ctx.eventi.push({ tipo: 'acquisto', giocatore: g.id, usabile: id, prezzo: costo });
}

export function esciNegozio(ctx: Contesto, g: Giocatore): void {
  const fase = ctx.stato.fase;
  if (fase.tipo !== 'negozio') throw new Error('fase sbagliata');
  ctx.stato.fase = { tipo: 'attesaTiro' };
  muovi(ctx, g, fase.passiRimanenti, 'tiro', null);
}

// ======================= USABILI =======================

/**
 * Usa un usabile non-dado prima del tiro. Restituisce false se non si può usare così
 * (es. nessun bersaglio valido): in quel caso lo stato non è stato toccato.
 */
export function usaUsabile(ctx: Contesto, g: Giocatore, id: string, bersaglio: string | undefined): boolean {
  const stato = ctx.stato;
  const def = definizioneUsabile(stato, id);
  if (!def) return false;
  switch (def.tipo) {
    case 'trappola': {
      if (stato.trappole.some((t) => t.casella === g.posizione)) return false;
      stato.trappole.push({ casella: g.posizione, proprietario: g.id });
      consuma(ctx, g, id);
      ctx.eventi.push({ tipo: 'trappolaPiazzata', giocatore: g.id, casella: g.posizione });
      return true;
    }
    case 'scambio': {
      const altro = stato.giocatori.find((x) => x.id === bersaglio && x.id !== g.id);
      if (!altro) return false;
      consuma(ctx, g, id);
      [g.posizione, altro.posizione] = [altro.posizione, g.posizione];
      g.storia = [];
      altro.storia = [];
      ctx.eventi.push({ tipo: 'scambio', giocatore: g.id, con: altro.id });
      return true;
    }
    case 'portaleTascabile': {
      const destinazione = piuVicinaAvanti(stato, g.posizione, (c) => {
        const tipo = casellaObbligatoria(stato.mappa, c).tipo;
        return tipo === 'santuario' || tipo === 'leva';
      });
      if (destinazione === null) return false;
      consuma(ctx, g, id);
      teletrasporta(ctx, g, destinazione);
      return true;
    }
    case 'fulmine': {
      const massimo = Math.max(...stato.giocatori.map((x) => x.gloria));
      const colpiti = stato.giocatori.filter((x) => x.id !== g.id && x.gloria === massimo);
      if (colpiti.length === 0) return false;
      consuma(ctx, g, id);
      ctx.eventi.push({ tipo: 'fulmine', giocatore: g.id, colpiti: colpiti.map((x) => x.id) });
      for (const x of colpiti) cambiaMonete(ctx, x, -stato.contenuti.regole.fulmine.monete);
      return true;
    }
    default:
      // I dadi si usano con "tira"; lo Scudo si attiva da solo sulla prossima Sfortuna.
      return false;
  }
}

function consuma(ctx: Contesto, g: Giocatore, id: string): void {
  togliUsabile(g, id);
  ctx.stato.usabileUsato = true;
  ctx.eventi.push({ tipo: 'usabileUsato', giocatore: g.id, usabile: id });
}

function togliUsabile(g: Giocatore, id: string): void {
  const i = g.usabili.indexOf(id);
  if (i >= 0) g.usabili.splice(i, 1);
}

/** Chi si ferma sulla trappola di un altro gli paga le Monete (quelle che ha). */
function scattaTrappola(ctx: Contesto, g: Giocatore): void {
  const stato = ctx.stato;
  const i = stato.trappole.findIndex((t) => t.casella === g.posizione && t.proprietario !== g.id);
  if (i < 0) return;
  const trappola = stato.trappole.splice(i, 1)[0]!;
  const proprietario = stato.giocatori.find((x) => x.id === trappola.proprietario);
  const monete = Math.min(g.monete, stato.contenuti.regole.trappola.monete);
  ctx.eventi.push({ tipo: 'trappolaScattata', giocatore: g.id, proprietario: trappola.proprietario, casella: trappola.casella, monete });
  cambiaMonete(ctx, g, -monete);
  if (proprietario) cambiaMonete(ctx, proprietario, monete);
}

// ======================= CASELLE ED EFFETTI =======================

/** Effetto della casella su cui ci si ferma col tiro. */
function attivaCasella(ctx: Contesto, g: Giocatore): void {
  const casella = casellaObbligatoria(ctx.stato.mappa, g.posizione);
  switch (casella.tipo) {
    case 'fortuna':
    case 'sfortuna': {
      if (casella.tipo === 'sfortuna' && g.usabili.includes('scudo')) {
        togliUsabile(g, 'scudo');
        ctx.eventi.push({ tipo: 'scudoUsato', giocatore: g.id });
        fineTurno(ctx, g);
        return;
      }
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
      // Creature (tappa 5) e Santuario (tappa 6) arriveranno più avanti.
      fineTurno(ctx, g);
  }
}

export function usaPortale(ctx: Contesto, g: Giocatore, usa: boolean): void {
  const fase = ctx.stato.fase;
  if (fase.tipo !== 'sceltaPortale') throw new Error('fase sbagliata');
  if (usa) {
    cambiaMonete(ctx, g, -fase.prezzo);
    teletrasporta(ctx, g, fase.destinazione);
  }
  fineTurno(ctx, g);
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

export function risolviEvento(ctx: Contesto, g: Giocatore, idEvento: string, scelta: 'sicura' | 'rischiosa'): void {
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
      case 'statistica':
        cambiaStatistica(ctx, g, e.statistica, e.valore);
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
  if (movimento?.tipo === 'indietreggia') {
    indietreggia(ctx, g, movimento.passi);
    fermati(ctx, g, 'effetto');
    return;
  }
  fineTurno(ctx, g);
}

export function cambiaMonete(ctx: Contesto, g: Giocatore, valore: number): void {
  const prima = g.monete;
  g.monete = Math.max(0, g.monete + valore);
  if (valore !== 0) ctx.eventi.push({ tipo: 'monete', giocatore: g.id, variazione: g.monete - prima, totale: g.monete });
}

function cambiaGloria(ctx: Contesto, g: Giocatore, valore: number): void {
  const prima = g.gloria;
  g.gloria = Math.max(0, g.gloria + valore);
  ctx.eventi.push({ tipo: 'gloria', giocatore: g.id, variazione: g.gloria - prima, totale: g.gloria });
}

/** Statistiche tra 0 e il massimo. Più Astuzia dà subito anche gli aggiusti in più. */
function cambiaStatistica(ctx: Contesto, g: Giocatore, statistica: Statistica, valore: number): void {
  const prima = g[statistica];
  g[statistica] = Math.min(ctx.stato.contenuti.regole.statisticaMassima, Math.max(0, prima + valore));
  const variazione = g[statistica] - prima;
  if (statistica === 'astuzia') g.aggiusti = Math.max(0, Math.min(g.astuzia, g.aggiusti + variazione));
  ctx.eventi.push({ tipo: 'statistica', giocatore: g.id, statistica, variazione, totale: g[statistica] });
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
export function fineTurno(ctx: Contesto, g: Giocatore): void {
  const stato = ctx.stato;
  ctx.eventi.push({ tipo: 'turnoFinito', giocatore: g.id });
  stato.fase = { tipo: 'attesaTiro' };
  stato.usabileUsato = false;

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

/** Dove porterebbe un aggiusto (per anteprima e bot): si ferma al primo bivio. */
export function arrivoConAggiusto(stato: StatoPartita, g: Giocatore, valore: number, aggiusto: number) {
  return anteprimaArrivo(stato, g.posizione, valore + aggiusto);
}
