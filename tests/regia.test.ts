import { describe, expect, it } from 'vitest';
import { caricaMappa } from '../src/data/schemi.ts';
import { nuovaPartita } from '../src/engine/partita.ts';
import { Regia } from '../src/game/regia.ts';
import { contenutiProva, fileMappaMini, mappaProva } from './aiuto.ts';

function regiaMista() {
  return new Regia(
    nuovaPartita(
      {
        mappa: mappaProva(),
        contenuti: contenutiProva(),
        turniTotali: 3,
        giocatori: [
          { nome: 'Umano', tipo: 'umano' },
          { nome: 'Bot', tipo: 'bot' },
        ],
      },
      9,
    ),
  );
}

describe('Regia', () => {
  it('tocca prima all\'umano: azione tira disponibile, nessuna azione bot', () => {
    const r = regiaMista();
    expect(r.toccaAlBot).toBe(false);
    expect(r.azioneBot()).toBeNull();
    expect(r.azioneTira()).toEqual({ tipo: 'tira', giocatore: 'g1' });
    expect(r.azioneBivio('c9')).toBeNull();
  });

  it('una partita umano + bot arriva alla fine passando solo dalla regia', () => {
    const r = regiaMista();
    let passi = 0;
    while (!r.finita) {
      const fase = r.stato.fase;
      const azione = r.toccaAlBot
        ? r.azioneBot()
        : (r.azioneTira() ??
          (fase.tipo === 'sceltaBivio' ? r.azioneBivio(fase.opzioni[0]!) : null) ??
          r.azioneEvento('rischiosa') ??
          r.azionePortale(false) ??
          r.azioneMuovi(0) ??
          r.azioneEsciNegozio() ??
          r.azioneCreatura('combatti') ??
          r.azioneReliquia(null) ??
          r.azioneStatistica('forza'));
      expect(azione).not.toBeNull();
      expect(r.esegui(azione).ok).toBe(true);
      if (++passi > 1000) throw new Error('non finisce');
    }
    expect(r.attivo).toBeUndefined();
    expect(r.azioneTira()).toBeNull();
    expect(r.azioneBot()).toBeNull();
  });

  it('non offre azioni da umano quando tocca al bot', () => {
    const r = regiaMista();
    r.esegui(r.azioneTira());
    for (let i = 0; i < 10 && !r.toccaAlBot; i++) {
      const fase = r.stato.fase;
      r.esegui(
        (fase.tipo === 'sceltaBivio' ? r.azioneBivio(fase.opzioni[0]!) : null) ??
          r.azioneEvento('sicura') ??
          r.azionePortale(false) ??
          r.azioneMuovi(0) ??
          r.azioneEsciNegozio() ??
          r.azioneCreatura('combatti') ??
          r.azioneReliquia(null),
      );
    }
    expect(r.toccaAlBot).toBe(true);
    expect(r.azioneTira()).toBeNull();
    expect(r.azioneBivio('c9')).toBeNull();
  });

  it('un\'azione rifiutata non cambia lo stato', () => {
    const r = regiaMista();
    const prima = r.stato;
    expect(r.esegui({ tipo: 'tira', giocatore: 'g2' })).toEqual({ ok: false, errore: 'fuoriTurno' });
    expect(r.stato).toBe(prima);
  });

  it('al bivio offre la scelta all\'umano', () => {
    const stato = nuovaPartita(
      { mappa: caricaMappa(fileMappaMini()), contenuti: contenutiProva(), giocatori: [{ nome: 'A', tipo: 'umano' }, { nome: 'B', tipo: 'bot' }] },
      3,
    );
    stato.giocatori[0]!.posizione = 'b';
    const r = new Regia(stato);
    r.esegui(r.azioneTira());
    expect(r.stato.fase.tipo).toBe('sceltaAggiusto');
    expect(r.azioneMuovi(0)).toEqual({ tipo: 'muovi', giocatore: 'g1', aggiusto: 0 });
    r.esegui(r.azioneMuovi(0));
    expect(r.stato.fase.tipo).toBe('sceltaBivio');
    expect(r.azioneTira()).toBeNull();
    expect(r.azioneBivio('c1')).toEqual({ tipo: 'scegliBivio', giocatore: 'g1', verso: 'c1' });
  });
});
