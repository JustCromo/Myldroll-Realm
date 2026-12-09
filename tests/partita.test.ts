import { describe, expect, it } from 'vitest';
import { caricaMappa } from '../src/data/schemi.ts';
import { applicaAzione, ErroreConfig, giocatoreAttivo, nuovaPartita } from '../src/engine/partita.ts';
import type { EventoGioco, RisultatoAzione, StatoPartita } from '../src/engine/tipi.ts';
import { azioneBotSemplice } from '../src/bots/semplice.ts';
import { contenutiProva, fileMappaMini, mappaProva, partitaDiProva, senzaAggiusti } from './aiuto.ts';

function ok(r: RisultatoAzione): { stato: StatoPartita; eventi: EventoGioco[] } {
  if (!r.ok) throw new Error(`azione rifiutata: ${r.errore}`);
  return r;
}

/** Partita sulla mappa mini con il primo giocatore già fermo sul bivio. */
function suBivio(seme = 5): StatoPartita {
  const stato = senzaAggiusti(nuovaPartita(
    { mappa: caricaMappa(fileMappaMini()), contenuti: contenutiProva(), giocatori: [{ nome: 'A', tipo: 'umano' }, { nome: 'B', tipo: 'umano' }] },
    seme,
  ));
  stato.giocatori[0]!.posizione = 'b';
  return stato;
}

function giocaTutta(stato: StatoPartita): { stato: StatoPartita; azioni: number } {
  let azioni = 0;
  while (stato.fase.tipo !== 'finita') {
    stato = ok(applicaAzione(stato, azioneBotSemplice(stato))).stato;
    if (++azioni > 100_000) throw new Error('partita infinita');
  }
  return { stato, azioni };
}

describe('nuovaPartita', () => {
  it('mette tutti sul Via al turno 1, tocca al primo giocatore', () => {
    const s = partitaDiProva(1, 30, 4);
    expect(s.giocatori.map((g) => g.id)).toEqual(['g1', 'g2', 'g3', 'g4']);
    expect(s.giocatori.every((g) => g.posizione === 'via')).toBe(true);
    expect(s.turno).toBe(1);
    expect(s.turniTotali).toBe(30);
    expect(s.semeIniziale).toBe(1);
    expect(s.fase).toEqual({ tipo: 'attesaTiro' });
    expect(giocatoreAttivo(s)?.id).toBe('g1');
  });

  it('usa 30 turni se non indicato', () => {
    const s = nuovaPartita({ mappa: mappaProva(), contenuti: contenutiProva(), giocatori: [{ nome: 'A', tipo: 'umano' }, { nome: 'B', tipo: 'bot' }] }, 1);
    expect(s.turniTotali).toBe(30);
  });

  it('lo stato è serializzabile in JSON senza perdite', () => {
    const s = partitaDiProva();
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });

  const mappa = mappaProva();
  const contenuti = contenutiProva();
  const due = [{ nome: 'A', tipo: 'umano' as const }, { nome: 'B', tipo: 'umano' as const }];
  it.each<[string, () => unknown]>([
    ['un solo giocatore', () => nuovaPartita({ mappa, contenuti, giocatori: [due[0]!] }, 1)],
    ['cinque giocatori', () => nuovaPartita({ mappa, contenuti, giocatori: [...due, ...due, due[0]!] }, 1)],
    ['nome vuoto', () => nuovaPartita({ mappa, contenuti, giocatori: [{ nome: '   ', tipo: 'umano' }, due[1]!] }, 1)],
    ['nome troppo lungo', () => nuovaPartita({ mappa, contenuti, giocatori: [{ nome: 'x'.repeat(21), tipo: 'umano' }, due[1]!] }, 1)],
    ['tipo sconosciuto', () => nuovaPartita({ mappa, contenuti, giocatori: [{ nome: 'A', tipo: 'admin' as 'bot' }, due[1]!] }, 1)],
    ['zero turni', () => nuovaPartita({ mappa, contenuti, giocatori: due, turniTotali: 0 }, 1)],
    ['turni non interi', () => nuovaPartita({ mappa, contenuti, giocatori: due, turniTotali: 2.5 }, 1)],
    ['seme non intero', () => nuovaPartita({ mappa, contenuti, giocatori: due }, 0.5)],
    ['seme NaN', () => nuovaPartita({ mappa, contenuti, giocatori: due }, Number.NaN)],
    [
      'due giocatori con lo stesso avatar',
      () =>
        nuovaPartita(
          { mappa, contenuti, giocatori: [{ ...due[0]!, avatar: 'slime' }, { ...due[1]!, avatar: 'slime' }] },
          1,
        ),
    ],
    ['avatar con caratteri strani', () => nuovaPartita({ mappa, contenuti, giocatori: [{ ...due[0]!, avatar: '../x' }, due[1]!] }, 1)],
  ])('rifiuta la configurazione: %s', (_nome, crea) => {
    expect(crea).toThrow(ErroreConfig);
  });

  it('salva l\'avatar scelto (o null se non indicato)', () => {
    const s = nuovaPartita({ mappa, contenuti, giocatori: [{ ...due[0]!, avatar: 'goccia' }, due[1]!] }, 1);
    expect(s.giocatori.map((g) => g.avatar)).toEqual(['goccia', null]);
  });

  it('il nome viene ripulito dagli spazi', () => {
    const s = nuovaPartita({ mappa, contenuti, giocatori: [{ nome: '  Ivan ', tipo: 'umano' }, due[1]!] }, 1);
    expect(s.giocatori[0]!.nome).toBe('Ivan');
  });
});

describe('tiro e movimento', () => {
  it('il d12 muove esattamente del valore tirato lungo i successivi', () => {
    const s = partitaDiProva(3);
    const { stato, eventi } = ok(applicaAzione(s, { tipo: 'tira', giocatore: 'g1' }));
    const tiro = eventi.find((e) => e.tipo === 'dadoTirato');
    expect(tiro).toMatchObject({ facce: 12 });
    const valore = (tiro as { valore: number }).valore;
    expect(valore).toBeGreaterThanOrEqual(1);
    expect(valore).toBeLessThanOrEqual(12);

    const passi = eventi.filter((e) => e.tipo === 'passo');
    // Il bivio della mappa di prova è a c8: con un d12 dal Via ci si può arrivare (8 passi).
    const bivio = eventi.find((e) => e.tipo === 'bivioRaggiunto');
    expect(passi).toHaveLength(bivio ? 8 : valore);
    let da = 'via';
    for (const p of passi) {
      expect(p).toMatchObject({ da });
      expect(stato.mappa.caselle[da]!.successivi).toContain((p as { a: string }).a);
      da = (p as { a: string }).a;
    }
    expect(stato.giocatori[0]!.posizione).toBe(da);
  });

  it('dopo il tiro tocca al giocatore successivo', () => {
    // Cerca un seme in cui il primo tiro non arriva al bivio.
    for (let seme = 1; seme < 100; seme++) {
      const r = ok(applicaAzione(partitaDiProva(seme), { tipo: 'tira', giocatore: 'g1' }));
      if (r.stato.fase.tipo !== 'attesaTiro') continue;
      expect(r.eventi.map((e) => e.tipo)).toContain('turnoFinito');
      expect(giocatoreAttivo(r.stato)?.id).toBe('g2');
      return;
    }
    throw new Error('nessun seme adatto');
  });

  it('non modifica mai lo stato ricevuto', () => {
    const s = partitaDiProva(8);
    const copia = structuredClone(s);
    ok(applicaAzione(s, { tipo: 'tira', giocatore: 'g1' }));
    applicaAzione(s, { tipo: 'tira', giocatore: 'g2' });
    expect(s).toEqual(copia);
  });

  it('il seme iniziale resta quello di partenza anche dopo i tiri', () => {
    const { stato } = giocaTutta(partitaDiProva(42, 3, 2));
    expect(stato.semeIniziale).toBe(42);
    expect(stato.seme).not.toBe(42);
    const rigiocata = giocaTutta(partitaDiProva(stato.semeIniziale, 3, 2));
    expect(rigiocata.stato).toEqual(stato);
  });

  it('con lo stesso seme la partita si ripete identica', () => {
    const a = giocaTutta(partitaDiProva(2024, 10, 3));
    const b = giocaTutta(partitaDiProva(2024, 10, 3));
    expect(a.stato).toEqual(b.stato);
    const c = giocaTutta(partitaDiProva(2025, 10, 3));
    expect(c.stato.giocatori.map((g) => g.posizione)).not.toEqual(a.stato.giocatori.map((g) => g.posizione));
  });
});

describe('bivi', () => {
  it('fermarsi davanti a un bivio chiede la strada, poi completa il movimento', () => {
    const s = suBivio();
    const r1 = ok(applicaAzione(s, { tipo: 'tira', giocatore: 'g1' }));
    const valore = (r1.eventi[0] as { valore: number }).valore;
    expect(r1.stato.fase).toEqual({ tipo: 'sceltaBivio', passiRimanenti: valore, opzioni: ['c1', 'c2'], motivo: 'tiro' });
    expect(r1.eventi.at(-1)).toEqual({ tipo: 'bivioRaggiunto', giocatore: 'g1', casella: 'b', opzioni: ['c1', 'c2'] });
    expect(giocatoreAttivo(r1.stato)?.id).toBe('g1');

    const r2 = ok(applicaAzione(r1.stato, { tipo: 'scegliBivio', giocatore: 'g1', verso: 'c2' }));
    // Solo i passi del tiro: quelli prima del primo "fermato" o del nuovo bivio.
    const finePasso = r2.eventi.findIndex((e) => e.tipo === 'fermato' || e.tipo === 'bivioRaggiunto');
    const passi = r2.eventi.slice(0, finePasso).filter((e) => e.tipo === 'passo');
    expect(passi[0]).toEqual({ tipo: 'passo', giocatore: 'g1', da: 'b', a: 'c2' });
    // Percorso: b → c2 → d → via → a → b → (di nuovo bivio se avanzano passi)
    const atteso = ['c2', 'd', 'via', 'a', 'b'];
    expect(passi.map((p) => (p as { a: string }).a)).toEqual(atteso.slice(0, Math.min(valore, 5)));
    if (valore > 5) {
      expect(r2.stato.fase).toMatchObject({ tipo: 'sceltaBivio', passiRimanenti: valore - 5, motivo: 'tiro' });
    } else {
      expect(r2.eventi[finePasso]).toEqual({ tipo: 'fermato', giocatore: 'g1', casella: atteso[valore - 1] });
    }
  });

  it('il tiro non consuma il caso durante la scelta del bivio', () => {
    const r1 = ok(applicaAzione(suBivio(), { tipo: 'tira', giocatore: 'g1' }));
    const r2 = ok(applicaAzione(r1.stato, { tipo: 'scegliBivio', giocatore: 'g1', verso: 'c1' }));
    expect(r2.eventi.some((e) => e.tipo === 'dadoTirato')).toBe(false);
    expect(r2.stato.seme).toBe(r1.stato.seme);
  });
});

describe('azioni rifiutate', () => {
  it.each<[string, unknown]>([
    ['null', null],
    ['undefined', undefined],
    ['stringa', 'tira'],
    ['numero', 42],
    ['array', [{ tipo: 'tira', giocatore: 'g1' }]],
    ['tipo sconosciuto', { tipo: 'vinci', giocatore: 'g1' }],
    ['senza giocatore', { tipo: 'tira' }],
    ['giocatore non stringa', { tipo: 'tira', giocatore: 1 }],
    ['campo in più', { tipo: 'tira', giocatore: 'g1', valore: 12 }],
    ['giocatore lunghissimo', { tipo: 'tira', giocatore: 'g'.repeat(10_000) }],
  ])('formato non valido: %s', (_nome, azione) => {
    expect(applicaAzione(partitaDiProva(), azione)).toEqual({ ok: false, errore: 'azioneNonValida' });
  });

  it('chiave __proto__ nell\'azione', () => {
    const azione = JSON.parse('{"tipo":"tira","giocatore":"g1","__proto__":{"inquinato":true}}');
    expect(applicaAzione(partitaDiProva(), azione)).toEqual({ ok: false, errore: 'azioneNonValida' });
    expect(({} as Record<string, unknown>).inquinato).toBeUndefined();
  });

  it('fuori turno', () => {
    expect(applicaAzione(partitaDiProva(), { tipo: 'tira', giocatore: 'g2' })).toEqual({ ok: false, errore: 'fuoriTurno' });
    expect(applicaAzione(partitaDiProva(), { tipo: 'tira', giocatore: 'g9' })).toEqual({ ok: false, errore: 'fuoriTurno' });
  });

  it('scegliere un bivio quando non serve', () => {
    expect(applicaAzione(partitaDiProva(), { tipo: 'scegliBivio', giocatore: 'g1', verso: 'c9' })).toEqual({
      ok: false,
      errore: 'faseSbagliata',
    });
  });

  it('tirare di nuovo mentre si deve scegliere il bivio', () => {
    const r = ok(applicaAzione(suBivio(), { tipo: 'tira', giocatore: 'g1' }));
    expect(applicaAzione(r.stato, { tipo: 'tira', giocatore: 'g1' })).toEqual({ ok: false, errore: 'faseSbagliata' });
  });

  it.each(['d', 'via', 'zzz', 'constructor', ''])('scegliere una strada che non è tra le opzioni: "%s"', (verso) => {
    const r = ok(applicaAzione(suBivio(), { tipo: 'tira', giocatore: 'g1' }));
    expect(applicaAzione(r.stato, { tipo: 'scegliBivio', giocatore: 'g1', verso })).toEqual({
      ok: false,
      errore: 'sceltaNonValida',
    });
  });

  it('l\'altro giocatore non può scegliere il bivio al posto mio', () => {
    const r = ok(applicaAzione(suBivio(), { tipo: 'tira', giocatore: 'g1' }));
    expect(applicaAzione(r.stato, { tipo: 'scegliBivio', giocatore: 'g2', verso: 'c1' })).toEqual({
      ok: false,
      errore: 'fuoriTurno',
    });
  });
});

describe('fine partita', () => {
  it('finisce dopo i turni stabiliti e poi rifiuta ogni azione', () => {
    const { stato } = giocaTutta(partitaDiProva(11, 5, 3));
    expect(stato.fase).toEqual({ tipo: 'finita' });
    expect(stato.turno).toBe(5);
    expect(giocatoreAttivo(stato)).toBeUndefined();
    expect(applicaAzione(stato, { tipo: 'tira', giocatore: 'g1' })).toEqual({ ok: false, errore: 'partitaFinita' });
  });

  it('ogni giocatore tira o salta esattamente una volta per turno', () => {
    let stato = partitaDiProva(77, 6, 4);
    const tiriPer = new Map<string, number>();
    const saltati = new Map<string, number>();
    const turniVisti: number[] = [];
    let finita = false;
    while (stato.fase.tipo !== 'finita') {
      const r = ok(applicaAzione(stato, azioneBotSemplice(stato)));
      for (const e of r.eventi) {
        if (e.tipo === 'dadoTirato') tiriPer.set(e.giocatore, (tiriPer.get(e.giocatore) ?? 0) + 1);
        if (e.tipo === 'turnoSaltato') saltati.set(e.giocatore, (saltati.get(e.giocatore) ?? 0) + 1);
        if (e.tipo === 'nuovoTurno') turniVisti.push(e.turno);
        if (e.tipo === 'partitaFinita') finita = true;
      }
      stato = r.stato;
    }
    // Ogni turno o si tira o si salta (per una Sfortuna o un evento).
    for (const g of stato.giocatori) expect((tiriPer.get(g.id) ?? 0) + (saltati.get(g.id) ?? 0)).toBe(6);
    expect(turniVisti).toEqual([2, 3, 4, 5, 6]);
    expect(finita).toBe(true);
  });

  it('partite da 30 turni con 4 bot: finiscono sempre e i valori restano sensati (100 semi)', () => {
    for (let seme = 0; seme < 100; seme++) {
      let stato = partitaDiProva(seme, 30, 4);
      let azioni = 0;
      while (stato.fase.tipo !== 'finita') {
        stato = ok(applicaAzione(stato, azioneBotSemplice(stato))).stato;
        for (const g of stato.giocatori) {
          expect(g.monete).toBeGreaterThanOrEqual(0);
          expect(g.gloria).toBeGreaterThanOrEqual(0);
          expect(g.usabili.length).toBeLessThanOrEqual(stato.contenuti.regole.maxUsabili);
          expect(g.turniDaSaltare).toBeGreaterThanOrEqual(0);
          expect(Object.hasOwn(stato.mappa.caselle, g.posizione)).toBe(true);
          expect(g.storia.length).toBeLessThanOrEqual(30);
        }
        if (++azioni > 10_000) throw new Error('partita infinita');
      }
      expect(stato.turno).toBe(30);
    }
  }, 60_000);
});

describe('contatori del giocatore', () => {
  it('si parte con 0 Gloria e 0 caselle; le caselle percorse contano ogni passo', () => {
    let stato = partitaDiProva(31, 4, 3);
    expect(stato.giocatori.every((g) => g.gloria === 0 && g.casellePercorse === 0)).toBe(true);
    const passi = new Map<string, number>();
    while (stato.fase.tipo !== 'finita') {
      const r = ok(applicaAzione(stato, azioneBotSemplice(stato)));
      // Contano solo i passi in avanti (lungo una strada o una scorciatoia), non quelli all'indietro.
      const avanti = (da: string, a: string) =>
        stato.mappa.caselle[da]!.successivi.includes(a) || stato.mappa.scorciatoie.some((s) => s.da === da && s.verso === a);
      for (const e of r.eventi) {
        if (e.tipo === 'passo' && avanti(e.da, e.a)) passi.set(e.giocatore, (passi.get(e.giocatore) ?? 0) + 1);
      }
      stato = r.stato;
    }
    for (const g of stato.giocatori) expect(g.casellePercorse).toBe(passi.get(g.id));
  });
});
