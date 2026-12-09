import { z } from 'zod';
import { AREE, TIPI_CASELLA, type Casella, type Mappa } from '../engine/tipi.ts';

/** Errore in un file dati. Il messaggio è per chi sviluppa, non per chi gioca. */
export class ErroreDati extends Error {
  override name = 'ErroreDati';
}

export const MAX_CASELLE = 2000;
export const MAX_SUCCESSIVI = 3;

/** Id: minuscole, cifre, '_' e '-', inizia con una lettera. Esclude __proto__ e simili. */
export const SchemaId = z
  .string()
  .regex(/^[a-z][a-z0-9_-]{0,39}$/, 'id non valido (minuscole, cifre, _ e -, max 40, inizia con una lettera)');

const SchemaCoordinata = z.number().finite().min(-100_000).max(100_000);

const SchemaCasella = z
  .object({
    id: SchemaId,
    tipo: z.enum(TIPI_CASELLA),
    area: z.enum(AREE),
    successivi: z.array(SchemaId).min(1).max(MAX_SUCCESSIVI),
    x: SchemaCoordinata,
    y: SchemaCoordinata,
  })
  .strict();

const SchemaFileMappa = z
  .object({
    versione: z.literal(1),
    partenza: SchemaId,
    caselle: z.array(SchemaCasella).min(2).max(MAX_CASELLE),
  })
  .strict();

/**
 * Controlla un file mappa (già letto come JSON) e restituisce la mappa pronta.
 * Lancia `ErroreDati` con un messaggio chiaro se qualcosa non va.
 */
export function caricaMappa(dati: unknown): Mappa {
  const esito = SchemaFileMappa.safeParse(dati);
  if (!esito.success) {
    const primo = esito.error.issues[0];
    const dove = primo && primo.path.length > 0 ? primo.path.join('.') : '(radice)';
    throw new ErroreDati(`Mappa non valida in ${dove}: ${primo?.message ?? 'formato errato'}`);
  }
  const file = esito.data;

  const caselle: Record<string, Casella> = Object.create(null) as Record<string, Casella>;
  for (const c of file.caselle) {
    if (Object.hasOwn(caselle, c.id)) throw new ErroreDati(`Mappa non valida: id ripetuto "${c.id}"`);
    caselle[c.id] = { ...c, successivi: [...c.successivi] };
  }

  const partenza = caselle[file.partenza];
  if (!partenza) throw new ErroreDati(`Mappa non valida: la partenza "${file.partenza}" non esiste`);
  if (partenza.tipo !== 'via') throw new ErroreDati('Mappa non valida: la partenza deve essere una casella "via"');

  const precedenti = new Map<string, string[]>();
  for (const c of Object.values(caselle)) {
    if (new Set(c.successivi).size !== c.successivi.length) {
      throw new ErroreDati(`Mappa non valida: "${c.id}" ha successivi ripetuti`);
    }
    for (const s of c.successivi) {
      if (s === c.id) throw new ErroreDati(`Mappa non valida: "${c.id}" punta a se stessa`);
      if (!Object.hasOwn(caselle, s)) throw new ErroreDati(`Mappa non valida: "${c.id}" punta a "${s}" che non esiste`);
      precedenti.set(s, [...(precedenti.get(s) ?? []), c.id]);
    }
    const eBivio = c.successivi.length > 1;
    if (eBivio !== (c.tipo === 'bivio')) {
      throw new ErroreDati(`Mappa non valida: "${c.id}" è di tipo bivio solo se ha più successivi, e viceversa`);
    }
  }

  // Ogni casella deve essere raggiungibile dalla partenza...
  const raggiungibili = visita(file.partenza, (id) => caselle[id]?.successivi ?? []);
  // ...e dalla casella si deve poter tornare alla partenza (niente giri chiusi senza Via).
  const tornano = visita(file.partenza, (id) => precedenti.get(id) ?? []);
  for (const id of Object.keys(caselle)) {
    if (!raggiungibili.has(id)) throw new ErroreDati(`Mappa non valida: "${id}" non è raggiungibile dalla partenza`);
    if (!tornano.has(id)) throw new ErroreDati(`Mappa non valida: da "${id}" non si torna alla partenza`);
  }

  // Oggetto normale (con prototipo) per stato serializzabile; gli accessi passano da trovaCasella.
  return { partenza: file.partenza, caselle: { ...caselle } };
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
