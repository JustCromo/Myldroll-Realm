import { describe, expect, it } from 'vitest';
import { applicaAzione, nuovaPartita } from '../src/engine/partita.ts';
import { eUltimo, inTestaPerTitolo, prezzoPer, probabilitaReliquia, sogliaCreatura } from '../src/engine/flusso.ts';
import { caricaContenuti, caricaMappa } from '../src/data/schemi.ts';
import { classifica } from '../src/engine/classifica.ts';
import type { EventoGioco, RisultatoAzione, StatoPartita } from '../src/engine/tipi.ts';
import { conTiri, contenutiProva, fileContenuti, partitaDiProva, partitaSuMappa, senzaAggiusti, type CasellaFile } from './aiuto.ts';

function ok(r: RisultatoAzione): { stato: StatoPartita; eventi: EventoGioco[] } {
  if (!r.ok) throw new Error(`azione rifiutata: ${r.errore}`);
  return r;
}
const tipi = (eventi: EventoGioco[]) => eventi.map((e) => e.tipo);
const g1 = (s: StatoPartita) => s.giocatori[0]!;
const g2 = (s: StatoPartita) => s.giocatori[1]!;

/** via → a → cr(creatura) → f(fortuna) → s(sfortuna) → e(evento) → c(leva) → via, scorciatoia "sc" da a a c. */
function fileMappa() {
  const c = (id: string, tipo: string, succ: string, x: number, extra: Partial<CasellaFile> = {}): CasellaFile => ({
    id, tipo, area: 'bosco', successivi: [succ], x, y: 0, ...extra,
  });
  return {
    versione: 1,
    partenza: 'via',
    caselle: [
      c('via', 'via', 'a', 0),
      c('a', 'normale', 'cr', 1),
      c('cr', 'creatura', 'f', 2),
      c('f', 'fortuna', 's', 3),
      c('s', 'sfortuna', 'e', 4),
      c('e', 'evento', 'c', 5),
      c('c', 'leva', 'via', 6, { leva: 'sc' }),
    ],
    scorciatoie: [{ id: 'sc', da: 'a', verso: 'c' }],
  };
}

/** Partita a 2 con proprio quel Presagio (l'unico nel mazzo); il lupo grigio è la prossima creatura. */
function conPresagio(presagio: string | null): StatoPartita {
  const contenuti = contenutiProva();
  contenuti.presagi = contenuti.presagi.filter((p) => p.id === presagio);
  const stato = senzaAggiusti(
    nuovaPartita(
      {
        mappa: caricaMappa(fileMappa()),
        contenuti,
        giocatori: [
          { nome: 'Anna', tipo: 'umano' },
          { nome: 'Bruno', tipo: 'umano' },
        ],
      },
      1,
    ),
  );
  stato.mazziCreature.bosco = ['lupoGrigio'];
  return stato;
}
const tira = (s: StatoPartita, giocatore = 'g1') => ok(applicaAzione(s, { tipo: 'tira', giocatore }));
/** Il primo giocatore parte da `da` coi d12 `tiri`. */
const da = (s: StatoPartita, posizione: string, tiri: number[]) => {
  g1(s).posizione = posizione;
  return conTiri(s, tiri);
};
const lupo = (s: StatoPartita) => s.contenuti.creature.find((c) => c.id === 'lupoGrigio')!;

describe('Presagio e titoli a inizio partita', () => {
  it('si pescano 1 Presagio e 2 titoli diversi, sempre uguali con lo stesso seme', () => {
    const crea = (seme: number) =>
      nuovaPartita(
        { mappa: caricaMappa(fileMappa()), contenuti: contenutiProva(), giocatori: [{ nome: 'A', tipo: 'bot' }, { nome: 'B', tipo: 'bot' }] },
        seme,
      );
    const s = crea(3);
    expect(s.presagio).not.toBeNull();
    expect(s.titoli).toHaveLength(2);
    expect(new Set(s.titoli).size).toBe(2);
    expect(crea(3).presagio).toBe(s.presagio);
    expect(crea(3).titoli).toEqual(s.titoli);
    const presagi = new Set(Array.from({ length: 80 }, (_v, i) => crea(i + 1).presagio));
    expect(presagi.size).toBe(8);
  });

  it('senza Presagi nel mazzo la partita parte senza', () => {
    expect(conPresagio('inesistente').presagio).toBeNull();
  });
});

describe('Presagi', () => {
  it('Luna piena: creature +2 alla soglia, premi doppi', () => {
    const s = conPresagio('lunaPiena');
    expect(sogliaCreatura(s, lupo(s))).toBe(9);
    const dentro = tira(da(s, 'a', [1, 8])).stato; // 8 + Forza 1 = 9: basta giusto
    const { eventi } = ok(applicaAzione(dentro, { tipo: 'affrontaCreatura', giocatore: 'g1', scelta: 'combatti' }));
    expect(eventi).toContainEqual(expect.objectContaining({ tipo: 'tiroCreatura', soglia: 9, totale: 9, riuscito: true }));
    expect(eventi).toContainEqual(expect.objectContaining({ tipo: 'gloria', variazione: 6 }));
    expect(eventi).toContainEqual(expect.objectContaining({ tipo: 'monete', variazione: 4 }));
  });

  it('Mercato nero: metà prezzo (arrotondato in su), niente Scudi', () => {
    const s = conPresagio('mercatoNero');
    expect(prezzoPer(s, g1(s), 'd4')).toBe(2);
    expect(prezzoPer(s, g1(s), 'd20')).toBe(6);
    expect(prezzoPer(s, g1(s), 'scudo')).toBeNull();
  });

  it('Vento favorevole: +1 passo a ogni tiro, il dado resta quello', () => {
    const { stato, eventi } = tira(da(conPresagio('ventoFavorevole'), 'via', [2]));
    expect(eventi).toContainEqual(expect.objectContaining({ tipo: 'dadoTirato', valore: 2 }));
    expect(eventi).toContainEqual({ tipo: 'bonusMovimento', giocatore: 'g1', valore: 1 });
    expect(g1(stato).posizione).toBe('f');
  });

  it('Anno di magra: Monete delle caselle dimezzate (minimo 1), creature +1 Gloria', () => {
    const s = conPresagio('annoDiMagra');
    const fortuna = tira(da(s, 'cr', [1, 1])); // Fortuna 1+1 = 2 → +2 Monete, dimezzate
    expect(fortuna.eventi).toContainEqual(expect.objectContaining({ tipo: 'monete', variazione: 1 }));
    const dentro = tira(da(conPresagio('annoDiMagra'), 'a', [1, 12])).stato;
    const { eventi } = ok(applicaAzione(dentro, { tipo: 'affrontaCreatura', giocatore: 'g1', scelta: 'combatti' }));
    expect(eventi).toContainEqual(expect.objectContaining({ tipo: 'gloria', variazione: 4 }));
    expect(eventi).toContainEqual(expect.objectContaining({ tipo: 'monete', variazione: 1 }));
  });

  it('Pellegrinaggio: il Via dà 5 Gloria e 2 Monete', () => {
    const { eventi } = tira(da(conPresagio('pellegrinaggio'), 'c', [1]));
    expect(eventi).toContainEqual({ tipo: 'passaggioVia', giocatore: 'g1', gloria: 5, monete: 2 });
  });

  it('Sentieri aperti: tutte le scorciatoie aperte dall\'inizio', () => {
    expect(conPresagio('sentieriAperti').scorciatoieAperte).toEqual(['sc']);
    expect(conPresagio(null).scorciatoieAperte).toEqual([]);
  });

  it('Tesori sepolti: +25% di trovare una reliquia, ma solo dove si poteva già', () => {
    const s = conPresagio('tesoriSepolti');
    expect(probabilitaReliquia(s, lupo(s))).toBe(50);
    expect(probabilitaReliquia(s, { ...lupo(s), reliquia: 0 })).toBe(0);
    expect(probabilitaReliquia(s, { ...lupo(s), reliquia: 90 })).toBe(100);
  });

  it('Borse piene: si parte con 8 Monete, prezzi +25%', () => {
    const s = conPresagio('borsePiene');
    expect(s.giocatori.every((g) => g.monete === 8)).toBe(true);
    expect(prezzoPer(s, g1(s), 'd4')).toBe(4);
  });

  it('Presagio e Drago d\'Oro si sommano', () => {
    const s = conPresagio('mercatoNero');
    s.reame = { drago: 'oro', zone: [], caselle: [g1(s).posizione], bivi: [], ghiaccio: [], chiuse: [], scoperte: [] };
    expect(prezzoPer(s, g1(s), 'd20')).toBe(9);
    // Fuori dalle zone dell'Oro vale solo il Presagio.
    s.reame.caselle = [];
    expect(prezzoPer(s, g1(s), 'd20')).toBeLessThan(9);
  });
});

describe('rimonta', () => {
  it('chi è ultimo in Gloria non è nessuno se sono tutti pari', () => {
    const s = conPresagio(null);
    expect(s.giocatori.some((g) => eUltimo(s, g))).toBe(false);
    g2(s).gloria = 3;
    expect(eUltimo(s, g1(s))).toBe(true);
    expect(eUltimo(s, g2(s))).toBe(false);
  });

  it('sulla Fortuna l\'ultimo prende 1 Moneta in più, mai Gloria', () => {
    const s = da(conPresagio(null), 'cr', [1, 1]);
    g2(s).gloria = 3;
    const { stato, eventi } = tira(s);
    expect(eventi).toContainEqual({ tipo: 'aiutoRimonta', giocatore: 'g1', aiuto: 'monete', valore: 1 });
    expect(g1(stato).monete).toBe(3);
    expect(g1(stato).gloria).toBe(0);
  });

  it('sulla Sfortuna l\'ultimo ha +1 al tiro', () => {
    const s = da(conPresagio(null), 'f', [1, 1]);
    g2(s).gloria = 3;
    const { eventi } = tira(s);
    expect(eventi).toContainEqual(expect.objectContaining({ tipo: 'tiroTabella', tabella: 'sfortuna', dado: 1, bonus: 2, totale: 3 }));
    expect(tipi(eventi)).not.toContain('saltaProssimoTurno');
  });

  it('chi è primo non riceve aiuti', () => {
    const s = da(conPresagio(null), 'cr', [1, 1]);
    g1(s).gloria = 3;
    expect(tipi(tira(s).eventi)).not.toContain('aiutoRimonta');
  });

  it('perdere Gloria apposta non conviene: l\'aiuto vale meno di 1 Gloria persa', () => {
    // L'aiuto più grande è 1 Moneta per Fortuna o +1 su una Sfortuna; un passaggio dal Via vale 3 Gloria.
    const r = contenutiProva().regole;
    expect(r.rimonta.moneteFortuna).toBeLessThanOrEqual(1);
    expect(r.rimonta.bonusSfortuna).toBeLessThanOrEqual(1);
  });
});

describe('titoli bonus', () => {
  /** Ultimo turno: g1 e g2 tirano 1 dal Via (su "a", casella normale), poi la partita finisce. */
  function allaFine(modifica: (s: StatoPartita) => void) {
    const s = conPresagio(null);
    s.turniTotali = 1;
    modifica(s);
    const primo = tira(conTiri(s, [1]));
    return tira(conTiri(primo.stato, [1]), 'g2');
  }

  it('a fine partita +5 Gloria a chi è in testa, a tutti i pari merito; un titolo a zero non va a nessuno', () => {
    const { stato, eventi } = allaFine((s) => {
      s.titoli = ['cacciatore', 'tesoriere', 'devoto'];
      g1(s).creatureBattute = 2;
      g2(s).creatureBattute = 2;
      g1(s).monete = 5;
      g2(s).monete = 3;
    });
    expect(stato.fase.tipo).toBe('finita');
    expect(eventi).toContainEqual({ tipo: 'titoloAssegnato', titolo: 'cacciatore', giocatori: ['g1', 'g2'], valore: 2, gloria: 5 });
    expect(eventi).toContainEqual({ tipo: 'titoloAssegnato', titolo: 'tesoriere', giocatori: ['g1'], valore: 5, gloria: 5 });
    expect(eventi.filter((e) => e.tipo === 'titoloAssegnato')).toHaveLength(2);
    expect(tipi(eventi).at(-1)).toBe('partitaFinita');
    expect(g1(stato).gloria).toBe(10);
    expect(g2(stato).gloria).toBe(5);
    expect(classifica(stato)[0]!.giocatore.id).toBe('g1');
  });

  it('chi è in testa si vede anche durante la partita', () => {
    const s = conPresagio(null);
    g2(s).casellePercorse = 4;
    expect(inTestaPerTitolo(s, 'viaggiatore')).toEqual({ giocatori: [g2(s)], valore: 4 });
    expect(inTestaPerTitolo(s, 'cacciatore').giocatori).toEqual([]);
    expect(inTestaPerTitolo(s, 'inventato').giocatori).toEqual([]);
  });

  it('i contatori dei titoli crescono: giri, eventi rischiosi', () => {
    const giro = tira(da(conPresagio(null), 'c', [1])).stato;
    expect(g1(giro).giri).toBe(1);
    const evento = tira(da(conPresagio(null), 's', [1])).stato;
    expect(evento.fase.tipo).toBe('sceltaEvento');
    const dopo = ok(applicaAzione(evento, { tipo: 'scegliEvento', giocatore: 'g1', scelta: 'rischiosa' })).stato;
    expect(g1(dopo).eventiRischiosi).toBe(1);
  });

  it('niente titoli se la regola ne pesca 0', () => {
    const contenuti = contenutiProva();
    contenuti.regole.titoli.perPartita = 0;
    const s = nuovaPartita({ mappa: caricaMappa(fileMappa()), contenuti, giocatori: [{ nome: 'A', tipo: 'bot' }, { nome: 'B', tipo: 'bot' }] }, 1);
    expect(s.titoli).toEqual([]);
  });
});

describe('file dei Presagi e dei titoli', () => {
  type File = ReturnType<typeof fileContenuti>;
  it.each<[string, (f: File) => void, RegExp]>([
    ['Presagio con usabile inesistente', (f) => (f.presagi[1]!.modificatori = [{ tipo: 'escludiUsabili', usabili: ['bazooka'] }]), /bazooka/],
    ['modificatore sconosciuto', (f) => (f.presagi[0]!.modificatori = [{ tipo: 'gloriaInfinita' }]), /presagi/i],
    ['prezzi gratis', (f) => (f.presagi[0]!.modificatori = [{ tipo: 'prezzi', percentuale: -100 }]), /presagi/i],
    ['Presagio senza modificatori', (f) => (f.presagi[0]!.modificatori = []), /presagi/i],
    ['nessun Presagio', (f) => (f.presagi = []), /presagi/i],
    ['Presagio ripetuto', (f) => (f.presagi[1]!.id = f.presagi[0]!.id), /ripetuto/],
    ['id pericoloso', (f) => (f.presagi[0]!.id = '__proto__'), /presagi/i],
    ['misura sconosciuta', (f) => (f.titoli[0]!.misura = 'barzellette'), /titoli/i],
    ['titolo ripetuto', (f) => (f.titoli[1]!.id = f.titoli[0]!.id), /ripetuto/],
    ['più titoli da pescare di quelli che ci sono', (f) => (f.titoli = f.titoli.slice(0, 1)), /titoli/i],
    ['regola dei titoli mancante', (f) => delete (f.regole as { titoli?: unknown }).titoli, /regole/i],
    ['rimonta esagerata', (f) => ((f.regole as { rimonta: { moneteFortuna: number } }).rimonta.moneteFortuna = 50), /regole/i],
  ])('rifiuta: %s', (_n, modifica, messaggio) => {
    const f = fileContenuti();
    modifica(f);
    expect(() => caricaContenuti(f)).toThrow(messaggio);
  });

  it('i file veri hanno 8 Presagi e 8 titoli', () => {
    const c = contenutiProva();
    expect(c.presagi).toHaveLength(8);
    expect(c.titoli).toHaveLength(8);
  });
});

describe('partite intere', () => {
  it('con ogni Presagio una partita di bot finisce senza azioni rifiutate e assegna i titoli', async () => {
    const { azioneBotSemplice } = await import('../src/bots/semplice.ts');
    for (const presagio of contenutiProva().presagi.map((p) => p.id)) {
      const contenuti = contenutiProva();
      contenuti.presagi = contenuti.presagi.filter((p) => p.id === presagio);
      let stato = nuovaPartita(
        {
          mappa: partitaDiProva().mappa,
          contenuti,
          turniTotali: 20,
          giocatori: ['A', 'B', 'C'].map((nome) => ({ nome, tipo: 'bot' as const })),
        },
        7,
      );
      const titoli: EventoGioco[] = [];
      for (let i = 0; stato.fase.tipo !== 'finita'; i++) {
        if (i > 6000) throw new Error('non finisce');
        const r = applicaAzione(stato, azioneBotSemplice(stato));
        if (!r.ok) throw new Error(`${presagio}: ${r.errore}`);
        titoli.push(...r.eventi.filter((e) => e.tipo === 'titoloAssegnato'));
        stato = r.stato;
      }
      expect(titoli.length).toBeGreaterThan(0);
    }
  }, 120_000);

  it('partitaSuMappa resta senza Presagio (i test non dipendono dal caso)', () => {
    expect(partitaSuMappa(fileMappa()).presagio).toBeNull();
  });
});
