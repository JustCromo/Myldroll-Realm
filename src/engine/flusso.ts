/**
 * Regole del turno: movimento, caselle, negozio, usabili, effetti, fine turno.
 * Tutte le funzioni lavorano su una COPIA dello stato (dentro il Contesto) e annotano gli eventi.
 * `partita.ts` controlla le azioni prima di chiamarle.
 */
import { Generatore } from './casuale.ts';
import { esitoSfida } from './draghi.ts';
import { anteprimaArrivo, casellaObbligatoria, piuVicinaAvanti, primoPrecedente, successiviAttuali } from './mappa.ts';
import type {
  Casella,
  Area,
  ContestoBonus,
  DefinizioneUsabile,
  Effetto,
  EffettoReliquia,
  EventoGioco,
  Giocatore,
  DefinizioneDrago,
  DefinizioneCreatura,
  DefinizionePresagio,
  DragoInPartita,
  ModificatorePresagio,
  MisuraTitolo,
  MotivoMovimento,
  Rarita,
  SfidaInCorso,
  Statistica,
  StatoPartita,
  StatoReame,
  ZonaReame,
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

// ---------- Presagio ----------

export function definizionePresagio(stato: StatoPartita): DefinizionePresagio | undefined {
  return stato.presagio === null ? undefined : stato.contenuti.presagi.find((p) => p.id === stato.presagio);
}

/** Modificatori del Presagio della partita di quel tipo. */
export function modificatori<T extends ModificatorePresagio['tipo']>(stato: StatoPartita, tipo: T): Extract<ModificatorePresagio, { tipo: T }>[] {
  return (definizionePresagio(stato)?.modificatori ?? []).filter((m): m is Extract<ModificatorePresagio, { tipo: T }> => m.tipo === tipo);
}

function sommaModificatori(stato: StatoPartita, tipo: 'sogliaCreature' | 'gloriaCreatura' | 'movimento' | 'probabilitaReliquia' | 'moneteIniziali'): number {
  return modificatori(stato, tipo).reduce((a, m) => a + m.valore, 0);
}

/** Soglia di una creatura con il Presagio (minimo 2). */
export function sogliaCreatura(stato: StatoPartita, c: DefinizioneCreatura): number {
  return Math.max(2, c.soglia + sommaModificatori(stato, 'sogliaCreature'));
}

/** Passi in più a ogni movimento col dado (Presagio). */
export function bonusMovimento(stato: StatoPartita): number {
  return sommaModificatori(stato, 'movimento');
}

/** Usabili che il Presagio toglie dal gioco (niente negozio, niente premi). */
export function usabileEscluso(stato: StatoPartita, id: string): boolean {
  return modificatori(stato, 'escludiUsabili').some((m) => m.usabili.includes(id));
}

export function moneteIniziali(contenuti: StatoPartita['contenuti'], presagio: string | null): number {
  const p = contenuti.presagi.find((x) => x.id === presagio);
  return (p?.modificatori ?? []).reduce((a, m) => a + (m.tipo === 'moneteIniziali' ? m.valore : 0), 0);
}

/** Monete guadagnate su una casella: Drago d'Oro (nelle sue zone) e Presagio (mai meno di 1). */
function moneteDaCasella(stato: StatoPartita, valore: number, casella: string): number {
  const percentuale = modificatori(stato, 'moneteCaselle').reduce((a, m) => a + m.percentuale, 0);
  const oro = nelReame(stato, casella) ? moltiplicatoreOro(stato) : 1;
  return Math.max(1, Math.floor((valore * oro * (100 + percentuale)) / 100));
}

// ---------- rimonta ----------

/** Ultimo in Gloria (da solo o a pari merito), purché non siano tutti pari. */
export function eUltimo(stato: StatoPartita, g: Giocatore): boolean {
  const glorie = stato.giocatori.map((x) => x.gloria);
  const minimo = Math.min(...glorie);
  return g.gloria === minimo && Math.max(...glorie) > minimo;
}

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

// ======================= RELIQUIE (effetti passivi) =======================

/** Reliquie del giocatore con un effetto di quel tipo, nell'ordine in cui le ha prese. */
export function reliquieCon<T extends EffettoReliquia['tipo']>(
  stato: StatoPartita,
  g: Giocatore,
  tipo: T,
): { id: string; effetto: Extract<EffettoReliquia, { tipo: T }> }[] {
  return g.reliquie.flatMap((id) => {
    const r = stato.contenuti.reliquie.find((x) => x.id === id);
    return r && r.effetto.tipo === tipo ? [{ id, effetto: r.effetto as Extract<EffettoReliquia, { tipo: T }> }] : [];
  });
}

/** Somma del campo `valore` delle reliquie di quel tipo. */
function sommaValori(stato: StatoPartita, g: Giocatore, tipo: 'aggiustiExtra' | 'gloriaCreatura' | 'moneteCreatura' | 'moneteVia' | 'scontoNegozio' | 'scontoFuga'): number {
  return reliquieCon(stato, g, tipo).reduce((a, r) => a + r.effetto.valore, 0);
}

/** Bonus delle reliquie ai tiri di quel tipo. */
export function bonusReliquie(stato: StatoPartita, g: Giocatore, contesto: ContestoBonus): number {
  return reliquieCon(stato, g, 'bonusTiro')
    .filter((r) => r.effetto.contesto === contesto)
    .reduce((a, r) => a + r.effetto.valore, 0);
}

/** Aggiusti massimi: Astuzia più le reliquie. */
export function maxAggiusti(stato: StatoPartita, g: Giocatore): number {
  return g.astuzia + sommaValori(stato, g, 'aggiustiExtra');
}

/** Prezzo di un usabile per questo giocatore (sconti delle reliquie, minimo 1); null = non si vende. */
export function prezzoPer(stato: StatoPartita, g: Giocatore, id: string): number | null {
  const base = definizioneUsabile(stato, id)?.prezzo;
  if (base === null || base === undefined) return null;
  if (usabileEscluso(stato, id)) return null;
  const percentuale = modificatori(stato, 'prezzi').reduce((a, m) => a + m.percentuale, 0);
  const conPresagio = Math.ceil((base * (100 + percentuale)) / 100);
  const r = reameAttivo(stato);
  const rincarato = r?.tipo === 'oro' && nelReame(stato, g.posizione) ? Math.ceil((conPresagio * (100 + r.rincaro)) / 100) : conPresagio;
  return Math.max(1, rincarato - sommaValori(stato, g, 'scontoNegozio'));
}

/** Monete per fuggire da una creatura. */
export function costoFuga(stato: StatoPartita, g: Giocatore): number {
  return Math.max(0, stato.contenuti.regole.creature.fuga - sommaValori(stato, g, 'scontoFuga'));
}

/** Bonus totale al tiro contro una creatura (Forza + reliquie). */
export function bonusCreatura(stato: StatoPartita, g: Giocatore): number {
  return g.forza + bonusReliquie(stato, g, 'creatura');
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
  for (const r of reliquieCon(ctx.stato, g, 'moneteSuTiro')) {
    if (r.effetto.faccia !== valore) continue;
    ctx.eventi.push({ tipo: 'reliquiaAttivata', giocatore: g.id, reliquia: r.id });
    cambiaMonete(ctx, g, r.effetto.monete);
  }

  dopoIlTiro(ctx, g, valore, dado, facce, quanti);
}

/** Dopo il tiro: se si può aggiustare o ritirare si chiede, altrimenti si parte. */
function dopoIlTiro(ctx: Contesto, g: Giocatore, valore: number, dado: string, facce: number, quanti: number): void {
  const ritiro = ritiriDisponibili(ctx.stato, g) > 0;
  if (g.aggiusti > 0 || ritiro) {
    ctx.stato.fase = { tipo: 'sceltaAggiusto', valore, dado, facce, quanti, ritiro };
    return;
  }
  parti(ctx, g, valore, 0);
}

/** Il tiro conta per le sfide dei draghi presenti, poi si parte. */
function parti(ctx: Contesto, g: Giocatore, valore: number, aggiusto: number): void {
  registraTiroSfida(ctx, g, valore);
  const bonus = bonusMovimento(ctx.stato);
  if (bonus !== 0) ctx.eventi.push({ tipo: 'bonusMovimento', giocatore: g.id, valore: bonus });
  muovi(ctx, g, Math.max(1, valore + aggiusto + bonus), 'tiro', null);
}

/** Applica l'aggiusto scelto (già controllato) e parte. */
export function muoviConAggiusto(ctx: Contesto, g: Giocatore, aggiusto: number): void {
  const fase = ctx.stato.fase;
  if (fase.tipo !== 'sceltaAggiusto') throw new Error('fase sbagliata');
  if (aggiusto !== 0) {
    g.aggiusti -= Math.abs(aggiusto);
    ctx.eventi.push({ tipo: 'aggiustoUsato', giocatore: g.id, aggiusto, passi: fase.valore + aggiusto });
  }
  ctx.stato.fase = { tipo: 'attesaTiro' };
  parti(ctx, g, fase.valore, aggiusto);
}

/** Ritiri del dado ancora disponibili in questo giro (reliquie "ritiro"). */
export function ritiriDisponibili(stato: StatoPartita, g: Giocatore): number {
  return reliquieCon(stato, g, 'ritiro').reduce((a, r) => a + r.effetto.volte, 0) - g.ritiriUsati;
}

/** Ritira lo stesso dado (già controllato che si possa): vale il nuovo risultato. */
export function ritira(ctx: Contesto, g: Giocatore): void {
  const fase = ctx.stato.fase;
  if (fase.tipo !== 'sceltaAggiusto') throw new Error('fase sbagliata');
  g.ritiriUsati++;
  ctx.eventi.push({ tipo: 'dadoRitirato', giocatore: g.id });
  const tiri = Array.from({ length: fase.quanti }, () => ctx.rng.dado(fase.facce));
  const valore = tiri.reduce((a, b) => a + b, 0);
  ctx.eventi.push({ tipo: 'dadoTirato', giocatore: g.id, dado: fase.dado, facce: fase.facce, tiri, valore });
  dopoIlTiro(ctx, g, valore, fase.dado, fase.facce, fase.quanti);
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
      const base = ctx.stato.contenuti.regole.via;
      const extra = modificatori(ctx.stato, 'via');
      const bonus = {
        gloria: Math.max(0, base.gloria + extra.reduce((a, m) => a + m.gloria, 0)),
        monete: Math.max(0, base.monete + extra.reduce((a, m) => a + m.monete, 0)),
      };
      g.giri++;
      ctx.eventi.push({ tipo: 'passaggioVia', giocatore: g.id, gloria: bonus.gloria, monete: bonus.monete });
      if (bonus.gloria > 0) cambiaGloria(ctx, g, bonus.gloria);
      cambiaMonete(ctx, g, bonus.monete);
      for (const r of reliquieCon(ctx.stato, g, 'moneteVia')) {
        ctx.eventi.push({ tipo: 'reliquiaAttivata', giocatore: g.id, reliquia: r.id });
        cambiaMonete(ctx, g, r.effetto.valore);
      }
      g.ritiriUsati = 0;
      const massimo = maxAggiusti(ctx.stato, g);
      if (g.aggiusti < massimo) {
        g.aggiusti = massimo;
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
  const reame = ctx.stato.reame;
  // Gelo: sul ghiaccio si scivola avanti di una casella (una volta sola).
  if (motivo === 'tiro' && reame?.ghiaccio.includes(g.posizione)) {
    const avanti = successiviAttuali(ctx.stato, g.posizione);
    if (avanti.length === 1) {
      ctx.eventi.push({ tipo: 'scivolata', giocatore: g.id, casella: g.posizione });
      passoAvanti(ctx, g, avanti[0]!);
    }
  }
  ctx.eventi.push({ tipo: 'fermato', giocatore: g.id, casella: g.posizione });
  // Ombra: la casella ora è scoperta per tutti.
  if (reame && !reame.scoperte.includes(g.posizione)) reame.scoperte.push(g.posizione);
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
  const candidati = candidatiNegozio(ctx.stato, g, casella.area);
  // Se non può comprare niente (posti pieni o Monete che non bastano), non lo si ferma per niente.
  if (
    g.usabili.length >= ctx.stato.contenuti.regole.maxUsabili ||
    candidati.length === 0 ||
    g.monete < Math.min(...candidati.map((c) => c.prezzo))
  ) {
    passaSenzaComprare(ctx, g);
    return false;
  }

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
    const costo = prezzoPer(stato, g, u.id);
    if (costo === null) return [];
    if (u.tipo === 'fulmine' && primo) return [];
    const peso = Object.hasOwn(pesi, u.id) ? pesi[u.id]! : 1;
    return peso > 0 ? [{ id: u.id, prezzo: costo, peso }] : [];
  });
}

/** Reliquie che danno Monete passando da un Negozio senza comprare. */
function passaSenzaComprare(ctx: Contesto, g: Giocatore): void {
  for (const r of reliquieCon(ctx.stato, g, 'moneteNegozio')) {
    ctx.eventi.push({ tipo: 'reliquiaAttivata', giocatore: g.id, reliquia: r.id });
    cambiaMonete(ctx, g, r.effetto.monete);
  }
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
  if (fase.comprati.length === 0) passaSenzaComprare(ctx, g);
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
      const trasformazione = reameAttivo(ctx.stato);
      const zona = nelReame(ctx.stato, casella.id);
      if (casella.tipo === 'sfortuna' && zona && trasformazione?.tipo === 'brace' && trasformazione.moneteBruciate > 0) {
        ctx.eventi.push({ tipo: 'braceBrucia', giocatore: g.id });
        cambiaMonete(ctx, g, -trasformazione.moneteBruciate);
      }
      const rigoglio = casella.tipo === 'fortuna' && zona && trasformazione?.tipo === 'rigoglio' ? trasformazione.bonus : 0;
      // Rimonta: chi è ultimo in Gloria prende qualche Moneta sulle Fortune e ha Sfortune più leggere.
      let rimonta = 0;
      if (eUltimo(ctx.stato, g)) {
        const aiuti = ctx.stato.contenuti.regole.rimonta;
        if (casella.tipo === 'fortuna' && aiuti.moneteFortuna > 0) {
          ctx.eventi.push({ tipo: 'aiutoRimonta', giocatore: g.id, aiuto: 'monete', valore: aiuti.moneteFortuna });
          cambiaMonete(ctx, g, aiuti.moneteFortuna);
        }
        if (casella.tipo === 'sfortuna' && aiuti.bonusSfortuna > 0) {
          ctx.eventi.push({ tipo: 'aiutoRimonta', giocatore: g.id, aiuto: 'sfortuna', valore: aiuti.bonusSfortuna });
          rimonta = aiuti.bonusSfortuna;
        }
      }
      const dado = ctx.rng.dado(12);
      const bonus = g.fortuna + bonusReliquie(ctx.stato, g, casella.tipo) + rigoglio + rimonta;
      const totale = Math.min(12, dado + bonus);
      ctx.eventi.push({ tipo: 'tiroTabella', giocatore: g.id, tabella: casella.tipo, dado, bonus, totale });
      const riga = ctx.stato.contenuti.tabelle[casella.tipo].find((r) => totale >= r.da && totale <= r.a);
      applicaEffetti(ctx, g, riga ? riga.effetti : [{ tipo: 'nulla' }]);
      return;
    }
    case 'evento': {
      const ids = ctx.stato.contenuti.eventi.filter((e) => e.area === casella.area).map((e) => e.id);
      const evento = pescaDaMazzo(ctx, ctx.stato.mazziEventi, casella.area, ids);
      ctx.stato.fase = { tipo: 'sceltaEvento', evento };
      ctx.eventi.push({ tipo: 'eventoPescato', giocatore: g.id, evento });
      return;
    }
    case 'creatura': {
      const ids = ctx.stato.contenuti.creature.filter((c) => c.area === casella.area).map((c) => c.id);
      const creatura = pescaDaMazzo(ctx, ctx.stato.mazziCreature, casella.area, ids);
      ctx.stato.fase = { tipo: 'sceltaCreatura', creatura };
      ctx.eventi.push({ tipo: 'creaturaIncontrata', giocatore: g.id, creatura });
      return;
    }
    case 'leva': {
      const scorciatoia = casella.leva;
      if (scorciatoia !== undefined && !ctx.stato.scorciatoieAperte.includes(scorciatoia)) {
        ctx.stato.scorciatoieAperte.push(scorciatoia);
        ctx.eventi.push({ tipo: 'scorciatoiaAperta', giocatore: g.id, scorciatoia });
        const leva = ctx.stato.contenuti.regole.leva.monete;
        if (leva > 0) cambiaMonete(ctx, g, moneteDaCasella(ctx.stato, leva, g.posizione));
      }
      fineTurno(ctx, g);
      return;
    }
    case 'santuario':
      visitaSantuario(ctx, g, casella.id);
      fineTurno(ctx, g);
      return;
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

/** Pesca dal mazzo dell'area (eventi o creature); quando il mazzo finisce si rimescola con `tutti`. */
function pescaDaMazzo(ctx: Contesto, mazzi: Partial<Record<Area, string[]>>, area: Area, tutti: string[]): string {
  let mazzo = mazzi[area];
  if (!mazzo || mazzo.length === 0) mazzo = mescola(ctx.rng, tutti);
  const pescato = mazzo.pop();
  if (pescato === undefined) throw new Error('mazzo vuoto');
  mazzi[area] = mazzo;
  return pescato;
}

// ======================= CREATURE E RELIQUIE =======================

export function affrontaCreatura(ctx: Contesto, g: Giocatore, scelta: 'combatti' | 'fuggi'): void {
  const fase = ctx.stato.fase;
  if (fase.tipo !== 'sceltaCreatura') throw new Error('fase sbagliata');
  const creatura = ctx.stato.contenuti.creature.find((c) => c.id === fase.creatura);
  if (!creatura) throw new Error('stato di partita incoerente');

  if (scelta === 'fuggi') {
    const monete = costoFuga(ctx.stato, g);
    ctx.eventi.push({ tipo: 'fuga', giocatore: g.id, creatura: creatura.id, monete });
    cambiaMonete(ctx, g, -monete);
    fineTurno(ctx, g);
    return;
  }

  const dado = ctx.rng.dado(12);
  const bonus = bonusCreatura(ctx.stato, g);
  const totale = dado + bonus;
  const soglia = sogliaCreatura(ctx.stato, creatura);
  const riuscito = totale >= soglia;
  ctx.eventi.push({ tipo: 'tiroCreatura', giocatore: g.id, creatura: creatura.id, dado, bonus, totale, soglia, riuscito });
  if (!riuscito) {
    applicaEffetti(ctx, g, creatura.sconfitta);
    return;
  }
  g.creatureBattute++;
  ctx.eventi.push({ tipo: 'creaturaBattuta', giocatore: g.id, creatura: creatura.id });
  const premio: Effetto[] = [];
  const gloriaExtra = reliquieCon(ctx.stato, g, 'gloriaCreatura');
  const moneteExtra = reliquieCon(ctx.stato, g, 'moneteCreatura');
  for (const r of [...gloriaExtra, ...moneteExtra]) ctx.eventi.push({ tipo: 'reliquiaAttivata', giocatore: g.id, reliquia: r.id });
  const moltiplicatore = modificatori(ctx.stato, 'premiCreature').reduce((a, m) => a * m.moltiplicatore, 1);
  const gloria =
    creatura.gloria * moltiplicatore + sommaModificatori(ctx.stato, 'gloriaCreatura') + gloriaExtra.reduce((a, r) => a + r.effetto.valore, 0);
  const monete = creatura.monete * moltiplicatore + moneteExtra.reduce((a, r) => a + r.effetto.valore, 0);
  if (gloria > 0) premio.push({ tipo: 'gloria', valore: gloria });
  if (monete > 0) premio.push({ tipo: 'monete', valore: monete });
  // La reliquia si tira solo se la creatura può darla (così il caso non cambia per le altre).
  if (creatura.reliquia > 0 && ctx.rng.intero(1, 100) <= probabilitaReliquia(ctx.stato, creatura)) premio.push({ tipo: 'reliquia', rara: creatura.reliquiaRara });
  applicaEffetti(ctx, g, premio.length > 0 ? premio : [{ tipo: 'nulla' }]);
}

/** Probabilità (%) di trovare una reliquia battendo la creatura, con il Presagio. */
export function probabilitaReliquia(stato: StatoPartita, c: DefinizioneCreatura): number {
  return c.reliquia > 0 ? Math.max(0, Math.min(100, c.reliquia + sommaModificatori(stato, 'probabilitaReliquia'))) : 0;
}

/** Reliquie che si possono ancora trovare: nessuno le ha; le rare solo se `rara`. */
function reliquieDisponibili(stato: StatoPartita, rara: boolean): string[] {
  const prese = new Set(stato.giocatori.flatMap((x) => x.reliquie));
  return stato.contenuti.reliquie
    .filter((r) => r.drago === null && !prese.has(r.id) && (rara || !r.rara))
    .map((r) => r.id);
}

/** Pesca le reliquie da offrire e chiede la scelta. False se non ce ne sono più. */
function offriReliquia(ctx: Contesto, g: Giocatore, rara: boolean): boolean {
  const disponibili = mescola(ctx.rng, reliquieDisponibili(ctx.stato, rara));
  const opzioni = disponibili.slice(0, ctx.stato.contenuti.regole.reliquie.offerte);
  if (opzioni.length === 0) return false;
  ctx.stato.fase = { tipo: 'sceltaReliquia', opzioni };
  ctx.eventi.push({ tipo: 'reliquiaOfferta', giocatore: g.id, opzioni });
  return true;
}

/** Scelta già controllata: prende la reliquia (scartandone una se serve) oppure nessuna. */
export function scegliReliquia(ctx: Contesto, g: Giocatore, reliquia: string | null, scarta: string | undefined): void {
  if (reliquia === null) {
    ctx.eventi.push({ tipo: 'reliquiaRifiutata', giocatore: g.id });
  } else {
    if (scarta !== undefined) {
      g.reliquie = g.reliquie.filter((r) => r !== scarta);
      ctx.eventi.push({ tipo: 'reliquiaScartata', giocatore: g.id, reliquia: scarta });
    }
    g.reliquie.push(reliquia);
    ctx.eventi.push({ tipo: 'reliquiaOttenuta', giocatore: g.id, reliquia });
  }
  // Gli aggiusti seguono il nuovo massimo: la Bussola dà subito il suo aggiusto, scartarla lo toglie.
  const massimo = maxAggiusti(ctx.stato, g);
  const extraNuovo = reliquia !== null ? reliquieCon(ctx.stato, g, 'aggiustiExtra').find((r) => r.id === reliquia) : undefined;
  if (extraNuovo) g.aggiusti += extraNuovo.effetto.valore;
  g.aggiusti = Math.min(g.aggiusti, massimo);
  fineTurno(ctx, g);
}

export function risolviEvento(ctx: Contesto, g: Giocatore, idEvento: string, scelta: 'sicura' | 'rischiosa'): void {
  const evento = ctx.stato.contenuti.eventi.find((e) => e.id === idEvento);
  if (!evento) throw new Error('stato di partita incoerente');
  ctx.eventi.push({ tipo: 'eventoScelto', giocatore: g.id, evento: idEvento, scelta });
  if (scelta === 'sicura') {
    applicaEffetti(ctx, g, evento.sicura);
    return;
  }
  g.eventiRischiosi++;
  const r = evento.rischiosa;
  const dado = ctx.rng.dado(12);
  const bonus = (r.statistica ? g[r.statistica] : 0) + bonusReliquie(ctx.stato, g, 'evento');
  const totale = dado + bonus;
  const riuscito = totale >= r.soglia;
  ctx.eventi.push({ tipo: 'tiroEvento', giocatore: g.id, dado, bonus, totale, soglia: r.soglia, riuscito });
  applicaEffetti(ctx, g, riuscito ? r.successo : r.fallimento);
}

/** Applica gli effetti in ordine; l'eventuale movimento per ultimo. Poi il turno finisce. */
function applicaEffetti(ctx: Contesto, g: Giocatore, effetti: Effetto[]): void {
  let movimento: Extract<Effetto, { tipo: 'avanza' | 'indietreggia' }> | null = null;
  let reliquia: Extract<Effetto, { tipo: 'reliquia' }> | null = null;
  for (const e of effetti) {
    switch (e.tipo) {
      case 'monete':
        // Drago dell'Oro: le Monete guadagnate dalle caselle si moltiplicano.
        cambiaMonete(ctx, g, e.valore > 0 ? moneteDaCasella(ctx.stato, e.valore, g.posizione) : e.valore);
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
      case 'reliquia':
        reliquia = e;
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
  // Reliquia e movimento non stanno mai insieme (lo controllano gli schemi).
  if (reliquia && offriReliquia(ctx, g, reliquia.rara)) return;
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
  if (statistica === 'astuzia') g.aggiusti = Math.max(0, Math.min(maxAggiusti(ctx.stato, g), g.aggiusti + variazione));
  ctx.eventi.push({ tipo: 'statistica', giocatore: g.id, statistica, variazione, totale: g[statistica] });
}

function daiUsabile(ctx: Contesto, g: Giocatore, rarita: Rarita): void {
  const candidati = ctx.stato.contenuti.usabili.filter((u) => u.rarita === rarita && !usabileEscluso(ctx.stato, u.id));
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
  // Prima i premi da scegliere (sfida del drago completata in questo turno).
  while (g.premiInSospeso.length > 0) {
    const premio = g.premiInSospeso.shift()!;
    if (premio.tipo === 'statistica') {
      stato.fase = { tipo: 'sceltaStatistica' };
      return;
    }
    if (offriReliquiaDrago(ctx, g, premio.drago)) return;
  }
  ctx.eventi.push({ tipo: 'turnoFinito', giocatore: g.id });
  stato.fase = { tipo: 'attesaTiro' };
  stato.usabileUsato = false;

  for (;;) {
    stato.indiceGiocatore++;
    if (stato.indiceGiocatore >= stato.giocatori.length) {
      stato.indiceGiocatore = 0;
      if (stato.turno >= stato.turniTotali) {
        assegnaTitoli(ctx);
        stato.fase = { tipo: 'finita' };
        ctx.eventi.push({ tipo: 'partitaFinita' });
        return;
      }
      stato.turno++;
      ctx.eventi.push({ tipo: 'nuovoTurno', turno: stato.turno });
      inizioTurno(ctx);
    }
    const prossimo = stato.giocatori[stato.indiceGiocatore]!;
    if (prossimo.turniDaSaltare <= 0) return;
    prossimo.turniDaSaltare--;
    ctx.eventi.push({ tipo: 'turnoSaltato', giocatore: prossimo.id });
  }
}

/** Valore di un giocatore per la misura di un titolo. */
export function misuraTitolo(g: Giocatore, misura: MisuraTitolo): number {
  switch (misura) {
    case 'creatureBattute':
      return g.creatureBattute;
    case 'casellePercorse':
      return g.casellePercorse;
    case 'moneteSpese':
      return g.moneteSpese;
    case 'sfideCompletate':
      return g.sfideCompletate.length;
    case 'reliquie':
      return g.reliquie.length;
    case 'moneteFinali':
      return g.monete;
    case 'eventiRischiosi':
      return g.eventiRischiosi;
    case 'giri':
      return g.giri;
  }
}

/** Chi è in testa per un titolo (tutti i pari merito); nessuno se il massimo è 0. */
export function inTestaPerTitolo(stato: StatoPartita, idTitolo: string): { giocatori: Giocatore[]; valore: number } {
  const def = stato.contenuti.titoli.find((t) => t.id === idTitolo);
  if (!def) return { giocatori: [], valore: 0 };
  const valori = stato.giocatori.map((g) => misuraTitolo(g, def.misura));
  const massimo = Math.max(...valori);
  if (massimo <= 0) return { giocatori: [], valore: 0 };
  return { giocatori: stato.giocatori.filter((_g, i) => valori[i] === massimo), valore: massimo };
}

/** Fine partita: ogni titolo in palio dà Gloria a chi è in testa (a pari merito, a tutti). */
function assegnaTitoli(ctx: Contesto): void {
  const gloria = ctx.stato.contenuti.regole.titoli.gloria;
  for (const titolo of ctx.stato.titoli) {
    const { giocatori, valore } = inTestaPerTitolo(ctx.stato, titolo);
    if (giocatori.length === 0) continue;
    ctx.eventi.push({ tipo: 'titoloAssegnato', titolo, giocatori: giocatori.map((g) => g.id), valore, gloria });
    for (const g of giocatori) cambiaGloria(ctx, g, gloria);
  }
}

/** Dove porterebbe un aggiusto (per anteprima e bot): si ferma al primo bivio. */
export function arrivoConAggiusto(stato: StatoPartita, g: Giocatore, valore: number, aggiusto: number) {
  return anteprimaArrivo(stato, g.posizione, passiDelTiro(stato, valore, aggiusto));
}

/** Passi davvero fatti con un tiro: valore, aggiusto e Presagio. */
export function passiDelTiro(stato: StatoPartita, valore: number, aggiusto: number): number {
  return Math.max(1, valore + aggiusto + bonusMovimento(stato));
}

// ======================= DRAGHI =======================

export function definizioneDrago(stato: StatoPartita, id: string): DefinizioneDrago | undefined {
  return stato.contenuti.draghi.find((d) => d.id === id);
}

/** Trasformazione del Drago del Reame, se è già comparso. */
export function reameAttivo(stato: StatoPartita) {
  return stato.reame ? definizioneDrago(stato, stato.reame.drago)?.reame : undefined;
}

function moltiplicatoreOro(stato: StatoPartita): number {
  const r = reameAttivo(stato);
  return r?.tipo === 'oro' ? r.moltiplicatore : 1;
}

/** Risultato più alto possibile in un tiro: il dado più grande fra il d12 e quelli speciali. */
export function facceMassime(stato: StatoPartita): number {
  let massimo = stato.contenuti.regole.dadoBase;
  for (const u of stato.contenuti.usabili) if (eDado(u)) massimo = Math.max(massimo, u.facce * u.quanti);
  return massimo;
}

/** Draghi ora sulla mappa. */
export function draghiPresenti(stato: StatoPartita): DragoInPartita[] {
  return stato.draghi.filter((d) => d.comparso && !d.partito);
}

/** Turni che restano al drago sulla mappa, compreso quello in corso. */
export function turniRimasti(stato: StatoPartita, d: DragoInPartita): number {
  return Math.max(0, d.turno + stato.contenuti.regole.draghi.turniPermanenza - stato.turno);
}

/** Ogni tiro di movimento (con qualsiasi dado) conta per le sfide in corso. */
function registraTiroSfida(ctx: Contesto, g: Giocatore, valore: number): void {
  const regole = ctx.stato.contenuti.regole;
  for (const s of g.sfide) {
    if (s.esito !== 'inCorso') continue;
    const def = definizioneDrago(ctx.stato, s.drago);
    if (!def) continue;
    s.tiri.push(valore);
    s.esito = esitoSfida(def.sfida, s.tiri, regole.draghi.turniPermanenza, facceMassime(ctx.stato));
    ctx.eventi.push({ tipo: 'sfidaTiro', giocatore: g.id, drago: def.id, tiri: [...s.tiri], esito: s.esito });
    if (s.esito === 'fallita') ctx.eventi.push({ tipo: 'sfidaFallita', giocatore: g.id, drago: def.id });
    if (s.esito !== 'riuscita') continue;
    g.sfideCompletate.push(def.id);
    ctx.eventi.push({ tipo: 'sfidaRiuscita', giocatore: g.id, drago: def.id });
    cambiaGloria(ctx, g, regole.draghi.gloriaSfida);
    if (def.statistica) cambiaStatistica(ctx, g, def.statistica, 1);
    else g.premiInSospeso.push({ tipo: 'statistica' });
    if (s.santuario) premiaSantuario(g, s);
  }
}

/** La reliquia del drago: serve la sfida riuscita più una sosta su un suo Santuario, in qualsiasi ordine. */
function premiaSantuario(g: Giocatore, s: SfidaInCorso): void {
  if (s.reliquia) return;
  s.reliquia = true;
  g.premiInSospeso.push({ tipo: 'reliquiaDrago', drago: s.drago });
}

/** Fermo su un Santuario: vale per i draghi presenti che l'hanno acceso e la cui sfida non è fallita. */
function visitaSantuario(ctx: Contesto, g: Giocatore, casella: string): void {
  const accesi = draghiPresenti(ctx.stato)
    .filter((d) => d.santuari.includes(casella))
    .map((d) => d.id);
  const valide = g.sfide.filter((s) => accesi.includes(s.drago) && s.esito !== 'fallita');
  if (valide.length === 0) return;
  ctx.eventi.push({ tipo: 'santuarioRaggiunto', giocatore: g.id, draghi: valide.map((s) => s.drago) });
  for (const s of valide) {
    s.santuario = true;
    if (s.esito === 'riuscita') premiaSantuario(g, s);
  }
}

/** Offre le reliquie del drago che nessuno ha ancora. False se non ne restano. */
function offriReliquiaDrago(ctx: Contesto, g: Giocatore, drago: string): boolean {
  const prese = new Set(ctx.stato.giocatori.flatMap((x) => x.reliquie));
  const opzioni = ctx.stato.contenuti.reliquie.filter((r) => r.drago === drago && !prese.has(r.id)).map((r) => r.id);
  if (opzioni.length === 0) return false;
  ctx.stato.fase = { tipo: 'sceltaReliquia', opzioni };
  ctx.eventi.push({ tipo: 'reliquiaOfferta', giocatore: g.id, opzioni });
  return true;
}

/** Premio "+1 a scelta": la statistica è già controllata. */
export function scegliStatistica(ctx: Contesto, g: Giocatore, statistica: Statistica): void {
  cambiaStatistica(ctx, g, statistica, 1);
  fineTurno(ctx, g);
}

/** Inizio di un nuovo turno: il vento del Reame, poi i draghi che compaiono adesso. */
function inizioTurno(ctx: Contesto): void {
  const stato = ctx.stato;
  const r = reameAttivo(stato);
  if (r?.tipo === 'vento') {
    for (const g of stato.giocatori) {
      // Il vento soffia solo nelle zone del Reame.
      if (!nelReame(stato, g.posizione)) continue;
      const passi = ctx.rng.intero(0, 1) === 0 ? -r.passi : r.passi;
      ctx.eventi.push({ tipo: 'vento', giocatore: g.id, passi });
      if (passi < 0) indietreggia(ctx, g, -passi);
      else
        for (let i = 0; i < passi; i++) {
          const opzioni = successiviAttuali(stato, g.posizione);
          passoAvanti(ctx, g, opzioni[ctx.rng.intero(0, opzioni.length - 1)]!);
        }
    }
  }
  for (const d of draghiPresenti(stato)) {
    if (turniRimasti(stato, d) <= 0) partenzaDrago(ctx, d);
  }
  for (const d of stato.draghi) {
    if (!d.comparso && d.turno <= stato.turno) compareDrago(ctx, d);
  }
}

/** Il drago vola via: le sfide non ancora riuscite falliscono, i Santuari si spengono. */
function partenzaDrago(ctx: Contesto, d: DragoInPartita): void {
  d.partito = true;
  d.santuari = [];
  for (const g of ctx.stato.giocatori) {
    for (const s of g.sfide) {
      if (s.drago === d.id && s.esito === 'inCorso') {
        s.esito = 'fallita';
        ctx.eventi.push({ tipo: 'sfidaFallita', giocatore: g.id, drago: d.id });
      }
    }
    g.sfide = g.sfide.filter((s) => s.drago !== d.id);
  }
  ctx.eventi.push({ tipo: 'dragoPartito', drago: d.id });
}

function compareDrago(ctx: Contesto, d: DragoInPartita): void {
  const stato = ctx.stato;
  const quanti = ctx.rng.intero(stato.contenuti.regole.draghi.santuari.min, stato.contenuti.regole.draghi.santuari.max);
  const santuari = Object.values(stato.mappa.caselle)
    .filter((c) => c.tipo === 'santuario')
    .map((c) => c.id);
  d.santuari = mescola(ctx.rng, santuari).slice(0, quanti);
  d.comparso = true;
  for (const g of stato.giocatori) {
    if (!g.sfideCompletate.includes(d.id)) g.sfide.push({ drago: d.id, tiri: [], esito: 'inCorso', santuario: false, reliquia: false });
  }
  ctx.eventi.push({ tipo: 'dragoComparso', drago: d.id, santuari: [...d.santuari], reame: d.reame });
  if (d.reame) applicaReame(ctx, d.id);
}

/** Il Drago del Reame trasforma la mappa fino alla fine. */
function applicaReame(ctx: Contesto, drago: string): void {
  const stato = ctx.stato;
  const def = definizioneDrago(stato, drago);
  if (!def) return;
  const t = def.reame;
  // Le zone si scelgono prima; maree e frane ne centrano una su un bivio, così hanno sempre effetto.
  const tutte = Object.values(stato.mappa.caselle);
  const biviMappa = tutte.filter((c) => c.successivi.length > 1).map((c) => c.id);
  const { zone, caselle: nelleZone } = scegliZone(ctx, t.tipo === 'maree' || t.tipo === 'frana' ? biviMappa : []);
  const reame: StatoReame = {
    drago,
    zone,
    caselle: nelleZone,
    bivi: [],
    ghiaccio: [],
    chiuse: [],
    scoperte: [stato.mappa.partenza],
  };
  stato.reame = reame;
  const caselle = tutte.filter((c) => nelleZone.includes(c.id));
  const normali = () => mescola(ctx.rng, caselle.filter((c) => c.tipo === 'normale').map((c) => c.id));
  const bivi = () => mescola(ctx.rng, caselle.filter((c) => c.successivi.length > 1).map((c) => c.id));
  const cambiate: { id: string; tipo: Casella['tipo'] }[] = [];
  const cambia = (id: string, tipo: Casella['tipo']) => {
    stato.mappa.caselle[id]!.tipo = tipo;
    cambiate.push({ id, tipo });
  };
  const aperte: string[] = [];
  switch (t.tipo) {
    case 'brace':
      for (const id of normali().slice(0, t.caselle)) cambia(id, 'sfortuna');
      break;
    case 'rigoglio':
      for (const id of normali().slice(0, t.caselle)) cambia(id, 'fortuna');
      break;
    case 'maree':
      reame.bivi = bivi().slice(0, t.bivi);
      break;
    case 'ghiaccio':
      reame.ghiaccio = normali()
        .filter((id) => stato.mappa.caselle[id]!.successivi.length === 1)
        .slice(0, t.caselle);
      break;
    case 'frana':
      for (const s of stato.mappa.scorciatoie) {
        if (!stato.scorciatoieAperte.includes(s.id)) {
          stato.scorciatoieAperte.push(s.id);
          aperte.push(s.id);
        }
      }
      for (const id of bivi().slice(0, t.crolli)) {
        const strade = stato.mappa.caselle[id]!.successivi;
        // Crolla una strada che non è la prima: la prima resta sempre percorribile.
        reame.chiuse.push({ da: id, verso: strade[ctx.rng.intero(1, strade.length - 1)]! });
      }
      break;
    case 'vento':
      for (const id of normali().slice(0, t.portali)) {
        const destinazione = avantiSullaStrada(stato, id, 8);
        if (destinazione === id) continue;
        cambia(id, 'portale');
        stato.mappa.caselle[id]!.portale = { destinazione, prezzo: 1 };
      }
      break;
    case 'oro':
    case 'ombra':
      break;
  }
  ctx.eventi.push({
    tipo: 'trasformazione',
    drago,
    zone: zone.map((z) => ({ ...z })),
    caselle: cambiate,
    ghiaccio: [...reame.ghiaccio],
    bivi: [...reame.bivi],
    crolli: reame.chiuse.map((c) => ({ ...c })),
    scorciatoie: aperte,
  });
}

/**
 * Zone del Reame: `numero` cerchi centrati su caselle a caso (mai il Via), lontani fra loro quando si può.
 * Se `preferite` non è vuota, il primo centro è una di quelle.
 */
function scegliZone(ctx: Contesto, preferite: string[]): { zone: ZonaReame[]; caselle: string[] } {
  const stato = ctx.stato;
  const { numero, raggio } = stato.contenuti.regole.draghi.zoneReame;
  const tutte = Object.values(stato.mappa.caselle).filter((c) => c.id !== stato.mappa.partenza);
  const zone: ZonaReame[] = [];
  const lontana = (c: { x: number; y: number }) => zone.every((z) => Math.hypot(z.x - c.x, z.y - c.y) >= raggio * 1.5);
  const primo = mescola(ctx.rng, preferite.filter((id) => id !== stato.mappa.partenza))[0];
  if (primo !== undefined) {
    const c = stato.mappa.caselle[primo]!;
    zone.push({ x: c.x, y: c.y, raggio });
  }
  const candidate = mescola(ctx.rng, tutte.map((c) => c.id));
  for (const id of candidate) {
    if (zone.length >= numero) break;
    const c = stato.mappa.caselle[id]!;
    if (lontana(c)) zone.push({ x: c.x, y: c.y, raggio });
  }
  // Mappa piccola: se non ci stanno lontane, si accettano vicine.
  for (const id of candidate) {
    if (zone.length >= numero) break;
    const c = stato.mappa.caselle[id]!;
    if (!zone.some((z) => z.x === c.x && z.y === c.y)) zone.push({ x: c.x, y: c.y, raggio });
  }
  const caselle = Object.values(stato.mappa.caselle)
    .filter((c) => c.id !== stato.mappa.partenza && zone.some((z) => Math.hypot(z.x - c.x, z.y - c.y) <= z.raggio))
    .map((c) => c.id);
  return { zone, caselle };
}

/** True se la casella è dentro una zona trasformata dal Drago del Reame. */
export function nelReame(stato: StatoPartita, id: string): boolean {
  return stato.reame?.caselle.includes(id) ?? false;
}

/** Casella a `passi` passi in avanti seguendo sempre la prima strada. */
function avantiSullaStrada(stato: StatoPartita, da: string, passi: number): string {
  let posizione = da;
  for (let i = 0; i < passi; i++) posizione = casellaObbligatoria(stato.mappa, posizione).successivi[0]!;
  return posizione;
}
