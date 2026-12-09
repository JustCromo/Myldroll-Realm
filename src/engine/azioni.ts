import { z } from 'zod';
import type { Azione } from './tipi.ts';

const IdGiocatore = z.string().max(16);
const IdCasella = z.string().max(40);

/** Le azioni arrivano da fuori (interfaccia, bot, un domani la rete): si controllano sempre. */
const SchemaAzione = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('tira'), giocatore: IdGiocatore }).strict(),
  z.object({ tipo: z.literal('scegliBivio'), giocatore: IdGiocatore, verso: IdCasella }).strict(),
  z.object({ tipo: z.literal('scegliEvento'), giocatore: IdGiocatore, scelta: z.enum(['sicura', 'rischiosa']) }).strict(),
  z.object({ tipo: z.literal('scegliPortale'), giocatore: IdGiocatore, usa: z.boolean() }).strict(),
]);

export function leggiAzione(dati: unknown): Azione | null {
  const esito = SchemaAzione.safeParse(dati);
  return esito.success ? esito.data : null;
}
