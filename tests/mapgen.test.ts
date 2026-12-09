import { describe, expect, it } from 'vitest';
import { generaMappa, controllaMappa, type FileMappa, type MappaGenerata } from '../src/mapgen/index.ts';
import { disegnaMondo, DIMENSIONE } from '../src/mapgen/disegno.ts';
import { caricaMappa } from '../src/data/schemi.ts';
import { mappaGenerata } from '../src/data/contenuti.ts';
import { applicaAzione, nuovaPartita } from '../src/engine/partita.ts';
import { azioneBotSemplice } from '../src/bots/semplice.ts';
import { AREE } from '../src/engine/tipi.ts';
import { contenutiProva } from './aiuto.ts';

const SEMI = [1, 7, 42, 2026];
const cache = new Map<number, MappaGenerata>();
function mappa(seme: number): MappaGenerata {
  if (!cache.has(seme)) cache.set(seme, generaMappa(seme));
  return cache.get(seme)!;
}

describe('generatore della mappa', () => {
  it('stesso seme, stessa mappa; semi diversi, mappe diverse', () => {
    const a = mappa(7);
    const b = generaMappa(7);
    expect(b.file).toEqual(a.file);
    expect(b.seme).toBe(a.seme);
    expect(mappa(42).file).not.toEqual(a.file);
  }, 30_000);

  it.each(SEMI)('seme %i: passa i controlli di check_map e il caricatore del gioco', (seme) => {
    const g = mappa(seme);
    expect(g.controllo).toMatchObject({ ok: true, incroci: 0, sovrapposte: 0, collegamentiValidi: true });
    expect(g.controllo.raggiungibili).toBe(g.controllo.caselle);
    expect(g.controllo.tornanoAlVia).toBe(g.controllo.caselle);
    expect(() => caricaMappa(g.file)).not.toThrow();
  }, 30_000);

  it.each(SEMI)('seme %i: misure come il generatore di riferimento', (seme) => {
    const g = mappa(seme);
    expect(g.rete.giro).toBeGreaterThanOrEqual(115);
    expect(g.rete.giro).toBeLessThanOrEqual(165);
    expect(g.file.caselle.length).toBeGreaterThanOrEqual(290);
    expect(g.file.caselle.length).toBeLessThanOrEqual(400);
    expect(g.controllo.bivi).toBeGreaterThanOrEqual(7);
    expect(g.controllo.bivi).toBeLessThanOrEqual(13);
    for (const c of g.file.caselle) {
      expect(c.x).toBeGreaterThanOrEqual(0);
      expect(c.x).toBeLessThan(g.mondo.larghezza);
      expect(c.y).toBeGreaterThanOrEqual(0);
      expect(c.y).toBeLessThan(g.mondo.altezza);
      // nessuna casella nel lago
      expect(g.mondo.lago[c.y * g.mondo.larghezza + c.x]).toBe(0);
    }
  }, 30_000);

  it.each(SEMI)('seme %i: caselle fisse (Via, 5 Santuari, 10 Negozi, 2 Portali, Leva con scorciatoia)', (seme) => {
    const { file, rete } = mappa(seme);
    const conta = (tipo: string) => file.caselle.filter((c) => c.tipo === tipo).length;
    expect(file.partenza).toBe('c0');
    expect(file.caselle[0]!.tipo).toBe('via');
    expect(conta('via')).toBe(1);
    expect(conta('santuario')).toBe(5);
    expect(conta('negozio')).toBe(10);
    expect(conta('portale')).toBe(2);
    expect(conta('leva')).toBeGreaterThanOrEqual(1);
    expect(file.scorciatoie.length).toBe(conta('leva'));
    // Santuari e negozi stanno sull'anello principale
    const indice = (id: string) => Number(id.slice(1));
    for (const c of file.caselle.filter((x) => x.tipo === 'santuario' || x.tipo === 'negozio')) expect(indice(c.id)).toBeLessThan(rete.giro);
    // i portali portano avanti sull'anello, mai sul Via o su un altro portale
    for (const c of file.caselle.filter((x) => x.tipo === 'portale')) {
      const d = file.caselle[indice(c.portale!.destinazione)]!;
      expect(indice(d.id)).toBeGreaterThan(indice(c.id));
      expect(['via', 'portale']).not.toContain(d.tipo);
    }
    // bivio solo con più strade, e viceversa
    for (const c of file.caselle) expect(c.successivi.length > 1).toBe(c.tipo === 'bivio');
  }, 30_000);

  it.each(SEMI)('seme %i: le 5 aree si incontrano in ordine lungo l\'anello, a partire dal Bosco', (seme) => {
    const { file, rete } = mappa(seme);
    const aree = file.caselle.slice(0, rete.giro).map((c) => c.area);
    expect(aree[0]).toBe('bosco');
    const sequenza = aree.filter((a, i) => i === 0 || a !== aree[i - 1]);
    // Ogni area compare; le aree si susseguono nell'ordine di AREE (qualche ritorno al confine è ammesso).
    for (const a of AREE) expect(aree).toContain(a);
    const ordinata = sequenza.filter((a, i) => i === 0 || AREE.indexOf(a) >= AREE.indexOf(sequenza[i - 1]!) || a === 'bosco');
    expect(ordinata.length / sequenza.length).toBeGreaterThan(0.6);
  }, 30_000);

  it('il mondo: 5 aree, 5 livelli, lago nelle Cascate, acqua = lago + stagni + fiumi', () => {
    const { mondo: m } = mappa(7);
    expect(new Set(m.regione)).toEqual(new Set([0, 1, 2, 3, 4]));
    expect(Math.max(...new Set(m.livello))).toBe(4);
    expect(Math.min(...new Set(m.livello))).toBe(0);
    const lago = { x: Math.round(m.centroLago.x), y: Math.round(m.centroLago.y) };
    expect(m.lago[lago.y * m.larghezza + lago.x]).toBe(1);
    for (let i = 0; i < m.acqua.length; i += 97) expect(m.acqua[i]).toBe(m.lago[i]! | m.stagni[i]! | m.fiume[i]!);
  }, 30_000);
});

describe('controlli della mappa (check_map)', () => {
  const base = (): FileMappa => ({
    versione: 1,
    partenza: 'a',
    caselle: [
      { id: 'a', tipo: 'via', area: 'bosco', successivi: ['b'], x: 0, y: 0 },
      { id: 'b', tipo: 'normale', area: 'bosco', successivi: ['c'], x: 100, y: 0 },
      { id: 'c', tipo: 'normale', area: 'bosco', successivi: ['d'], x: 100, y: 100 },
      { id: 'd', tipo: 'normale', area: 'bosco', successivi: ['a'], x: 0, y: 100 },
    ],
    scorciatoie: [],
  });

  it('una mappa pulita passa', () => {
    expect(controllaMappa(base()).ok).toBe(true);
  });

  it.each<[string, (f: FileMappa) => void, Partial<ReturnType<typeof controllaMappa>>]>([
    ['due strade che si incrociano', (f) => ((f.caselle[0]!.successivi = ['b', 'c']), (f.caselle[1]!.successivi = ['c', 'd'])), { incroci: 1 }],
    ['caselle sovrapposte', (f) => ((f.caselle[2]!.x = 5), (f.caselle[2]!.y = 5)), { sovrapposte: 1 }],
    ['collegamento a una casella inesistente', (f) => (f.caselle[1]!.successivi = ['zzz']), { collegamentiValidi: false }],
    ['casella irraggiungibile', (f) => f.caselle.push({ id: 'e', tipo: 'normale', area: 'bosco', successivi: ['a'], x: 300, y: 300 }), { raggiungibili: 4 }],
    ['vicolo cieco (non si torna al Via)', (f) => (f.caselle[3]!.successivi = ['c']), { tornanoAlVia: 1 }],
  ])('scopre: %s', (_n, rompi, atteso) => {
    const f = base();
    rompi(f);
    const esito = controllaMappa(f);
    expect(esito.ok).toBe(false);
    expect(esito).toMatchObject(atteso);
  });

  it('le scorciatoie contano come strade', () => {
    const f = base();
    f.caselle.push({ id: 'e', tipo: 'normale', area: 'bosco', successivi: ['c'], x: 50, y: 50 });
    expect(controllaMappa(f).raggiungibili).toBe(4);
    f.scorciatoie.push({ id: 's', da: 'a', verso: 'e' });
    expect(controllaMappa(f).raggiungibili).toBe(5);
  });
});

describe('disegno della mappa', () => {
  const finto = () => ({ larghezza: 16, altezza: 16, dati: new Uint8Array(16 * 16 * 4).fill(200) });

  it('immagine piena, nido sull\'asciutto, strutture sulla mappa e fuori da sentieri e acqua', () => {
    const g = mappa(7);
    const d = disegnaMondo(g, finto);
    const W = g.mondo.larghezza;
    expect(d.pixel.length).toBe(W * g.mondo.altezza * 4);
    for (let i = 3; i < d.pixel.length; i += 4 * 101) expect(d.pixel[i]).toBe(255);
    expect(g.mondo.acqua[d.nido.y * W + d.nido.x]).toBe(0);
    expect(d.sprite.length).toBeGreaterThan(300);
    for (const s of d.sprite) {
      const lato = DIMENSIONE[s.nome];
      expect(s.x).toBeGreaterThanOrEqual(0);
      expect(s.x + lato).toBeLessThanOrEqual(W);
      if (s.nome === 'cascata') continue; // le cascate stanno apposta sul bordo del lago
      const piede = (s.y + lato - 1) * W + s.x + Math.floor(lato / 2);
      expect(g.mondo.acqua[piede]).toBe(0);
    }
    // nessuna casella coperta: il piede di ogni struttura sta lontano dalle caselle
    for (const s of d.sprite.filter((x) => x.nome !== 'cascata' && x.nome !== 'casetta' && x.nome !== 'casetta_blu')) {
      const lato = DIMENSIONE[s.nome];
      const cx = s.x + lato / 2;
      const cy = s.y + lato - 1;
      for (const c of g.file.caselle) expect(Math.hypot(c.x - cx, c.y - cy)).toBeGreaterThan(8);
    }
  }, 30_000);

  it('stesso seme, stesso disegno; in ordine dall\'alto in basso', () => {
    const g = mappa(42);
    const a = disegnaMondo(g, finto);
    const b = disegnaMondo(g, finto);
    expect(b.sprite).toEqual(a.sprite);
    expect(Buffer.from(b.pixel).equals(Buffer.from(a.pixel))).toBe(true);
  }, 30_000);
});

describe('partite sulla mappa generata', () => {
  it.each([7, 42])('seme %i: 4 bot giocano 30 turni senza azioni rifiutate', (seme) => {
    const { mappa: m } = mappaGenerata(seme);
    let stato = nuovaPartita(
      { mappa: m, contenuti: contenutiProva(), turniTotali: 30, giocatori: ['A', 'B', 'C', 'D'].map((nome) => ({ nome, tipo: 'bot' as const })) },
      seme,
    );
    for (let passi = 0; stato.fase.tipo !== 'finita'; passi++) {
      if (passi > 10_000) throw new Error('non finisce');
      const azione = azioneBotSemplice(stato);
      const r = applicaAzione(stato, azione);
      if (!r.ok) throw new Error(`${r.errore} su ${JSON.stringify(azione)}`);
      stato = r.stato;
    }
    expect(stato.draghi.every((d) => d.comparso && d.partito)).toBe(true);
    expect(stato.giocatori.some((g) => g.giri > 0)).toBe(true);
  }, 60_000);
});
