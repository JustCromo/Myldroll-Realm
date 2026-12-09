import { z } from 'zod';
import {
  AREE,
  CONTESTI_BONUS,
  EFFETTI_USABILE,
  MISURE_TITOLO,
  RARITA,
  STATISTICHE,
  TIPI_CASELLA,
  type Casella,
  type Contenuti,
  type DefinizioneCreatura,
  type DefinizioneDrago,
  type DefinizioneEvento,
  type DefinizionePresagio,
  type DefinizioneReliquia,
  type Effetto,
  type Mappa,
  type RigaTabella,
} from '../engine/tipi.ts';

/** Errore in un file dati. Il messaggio è per chi sviluppa, non per chi gioca. */
export class ErroreDati extends Error {
  override name = 'ErroreDati';
}

export const MAX_CASELLE = 2000;
export const MAX_SUCCESSIVI = 3;

/** Id: minuscole, cifre, '_' e '-', inizia con una lettera. Esclude __proto__ e simili. */
export const SchemaId = z
  .string()
  .regex(/^[a-z][a-zA-Z0-9_-]{0,39}$/, 'id non valido (lettere, cifre, _ e -, max 40, inizia con una minuscola)');

function errore(nome: string, esito: z.ZodSafeParseError<unknown>): ErroreDati {
  const primo = esito.error.issues[0];
  const dove = primo && primo.path.length > 0 ? primo.path.join('.') : '(radice)';
  return new ErroreDati(`${nome} non valido in ${dove}: ${primo?.message ?? 'formato errato'}`);
}

// ======================= MAPPA =======================

const SchemaCoordinata = z.number().finite().min(-100_000).max(100_000);

const SchemaCasella = z
  .object({
    id: SchemaId,
    tipo: z.enum(TIPI_CASELLA),
    area: z.enum(AREE),
    successivi: z.array(SchemaId).min(1).max(MAX_SUCCESSIVI),
    x: SchemaCoordinata,
    y: SchemaCoordinata,
    portale: z.object({ destinazione: SchemaId, prezzo: z.number().int().min(0).max(50) }).strict().optional(),
    leva: SchemaId.optional(),
  })
  .strict();

const SchemaFileMappa = z
  .object({
    versione: z.literal(1),
    partenza: SchemaId,
    caselle: z.array(SchemaCasella).min(2).max(MAX_CASELLE),
    scorciatoie: z
      .array(z.object({ id: SchemaId, da: SchemaId, verso: SchemaId }).strict())
      .max(100)
      .default([]),
  })
  .strict();

/**
 * Controlla un file mappa (già letto come JSON) e restituisce la mappa pronta.
 * Lancia `ErroreDati` con un messaggio chiaro se qualcosa non va.
 */
export function caricaMappa(dati: unknown): Mappa {
  const esito = SchemaFileMappa.safeParse(dati);
  if (!esito.success) throw errore('File mappa', esito);
  const file = esito.data;
  const sbagliata = (msg: string) => new ErroreDati(`Mappa non valida: ${msg}`);

  const caselle: Record<string, Casella> = Object.create(null) as Record<string, Casella>;
  for (const c of file.caselle) {
    if (Object.hasOwn(caselle, c.id)) throw sbagliata(`id ripetuto "${c.id}"`);
    const casella: Casella = { id: c.id, tipo: c.tipo, area: c.area, successivi: [...c.successivi], x: c.x, y: c.y };
    if (c.portale) casella.portale = { ...c.portale };
    if (c.leva !== undefined) casella.leva = c.leva;
    caselle[c.id] = casella;
  }
  const esiste = (id: string) => Object.hasOwn(caselle, id);

  const partenza = caselle[file.partenza];
  if (!partenza) throw sbagliata(`la partenza "${file.partenza}" non esiste`);
  if (partenza.tipo !== 'via') throw sbagliata('la partenza deve essere una casella "via"');

  // Scorciatoie
  const idScorciatoie = new Set<string>();
  const scorciatoieDa = new Map<string, string[]>();
  for (const s of file.scorciatoie) {
    if (idScorciatoie.has(s.id)) throw sbagliata(`scorciatoia ripetuta "${s.id}"`);
    idScorciatoie.add(s.id);
    if (!esiste(s.da) || !esiste(s.verso)) throw sbagliata(`la scorciatoia "${s.id}" collega caselle che non esistono`);
    if (s.da === s.verso) throw sbagliata(`la scorciatoia "${s.id}" punta a se stessa`);
    const giaPresenti = [...caselle[s.da]!.successivi, ...(scorciatoieDa.get(s.da) ?? [])];
    if (giaPresenti.includes(s.verso)) throw sbagliata(`la scorciatoia "${s.id}" duplica un collegamento esistente`);
    if (giaPresenti.length + 1 > MAX_SUCCESSIVI) throw sbagliata(`da "${s.da}" escono troppe strade`);
    scorciatoieDa.set(s.da, [...(scorciatoieDa.get(s.da) ?? []), s.verso]);
  }
  const scorciatoieConLeva = new Set<string>();

  const precedenti = new Map<string, string[]>();
  const aggiungiPrecedente = (verso: string, da: string) => precedenti.set(verso, [...(precedenti.get(verso) ?? []), da]);
  for (const c of Object.values(caselle)) {
    if (new Set(c.successivi).size !== c.successivi.length) throw sbagliata(`"${c.id}" ha successivi ripetuti`);
    for (const s of c.successivi) {
      if (s === c.id) throw sbagliata(`"${c.id}" punta a se stessa`);
      if (!esiste(s)) throw sbagliata(`"${c.id}" punta a "${s}" che non esiste`);
      aggiungiPrecedente(s, c.id);
    }
    if ((c.successivi.length > 1) !== (c.tipo === 'bivio')) {
      throw sbagliata(`"${c.id}" è di tipo bivio solo se ha più successivi, e viceversa`);
    }
    if ((c.tipo === 'portale') !== (c.portale !== undefined)) {
      throw sbagliata(`"${c.id}": solo le caselle portale hanno "portale", e ogni portale lo deve avere`);
    }
    if (c.portale) {
      if (!esiste(c.portale.destinazione)) throw sbagliata(`il portale "${c.id}" porta a una casella che non esiste`);
      if (c.portale.destinazione === c.id) throw sbagliata(`il portale "${c.id}" porta a se stesso`);
    }
    if ((c.tipo === 'leva') !== (c.leva !== undefined)) {
      throw sbagliata(`"${c.id}": solo le caselle leva hanno "leva", e ogni leva la deve avere`);
    }
    if (c.leva !== undefined) {
      if (!idScorciatoie.has(c.leva)) throw sbagliata(`la leva "${c.id}" apre una scorciatoia che non esiste`);
      scorciatoieConLeva.add(c.leva);
    }
  }
  for (const s of file.scorciatoie) {
    if (!scorciatoieConLeva.has(s.id)) throw sbagliata(`nessuna leva apre la scorciatoia "${s.id}"`);
    aggiungiPrecedente(s.verso, s.da);
  }

  // Raggiungibilità: con strade, scorciatoie aperte e portali ogni casella si deve poter raggiungere...
  const raggiungibili = visita(file.partenza, (id) => {
    const c = caselle[id]!;
    return [...c.successivi, ...(scorciatoieDa.get(id) ?? []), ...(c.portale ? [c.portale.destinazione] : [])];
  });
  // ...e da ogni casella si deve poter tornare al Via camminando (niente giri chiusi senza Via).
  const tornano = visita(file.partenza, (id) => precedenti.get(id) ?? []);
  for (const id of Object.keys(caselle)) {
    if (!raggiungibili.has(id)) throw sbagliata(`"${id}" non è raggiungibile dalla partenza`);
    if (!tornano.has(id)) throw sbagliata(`da "${id}" non si torna alla partenza`);
  }

  // Oggetto normale (con prototipo) per stato serializzabile; gli accessi passano da trovaCasella.
  return {
    partenza: file.partenza,
    caselle: { ...caselle },
    scorciatoie: file.scorciatoie.map((s) => ({ ...s })),
  };
}

function visita(inizio: string, vicini: (id: string) => string[]): Set<string> {
  const visti = new Set<string>([inizio]);
  const coda = [inizio];
  while (coda.length > 0) {
    const id = coda.pop()!;
    for (const v of vicini(id)) {
      if (!visti.has(v)) {
        visti.add(v);
        coda.push(v);
      }
    }
  }
  return visti;
}

// ======================= CONTENUTI =======================

const Intero = (min: number, max: number) => z.number().int().min(min).max(max);

const SchemaEffetto = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('monete'), valore: Intero(-50, 50) }).strict(),
  z.object({ tipo: z.literal('gloria'), valore: Intero(-10, 10) }).strict(),
  z.object({ tipo: z.literal('avanza'), passi: Intero(1, 12) }).strict(),
  z.object({ tipo: z.literal('indietreggia'), passi: Intero(1, 12) }).strict(),
  z.object({ tipo: z.literal('saltaTurno') }).strict(),
  z.object({ tipo: z.literal('usabile'), rarita: z.enum(RARITA) }).strict(),
  z.object({ tipo: z.literal('statistica'), statistica: z.enum(STATISTICHE), valore: Intero(-2, 2) }).strict(),
  z.object({ tipo: z.literal('reliquia'), rara: z.boolean() }).strict(),
  z.object({ tipo: z.literal('nulla') }).strict(),
]);

const eMovimento = (e: { tipo: string }) => e.tipo === 'avanza' || e.tipo === 'indietreggia';

/**
 * Al massimo un effetto di movimento per lista (si applica per ultimo) e al massimo una reliquia,
 * mai insieme a un movimento (la scelta della reliquia chiude il turno).
 */
const SchemaEffetti = z
  .array(SchemaEffetto)
  .min(1)
  .max(6)
  .refine((lista) => lista.filter(eMovimento).length <= 1, { message: 'al massimo un movimento per lista di effetti' })
  .refine((lista) => lista.filter((e) => e.tipo === 'reliquia').length <= 1, { message: 'al massimo una reliquia per lista' })
  .refine((lista) => !(lista.some(eMovimento) && lista.some((e) => e.tipo === 'reliquia')), {
    message: 'reliquia e movimento non possono stare nella stessa lista',
  });

const SchemaRegole = z
  .object({
    dadoBase: Intero(2, 100),
    statisticaIniziale: Intero(0, 5),
    statisticaMassima: Intero(1, 5),
    maxUsabili: Intero(1, 10),
    via: z.object({ gloria: Intero(0, 20), monete: Intero(0, 50) }).strict(),
    leva: z.object({ monete: Intero(0, 50) }).strict(),
    negozio: z.object({ offerte: Intero(1, 6) }).strict(),
    trappola: z.object({ monete: Intero(0, 50) }).strict(),
    fulmine: z.object({ monete: Intero(0, 50) }).strict(),
    creature: z.object({ fuga: Intero(0, 50) }).strict(),
    reliquie: z.object({ massimo: Intero(1, 10), offerte: Intero(1, 5) }).strict(),
    draghi: z
      .object({
        perPartita: Intero(1, 8),
        comparsa: z.array(Intero(1, 200)).min(1).max(8),
        turniRiferimento: Intero(1, 200),
        santuari: z.object({ min: Intero(1, 20), max: Intero(1, 20) }).strict(),
        turniPermanenza: Intero(1, 10),
        gloriaSfida: Intero(0, 20),
        /** Zone trasformate dal Drago del Reame: quante e quanto grandi (raggio in pixel della mappa). */
        zoneReame: z.object({ numero: Intero(1, 8), raggio: Intero(20, 600) }).strict(),
      })
      .strict()
      .refine((d) => d.comparsa.length >= d.perPartita, { message: 'serve un turno di comparsa per ogni drago' })
      .refine((d) => d.comparsa.every((t, i) => i === 0 || t >= d.comparsa[i - 1]!), { message: 'turni di comparsa non in ordine' })
      .refine((d) => d.santuari.min <= d.santuari.max, { message: 'santuari: min oltre max' }),
    titoli: z.object({ perPartita: Intero(0, 8), gloria: Intero(0, 20) }).strict(),
    rimonta: z.object({ moneteFortuna: Intero(0, 5), bonusSfortuna: Intero(0, 5) }).strict(),
  })
  .strict()
  .refine((r) => r.statisticaIniziale <= r.statisticaMassima, { message: 'statistica iniziale oltre il massimo' });

const SchemaTabella = z
  .array(z.object({ da: Intero(1, 12), a: Intero(1, 12), effetti: SchemaEffetti }).strict())
  .min(1)
  .max(12);

const SchemaTabelle = z.object({ fortuna: SchemaTabella, sfortuna: SchemaTabella }).strict();

const SchemaEventi = z
  .array(
    z
      .object({
        id: SchemaId,
        area: z.enum(AREE),
        sicura: SchemaEffetti,
        rischiosa: z
          .object({
            soglia: Intero(1, 20),
            statistica: z.enum(STATISTICHE).nullable(),
            successo: SchemaEffetti,
            fallimento: SchemaEffetti,
          })
          .strict(),
      })
      .strict(),
  )
  .min(1)
  .max(500);

const BaseUsabile = { id: SchemaId, rarita: z.enum(RARITA), prezzo: Intero(0, 999).nullable() };
const SchemaUsabili = z
  .array(
    z.union([
      z.object({ ...BaseUsabile, tipo: z.literal('dado'), facce: Intero(2, 100), quanti: Intero(1, 4) }).strict(),
      z.object({ ...BaseUsabile, tipo: z.enum(EFFETTI_USABILE) }).strict(),
    ]),
  )
  .min(1)
  .max(100);

const SchemaAssortimento = z
  .object(Object.fromEntries(AREE.map((a) => [a, z.record(SchemaId, Intero(0, 100)).optional()])) as Record<
    (typeof AREE)[number],
    z.ZodOptional<z.ZodRecord<typeof SchemaId, z.ZodNumber>>
  >)
  .strict();

const SchemaCreature = z
  .array(
    z
      .object({
        id: SchemaId,
        area: z.enum(AREE),
        soglia: Intero(1, 30),
        gloria: Intero(0, 10),
        monete: Intero(0, 30),
        reliquia: Intero(0, 100),
        reliquiaRara: z.boolean(),
        rara: z.boolean(),
        // La sconfitta non può dare reliquie.
        sconfitta: SchemaEffetti.refine((l) => !l.some((e) => e.tipo === 'reliquia'), { message: 'niente reliquie in una sconfitta' }),
      })
      .strict(),
  )
  .min(1)
  .max(500);

const Valore = Intero(1, 10);
const SchemaEffettoReliquia = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('bonusTiro'), contesto: z.enum(CONTESTI_BONUS), valore: Intero(1, 5) }).strict(),
  z.object({ tipo: z.literal('moneteSuTiro'), faccia: Intero(1, 100), monete: Valore }).strict(),
  z.object({ tipo: z.literal('aggiustiExtra'), valore: Intero(1, 3) }).strict(),
  z.object({ tipo: z.literal('moneteNegozio'), monete: Valore }).strict(),
  z.object({ tipo: z.literal('gloriaCreatura'), valore: Intero(1, 5) }).strict(),
  z.object({ tipo: z.literal('moneteCreatura'), valore: Valore }).strict(),
  z.object({ tipo: z.literal('moneteVia'), valore: Valore }).strict(),
  z.object({ tipo: z.literal('scontoNegozio'), valore: Valore }).strict(),
  z.object({ tipo: z.literal('scontoFuga'), valore: Valore }).strict(),
  z.object({ tipo: z.literal('ritiro'), volte: Intero(1, 3) }).strict(),
]);

const SchemaReliquie = z
  .array(z.object({ id: SchemaId, rara: z.boolean(), drago: SchemaId.nullable(), effetto: SchemaEffettoReliquia }).strict())
  .min(1)
  .max(200);

/** Faccia di un tiro: fino a 100 perché valgono anche i dadi speciali. */
const Faccia = Intero(1, 100);
const SchemaCondizione = z.union([
  z.object({ da: Faccia, a: Faccia }).strict().refine((c) => c.da <= c.a, { message: 'intervallo rovesciato' }),
  z.object({ parita: z.enum(['pari', 'dispari']) }).strict(),
]);

const SchemaSfida = z.discriminatedUnion('tipo', [
  z
    .object({ tipo: z.literal('somma'), min: Intero(1, 600), max: Intero(1, 600) })
    .strict()
    .refine((s) => s.min <= s.max, { message: 'somma: min oltre max' }),
  z.object({ tipo: z.literal('coppia'), primo: SchemaCondizione, secondo: SchemaCondizione }).strict(),
  z.object({ tipo: z.literal('vicini'), differenza: Intero(0, 11) }).strict(),
  z
    .object({ tipo: z.literal('almeno'), da: Faccia, a: Faccia, volte: Intero(1, 6) })
    .strict()
    .refine((s) => s.da <= s.a, { message: 'intervallo rovesciato' }),
]);

const Quante = Intero(0, 30);
const SchemaReame = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('brace'), caselle: Quante, moneteBruciate: Intero(0, 20) }).strict(),
  z.object({ tipo: z.literal('maree'), bivi: Quante }).strict(),
  z.object({ tipo: z.literal('vento'), passi: Intero(1, 6), portali: Quante }).strict(),
  z.object({ tipo: z.literal('frana'), crolli: Quante }).strict(),
  z.object({ tipo: z.literal('ghiaccio'), caselle: Quante }).strict(),
  z.object({ tipo: z.literal('rigoglio'), caselle: Quante, bonus: Intero(0, 5) }).strict(),
  z.object({ tipo: z.literal('oro'), moltiplicatore: Intero(1, 5), rincaro: Intero(0, 300) }).strict(),
  z.object({ tipo: z.literal('ombra') }).strict(),
]);

const SchemaDraghi = z
  .array(
    z
      .object({
        id: SchemaId,
        statistica: z.enum(STATISTICHE).nullable(),
        sfida: SchemaSfida,
        reame: SchemaReame,
      })
      .strict(),
  )
  .min(1)
  .max(50);

const SchemaModificatore = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('sogliaCreature'), valore: Intero(-5, 5) }).strict(),
  z.object({ tipo: z.literal('premiCreature'), moltiplicatore: Intero(1, 3) }).strict(),
  z.object({ tipo: z.literal('gloriaCreatura'), valore: Intero(-3, 3) }).strict(),
  z.object({ tipo: z.literal('prezzi'), percentuale: Intero(-75, 100) }).strict(),
  z.object({ tipo: z.literal('escludiUsabili'), usabili: z.array(SchemaId).min(1).max(20) }).strict(),
  z.object({ tipo: z.literal('movimento'), valore: Intero(-2, 3) }).strict(),
  z.object({ tipo: z.literal('moneteCaselle'), percentuale: Intero(-75, 100) }).strict(),
  z.object({ tipo: z.literal('via'), gloria: Intero(-3, 5), monete: Intero(-10, 10) }).strict(),
  z.object({ tipo: z.literal('scorciatoieAperte') }).strict(),
  z.object({ tipo: z.literal('probabilitaReliquia'), valore: Intero(-100, 100) }).strict(),
  z.object({ tipo: z.literal('moneteIniziali'), valore: Intero(0, 30) }).strict(),
]);

const SchemaPresagi = z
  .array(z.object({ id: SchemaId, modificatori: z.array(SchemaModificatore).min(1).max(5) }).strict())
  .min(1)
  .max(50);

const SchemaTitoli = z
  .array(z.object({ id: SchemaId, misura: z.enum(MISURE_TITOLO) }).strict())
  .max(50);

export interface FileContenuti {
  regole: unknown;
  tabelle: unknown;
  eventi: unknown;
  usabili: unknown;
  assortimento: unknown;
  creature: unknown;
  reliquie: unknown;
  draghi: unknown;
  presagi: unknown;
  titoli: unknown;
}

/** Controlla i file dei contenuti e li restituisce pronti per il motore. */
export function caricaContenuti(file: FileContenuti): Contenuti {
  const regole = SchemaRegole.safeParse(file.regole);
  if (!regole.success) throw errore('File regole', regole);
  const tabelle = SchemaTabelle.safeParse(file.tabelle);
  if (!tabelle.success) throw errore('File tabelle', tabelle);
  const eventi = SchemaEventi.safeParse(file.eventi);
  if (!eventi.success) throw errore('File eventi', eventi);
  const usabili = SchemaUsabili.safeParse(file.usabili);
  if (!usabili.success) throw errore('File usabili', usabili);
  const assortimento = SchemaAssortimento.safeParse(file.assortimento);
  if (!assortimento.success) throw errore('File negozi', assortimento);
  const creature = SchemaCreature.safeParse(file.creature);
  if (!creature.success) throw errore('File creature', creature);
  const reliquie = SchemaReliquie.safeParse(file.reliquie);
  if (!reliquie.success) throw errore('File reliquie', reliquie);
  const draghi = SchemaDraghi.safeParse(file.draghi);
  if (!draghi.success) throw errore('File draghi', draghi);
  const idDraghi = new Set<string>();
  for (const d of draghi.data) {
    if (idDraghi.has(d.id)) throw new ErroreDati(`Draghi non validi: id ripetuto "${d.id}"`);
    idDraghi.add(d.id);
  }
  const presagi = SchemaPresagi.safeParse(file.presagi);
  if (!presagi.success) throw errore('File presagi', presagi);
  const titoli = SchemaTitoli.safeParse(file.titoli);
  if (!titoli.success) throw errore('File titoli', titoli);
  if (titoli.data.length < regole.data.titoli.perPartita) throw new ErroreDati('Titoli non validi: meno titoli di quelli da pescare');
  for (const r of reliquie.data) {
    if (r.drago !== null && !idDraghi.has(r.drago)) throw new ErroreDati(`Reliquie non valide: "${r.id}" è di un drago che non esiste`);
  }

  for (const [nome, lista] of [
    ['Creature', creature.data],
    ['Reliquie', reliquie.data],
    ['Presagi', presagi.data],
    ['Titoli', titoli.data],
  ] as const) {
    const visti = new Set<string>();
    for (const x of lista) {
      if (visti.has(x.id)) throw new ErroreDati(`${nome} non valide: id ripetuto "${x.id}"`);
      visti.add(x.id);
    }
  }
  for (const area of AREE) {
    if (!creature.data.some((c) => c.area === area)) throw new ErroreDati(`Creature non valide: nessuna creatura per l'area "${area}"`);
  }
  // Una reliquia promessa deve poter uscire: servono reliquie non rare (e rare, se promesse rare).
  const serveReliquia = (rara: boolean) => reliquie.data.some((r) => r.drago === null && (rara || !r.rara));

  controllaTabella('fortuna', tabelle.data.fortuna);
  controllaTabella('sfortuna', tabelle.data.sfortuna);

  const idUsabili = new Set<string>();
  for (const u of usabili.data) {
    if (idUsabili.has(u.id)) throw new ErroreDati(`Usabili non validi: id ripetuto "${u.id}"`);
    idUsabili.add(u.id);
  }
  const raritaPresenti = new Set(usabili.data.map((u) => u.rarita));

  const idEventi = new Set<string>();
  for (const e of eventi.data) {
    if (idEventi.has(e.id)) throw new ErroreDati(`Eventi non validi: id ripetuto "${e.id}"`);
    idEventi.add(e.id);
  }
  for (const area of AREE) {
    if (!eventi.data.some((e) => e.area === area)) throw new ErroreDati(`Eventi non validi: nessun evento per l'area "${area}"`);
  }

  // Ogni usabile promesso da un effetto deve esistere.
  const tutteLeListe: Effetto[][] = [
    ...tabelle.data.fortuna.map((r) => r.effetti),
    ...tabelle.data.sfortuna.map((r) => r.effetti),
    ...eventi.data.flatMap((e) => [e.sicura, e.rischiosa.successo, e.rischiosa.fallimento]),
    ...creature.data.map((c) => c.sconfitta),
    ...creature.data.filter((c) => c.reliquia > 0).map((c) => [{ tipo: 'reliquia', rara: c.reliquiaRara } as const]),
  ];
  for (const lista of tutteLeListe) {
    for (const effetto of lista) {
      if (effetto.tipo === 'usabile' && !raritaPresenti.has(effetto.rarita)) {
        throw new ErroreDati(`Contenuti non validi: nessun usabile di rarità "${effetto.rarita}"`);
      }
      if (effetto.tipo === 'reliquia' && !serveReliquia(effetto.rara)) {
        throw new ErroreDati('Contenuti non validi: una reliquia promessa non può mai uscire');
      }
    }
  }

  for (const p of presagi.data) {
    for (const m of p.modificatori) {
      if (m.tipo !== 'escludiUsabili') continue;
      for (const id of m.usabili) {
        if (!idUsabili.has(id)) throw new ErroreDati(`Presagi non validi: "${p.id}" esclude "${id}", che non è un usabile`);
      }
    }
  }

  for (const [area, pesi] of Object.entries(assortimento.data)) {
    for (const id of Object.keys(pesi ?? {})) {
      if (!idUsabili.has(id)) throw new ErroreDati(`Negozi non validi: in "${area}" c'è "${id}", che non è un usabile`);
    }
  }

  return structuredClone({
    regole: regole.data,
    tabelle: tabelle.data,
    eventi: eventi.data as DefinizioneEvento[],
    usabili: usabili.data,
    // Le aree senza assortimento non compaiono (nessun campo "undefined").
    assortimento: Object.fromEntries(Object.entries(assortimento.data).filter(([, pesi]) => pesi !== undefined)),
    creature: creature.data as DefinizioneCreatura[],
    reliquie: reliquie.data as DefinizioneReliquia[],
    draghi: draghi.data as DefinizioneDrago[],
    presagi: presagi.data as DefinizionePresagio[],
    titoli: titoli.data,
  });
}

/** Le righe devono coprire i risultati da 1 a 12, in ordine, senza buchi né sovrapposizioni. */
function controllaTabella(nome: string, righe: RigaTabella[]): void {
  let atteso = 1;
  for (const r of righe) {
    if (r.da !== atteso || r.a < r.da) throw new ErroreDati(`Tabella ${nome} non valida: la riga ${r.da}-${r.a} non segue ${atteso - 1}`);
    atteso = r.a + 1;
  }
  if (atteso !== 13) throw new ErroreDati(`Tabella ${nome} non valida: deve arrivare fino a 12`);
}
