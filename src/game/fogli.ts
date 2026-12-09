/**
 * Fogli animati del pacchetto pixel (creature, draghi, effetti): lettura e controllo dei JSON,
 * numeri dei fotogrammi e nomi delle animazioni. Niente Phaser: si prova coi test.
 */
import { z } from 'zod';
import { ErroreDati } from '../data/schemi.ts';

export const ANIMAZIONI_CREATURA = ['fermo', 'attacco', 'colpita', 'sconfitta'] as const;
export type AnimazioneCreatura = (typeof ANIMAZIONI_CREATURA)[number];
export const ANIMAZIONI_DRAGO = ['vola', 'posato', 'ruggito'] as const;
export type AnimazioneDrago = (typeof ANIMAZIONI_DRAGO)[number];
export const EFFETTI = [
  'colpo',
  'scintille_gloria',
  'monete',
  'teletrasporto',
  'apertura_reliquia',
  'santuario_acceso',
  'portale',
  'nido_acceso',
  'vento',
  'ghiaccio',
  'brace',
] as const;
export type Effetto = (typeof EFFETTI)[number];

const Nome = z.string().regex(/^[a-z][a-z0-9_]{0,39}$/);
const Lato = z.number().int().min(8).max(256);
const SchemaAnimazione = z
  .object({ row: z.number().int().min(0).max(31), frames: z.number().int().min(1).max(32), fps: z.number().min(1).max(60), loop: z.boolean() })
  .strict();

function animazioni<T extends string>(nomi: readonly T[]) {
  return z.object(Object.fromEntries(nomi.map((a) => [a, SchemaAnimazione])) as Record<T, typeof SchemaAnimazione>).strict();
}

const SchemaCreature = z
  .object({
    frameWidth: Lato,
    frameHeight: Lato,
    columns: z.number().int().min(1).max(32),
    animations: animazioni(ANIMAZIONI_CREATURA),
    creature: z.record(Nome, z.object({ nome: z.string().max(60), area: z.string().max(20), forte: z.boolean() }).strict()),
  })
  .strict();

const SchemaDraghi = z
  .object({
    frameWidth: Lato,
    frameHeight: Lato,
    columns: z.number().int().min(1).max(32),
    animations: animazioni(ANIMAZIONI_DRAGO),
    draghi: z.array(Nome).min(1).max(32),
  })
  .strict();

/** Gli effetti fermi (un fotogramma, es. ghiaccio) hanno fps 0. */
const SchemaMisureEffetto = z
  .object({ frameWidth: Lato, frameHeight: Lato, frames: z.number().int().min(1).max(32), fps: z.number().min(0).max(60), loop: z.boolean() })
  .strict();
const SchemaEffetti = z
  .object(Object.fromEntries(EFFETTI.map((e) => [e, SchemaMisureEffetto])) as Record<Effetto, typeof SchemaMisureEffetto>)
  .strict();

export type DatiCreature = z.infer<typeof SchemaCreature>;
export type DatiDraghi = z.infer<typeof SchemaDraghi>;
export type DatiEffetti = z.infer<typeof SchemaEffetti>;

function controlla<T>(schema: z.ZodType<T>, dati: unknown, file: string): T {
  const esito = schema.safeParse(dati);
  if (!esito.success) {
    const primo = esito.error.issues[0];
    throw new ErroreDati(`${file} non valido in ${primo?.path.join('.') || '(radice)'}: ${primo?.message ?? ''}`);
  }
  return esito.data;
}

function fotogrammiNelleColonne(file: string, animazioni: Record<string, { frames: number }>, colonne: number): void {
  for (const [nome, a] of Object.entries(animazioni)) {
    if (a.frames > colonne) throw new ErroreDati(`${file}: l'animazione "${nome}" ha più fotogrammi delle colonne`);
  }
}

/** Nome del file di un id del gioco: gli id sono camelCase, i file snake_case (serpeDAcqua → serpe_d_acqua). */
export function nomeFile(id: string): string {
  return id.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);
}

/** Controlla creature.json e che ci sia un foglio per ogni creatura del gioco (`idCreature`). */
export function caricaFogliCreature(dati: unknown, idCreature: readonly string[]): DatiCreature {
  const d = controlla(SchemaCreature, dati, 'creature.json');
  fotogrammiNelleColonne('creature.json', d.animations, d.columns);
  for (const id of idCreature) {
    if (d.creature[nomeFile(id)]?.nome !== id) throw new ErroreDati(`creature.json: manca la creatura "${id}"`);
  }
  return d;
}

/** Controlla draghi.json e che ci sia un foglio per ogni drago del gioco. */
export function caricaFogliDraghi(dati: unknown, idDraghi: readonly string[]): DatiDraghi {
  const d = controlla(SchemaDraghi, dati, 'draghi.json');
  fotogrammiNelleColonne('draghi.json', d.animations, d.columns);
  for (const id of idDraghi) if (!d.draghi.includes(nomeFile(id))) throw new ErroreDati(`draghi.json: manca il drago "${id}"`);
  return d;
}

export function caricaEffetti(dati: unknown): DatiEffetti {
  return controlla(SchemaEffetti, dati, 'effetti.json');
}

/** Numeri dei fotogrammi di un'animazione in un foglio a righe. */
export function fotogrammiRiga(colonne: number, a: { row: number; frames: number }): number[] {
  return Array.from({ length: a.frames }, (_, i) => a.row * colonne + i);
}

export const chiaveCreatura = (id: string) => `creatura-${nomeFile(id)}`;
export const chiaveAnimCreatura = (id: string, a: AnimazioneCreatura) => `creatura-${nomeFile(id)}-${a}`;
export const chiaveDrago = (id: string) => `drago-${nomeFile(id)}`;
export const chiaveAnimDrago = (id: string, a: AnimazioneDrago) => `drago-${nomeFile(id)}-${a}`;
export const chiaveEffetto = (e: Effetto) => `effetto-${e}`;
export const chiaveReliquia = (id: string) => `reliquia-${nomeFile(id)}`;
export const chiavePresagio = (id: string) => `presagio-${nomeFile(id)}`;
export const chiaveTitolo = (id: string) => `titolo-${nomeFile(id)}`;
