import { z } from 'zod';
import { ErroreDati } from '../data/schemi.ts';
import type { EventoGioco } from '../engine/tipi.ts';

/** Le animazioni che ogni avatar deve avere (vedi tools/pixel/README.md). */
export const ANIMAZIONI = ['fermo', 'cammina', 'felice', 'triste'] as const;
export type Animazione = (typeof ANIMAZIONI)[number];

const SchemaAnimazione = z
  .object({ row: z.number().int().min(0).max(31), frames: z.number().int().min(1).max(32), fps: z.number().min(1).max(60), loop: z.boolean() })
  .strict();

const SchemaAvatar = z
  .object({
    frameWidth: z.number().int().min(8).max(256),
    frameHeight: z.number().int().min(8).max(256),
    columns: z.number().int().min(1).max(32),
    animations: z.object(Object.fromEntries(ANIMAZIONI.map((a) => [a, SchemaAnimazione])) as Record<Animazione, typeof SchemaAnimazione>).strict(),
    avatars: z.array(z.string().regex(/^[a-z][a-z0-9_-]{0,39}$/)).min(4).max(32),
  })
  .strict();

export type DatiAvatar = z.infer<typeof SchemaAvatar>;

/** Controlla avatars.json. Ogni animazione deve stare nelle colonne del foglio. */
export function caricaAvatar(dati: unknown): DatiAvatar {
  const esito = SchemaAvatar.safeParse(dati);
  if (!esito.success) {
    const primo = esito.error.issues[0];
    throw new ErroreDati(`avatars.json non valido in ${primo?.path.join('.') || '(radice)'}: ${primo?.message ?? ''}`);
  }
  const d = esito.data;
  for (const nome of ANIMAZIONI) {
    if (d.animations[nome].frames > d.columns) throw new ErroreDati(`avatars.json: l'animazione "${nome}" ha più fotogrammi delle colonne`);
  }
  if (new Set(d.avatars).size !== d.avatars.length) throw new ErroreDati('avatars.json: avatar ripetuti');
  return d;
}

/** Nome dell'animazione in Phaser, es. "slime-cammina". */
export function chiaveAnimazione(avatar: string, animazione: Animazione): string {
  return `${avatar}-${animazione}`;
}

/** Numeri dei fotogrammi di un'animazione nel foglio (riga per riga). */
export function fotogrammi(dati: DatiAvatar, animazione: Animazione): number[] {
  const a = dati.animations[animazione];
  return Array.from({ length: a.frames }, (_, i) => a.row * dati.columns + i);
}

/** Come reagisce la pedina a un evento del motore: felice per guadagni, triste per perdite. */
export function reazione(evento: EventoGioco): 'felice' | 'triste' | null {
  switch (evento.tipo) {
    case 'monete':
    case 'gloria':
      return evento.variazione > 0 ? 'felice' : evento.variazione < 0 ? 'triste' : null;
    case 'usabileOttenuto':
    case 'scorciatoiaAperta':
      return 'felice';
    case 'tiroEvento':
    case 'tiroCreatura':
      return evento.riuscito ? 'felice' : 'triste';
    case 'reliquiaOttenuta':
    case 'sfidaRiuscita':
      return 'felice';
    case 'sfidaFallita':
    case 'braceBrucia':
      return 'triste';
    case 'saltaProssimoTurno':
    case 'turnoSaltato':
    case 'usabileScartato':
    case 'viaSenzaBonus':
      return 'triste';
    default:
      return null;
  }
}

/**
 * Avatar da assegnare ai posti: tiene quelli già scelti e dà agli altri
 * il primo libero in ordine. Restituisce null se non bastano.
 */
export function assegnaAvatar(scelti: (string | null)[], disponibili: readonly string[]): string[] | null {
  const usati = new Set(scelti.filter((a): a is string => a !== null));
  const liberi = disponibili.filter((a) => !usati.has(a));
  const risultato: string[] = [];
  for (const a of scelti) {
    if (a !== null) risultato.push(a);
    else {
      const libero = liberi.shift();
      if (libero === undefined) return null;
      risultato.push(libero);
    }
  }
  return risultato;
}
