import { z } from 'zod';
import type { Azione } from './tipi.ts';

const IdGiocatore = z.string().max(16);
const IdCasella = z.string().max(40);
const IdUsabile = z.string().max(40);

/** Le azioni arrivano da fuori (interfaccia, bot, un domani la rete): si controllano sempre. */
const SchemaAzione = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('tira'), giocatore: IdGiocatore, dado: IdUsabile.optional() }).strict(),
  z.object({ tipo: z.literal('muovi'), giocatore: IdGiocatore, aggiusto: z.number().int().min(-5).max(5) }).strict(),
  z
    .object({ tipo: z.literal('usaUsabile'), giocatore: IdGiocatore, usabile: IdUsabile, bersaglio: IdGiocatore.optional() })
    .strict(),
  z.object({ tipo: z.literal('compra'), giocatore: IdGiocatore, usabile: IdUsabile }).strict(),
  z.object({ tipo: z.literal('esciNegozio'), giocatore: IdGiocatore }).strict(),
  z.object({ tipo: z.literal('ritira'), giocatore: IdGiocatore }).strict(),
  z.object({ tipo: z.literal('scegliSfida'), giocatore: IdGiocatore, drago: IdUsabile.nullable() }).strict(),
  z.object({ tipo: z.literal('scegliStatistica'), giocatore: IdGiocatore, statistica: z.enum(['forza', 'fortuna', 'astuzia']) }).strict(),
  z.object({ tipo: z.literal('affrontaCreatura'), giocatore: IdGiocatore, scelta: z.enum(['combatti', 'fuggi']) }).strict(),
  z
    .object({
      tipo: z.literal('scegliReliquia'),
      giocatore: IdGiocatore,
      reliquia: IdUsabile.nullable(),
      scarta: IdUsabile.optional(),
    })
    .strict(),
  z.object({ tipo: z.literal('scegliBivio'), giocatore: IdGiocatore, verso: IdCasella }).strict(),
  z.object({ tipo: z.literal('scegliEvento'), giocatore: IdGiocatore, scelta: z.enum(['sicura', 'rischiosa']) }).strict(),
  z.object({ tipo: z.literal('scegliPortale'), giocatore: IdGiocatore, usa: z.boolean() }).strict(),
]);

export function leggiAzione(dati: unknown): Azione | null {
  const esito = SchemaAzione.safeParse(dati);
  return esito.success ? esito.data : null;
}
