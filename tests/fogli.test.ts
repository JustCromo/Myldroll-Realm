import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import datiCreature from '../src/assets/creature/creature.json' with { type: 'json' };
import datiDraghi from '../src/assets/draghi/draghi.json' with { type: 'json' };
import datiEffetti from '../src/assets/effetti/effetti.json' with { type: 'json' };
import { caricaEffetti, caricaFogliCreature, caricaFogliDraghi, EFFETTI, fotogrammiRiga, nomeFile } from '../src/game/fogli.ts';
import { contenutiDelGioco } from '../src/data/contenuti.ts';
import { AREE } from '../src/engine/tipi.ts';

const c = contenutiDelGioco();
const idCreature = c.creature.map((x) => x.id);
const idDraghi = c.draghi.map((x) => x.id);
const asset = (percorso: string) => fileURLToPath(new URL(`../src/assets/${percorso}`, import.meta.url));

describe('fogli animati del pacchetto', () => {
  it('creature, draghi ed effetti del pacchetto sono validi e coprono tutto il gioco', () => {
    expect(() => caricaFogliCreature(datiCreature, idCreature)).not.toThrow();
    expect(() => caricaFogliDraghi(datiDraghi, idDraghi)).not.toThrow();
    expect(() => caricaEffetti(datiEffetti)).not.toThrow();
  });

  it('ogni creatura, drago, reliquia, Presagio, titolo, effetto e arena ha la sua immagine', () => {
    for (const id of idCreature) expect(existsSync(asset(`creature/${nomeFile(id)}.png`)), id).toBe(true);
    for (const id of idDraghi) expect(existsSync(asset(`draghi/${nomeFile(id)}.png`)), id).toBe(true);
    for (const r of c.reliquie) expect(existsSync(asset(`reliquie/${nomeFile(r.id)}.png`)), r.id).toBe(true);
    for (const p of c.presagi) expect(existsSync(asset(`presagi/${nomeFile(p.id)}.png`)), p.id).toBe(true);
    for (const t of c.titoli) expect(existsSync(asset(`titoli/${nomeFile(t.id)}.png`)), t.id).toBe(true);
    for (const e of EFFETTI) expect(existsSync(asset(`effetti/${e}.png`)), e).toBe(true);
    for (const a of AREE) expect(existsSync(asset(`arena/${a}.png`)), a).toBe(true);
  });

  it('le creature del pacchetto stanno nella stessa area del gioco', () => {
    const d = caricaFogliCreature(datiCreature, idCreature);
    for (const x of c.creature) expect(d.creature[nomeFile(x.id)]!.area).toBe(x.area);
  });

  it('nomi dei file: camelCase → snake_case', () => {
    expect(nomeFile('serpeDAcqua')).toBe('serpe_d_acqua');
    expect(nomeFile('occhioDOmbra')).toBe('occhio_d_ombra');
    expect(nomeFile('cinghialino')).toBe('cinghialino');
  });

  it('fotogrammi per riga', () => {
    expect(fotogrammiRiga(3, { row: 2, frames: 2 })).toEqual([6, 7]);
    expect(fotogrammiRiga(4, { row: 0, frames: 4 })).toEqual([0, 1, 2, 3]);
  });

  const copia = <T>(x: T): T => structuredClone(x) as T;
  it.each<[string, () => unknown]>([
    ['creatura mancante', () => caricaFogliCreature({ ...copia(datiCreature), creature: {} }, idCreature)],
    ['animazione mancante', () => {
      const d = copia(datiCreature) as { animations: Record<string, unknown> };
      delete d.animations.colpita;
      return caricaFogliCreature(d, idCreature);
    }],
    ['più fotogrammi delle colonne', () => {
      const d = copia(datiCreature) as { animations: { attacco: { frames: number } } };
      d.animations.attacco.frames = 9;
      return caricaFogliCreature(d, idCreature);
    }],
    ['campo in più', () => caricaFogliDraghi({ ...copia(datiDraghi), script: 'alert(1)' }, idDraghi)],
    ['drago mancante', () => caricaFogliDraghi({ ...copia(datiDraghi), draghi: ['fuoco'] }, idDraghi)],
    ['nome con caratteri strani', () => caricaFogliDraghi({ ...copia(datiDraghi), draghi: ['../segreto'] }, [])],
    ['misure assurde', () => caricaEffetti({ ...copia(datiEffetti), colpo: { frameWidth: 99999, frameHeight: 32, frames: 4, fps: 12, loop: false } })],
    ['effetto mancante', () => {
      const d = copia(datiEffetti) as Record<string, unknown>;
      delete d.portale;
      return caricaEffetti(d);
    }],
    ['non è un oggetto', () => caricaEffetti('ciao')],
  ])('rifiuta un file con %s', (_n, carica) => {
    expect(carica).toThrow(/non valido|manca|fotogrammi/);
  });
});
