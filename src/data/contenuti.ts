import regole from './regole.json' with { type: 'json' };
import tabelle from './tabelle.json' with { type: 'json' };
import eventi from './eventi.json' with { type: 'json' };
import usabili from './usabili.json' with { type: 'json' };
import assortimento from './negozi.json' with { type: 'json' };
import creature from './creature.json' with { type: 'json' };
import reliquie from './reliquie.json' with { type: 'json' };
import draghi from './draghi.json' with { type: 'json' };
import presagi from './presagi.json' with { type: 'json' };
import titoli from './titoli.json' with { type: 'json' };
import mappaProva from './mappa-prova.json' with { type: 'json' };
import { caricaContenuti, caricaMappa } from './schemi.ts';
import type { Contenuti, Mappa } from '../engine/tipi.ts';
import { generaMappa, type MappaGenerata } from '../mapgen/index.ts';

/** Contenuti del gioco letti dai file JSON e controllati. */
export function contenutiDelGioco(): Contenuti {
  return caricaContenuti({ regole, tabelle, eventi, usabili, assortimento, creature, reliquie, draghi, presagi, titoli });
}

export function mappaDiProva(): Mappa {
  return caricaMappa(mappaProva);
}

/** Mappa completa generata col seme, già controllata dal caricatore come ogni altra mappa. */
export function mappaGenerata(seme: number): { mappa: Mappa; generata: MappaGenerata } {
  const generata = generaMappa(seme);
  return { mappa: caricaMappa(generata.file), generata };
}
