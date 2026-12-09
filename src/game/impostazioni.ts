import { MAX_GIOCATORI } from '../engine/partita.ts';
import type { TipoGiocatore } from '../engine/tipi.ts';

/** Valori grezzi del modulo "Nuova partita", così come arrivano dal DOM. */
export interface ValoriModulo {
  posti: { tipo: string; nome: string; avatar: string }[];
  turni: string;
  seme: string;
  /** Velocità delle animazioni (facoltativa: predefinita "normale"). */
  velocita?: string;
}

export const VELOCITA = ['lenta', 'normale', 'veloce'] as const;
export type Velocita = (typeof VELOCITA)[number];

export type ErroreImpostazioni = 'turniNonValidi' | 'semeNonValido' | 'tipoNonValido' | 'avatarNonValido' | 'velocitaNonValida';

export type EsitoImpostazioni =
  | {
      ok: true;
      giocatori: { nome: string; tipo: TipoGiocatore; avatar: string }[];
      turniTotali: number;
      seme: number;
      velocita: Velocita;
    }
  | { ok: false; errore: ErroreImpostazioni };

export const MAX_NOME = 20;
export const MAX_TURNI = 200;
const MAX_SEME = 0xffffffff;

/**
 * Controlla i valori del modulo. I posti sono sempre 4: ognuno è un giocatore o un bot.
 * Nome vuoto = nome predefinito. Seme vuoto = `semeCasuale()`.
 * Ogni posto ha un avatar diverso, scelto tra quelli disponibili.
 */
export function leggiImpostazioni(
  valori: ValoriModulo,
  nomePredefinito: (tipo: TipoGiocatore, posto: number) => string,
  semeCasuale: () => number,
  avatarDisponibili: readonly string[],
): EsitoImpostazioni {
  if (valori.posti.length !== MAX_GIOCATORI) return { ok: false, errore: 'tipoNonValido' };

  const giocatori: { nome: string; tipo: TipoGiocatore; avatar: string }[] = [];
  for (const [i, posto] of valori.posti.entries()) {
    if (posto.tipo !== 'umano' && posto.tipo !== 'bot') return { ok: false, errore: 'tipoNonValido' };
    if (!avatarDisponibili.includes(posto.avatar)) return { ok: false, errore: 'avatarNonValido' };
    const nome = [...posto.nome.trim()].slice(0, MAX_NOME).join('').trim();
    giocatori.push({ tipo: posto.tipo, nome: nome || nomePredefinito(posto.tipo, i + 1), avatar: posto.avatar });
  }
  if (new Set(giocatori.map((g) => g.avatar)).size !== giocatori.length) return { ok: false, errore: 'avatarNonValido' };

  const testoTurni = valori.turni.trim();
  if (!/^\d{1,3}$/.test(testoTurni)) return { ok: false, errore: 'turniNonValidi' };
  const turniTotali = Number(testoTurni);
  if (turniTotali < 1 || turniTotali > MAX_TURNI) return { ok: false, errore: 'turniNonValidi' };

  const testoSeme = valori.seme.trim();
  let seme: number;
  if (testoSeme === '') {
    seme = semeCasuale() >>> 0;
  } else {
    if (!/^\d{1,10}$/.test(testoSeme)) return { ok: false, errore: 'semeNonValido' };
    seme = Number(testoSeme);
    if (seme > MAX_SEME) return { ok: false, errore: 'semeNonValido' };
  }

  const velocita = valori.velocita ?? 'normale';
  if (!(VELOCITA as readonly string[]).includes(velocita)) return { ok: false, errore: 'velocitaNonValida' };

  return { ok: true, giocatori, turniTotali, seme, velocita: velocita as Velocita };
}
