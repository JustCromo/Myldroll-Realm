/**
 * Suoni del gioco, sintetizzati con WebAudio (nessun file audio): brevi effetti in stile chiptune.
 * Le note sono dati semplici, così si provano coi test; `Audio` le suona nel browser.
 * L'interruttore (sì/no) si ricorda nel browser.
 */
import type { EventoGioco } from '../engine/tipi.ts';

export type Onda = 'square' | 'triangle' | 'sawtooth' | 'sine' | 'rumore';

export interface Nota {
  /** Inizio rispetto al suono, in secondi. */
  t: number;
  /** Frequenza in Hz (per il rumore: frequenza del filtro). */
  f: number;
  /** Durata in secondi. */
  d: number;
  onda: Onda;
  /** Volume 0..1 (predefinito 0.5). */
  v?: number;
  /** Frequenza a cui arriva scivolando, se cambia durante la nota. */
  fine?: number;
}

const arpeggio = (frequenze: number[], passo: number, durata: number, onda: Onda, v = 0.4): Nota[] =>
  frequenze.map((f, i) => ({ t: i * passo, f, d: durata, onda, v }));

// Do maggiore, ottava 5: C5 523, E5 659, G5 784, C6 1047.
export const SUONI = {
  clic: [{ t: 0, f: 880, d: 0.04, onda: 'square', v: 0.2 }],
  passo: [{ t: 0, f: 330, d: 0.035, onda: 'triangle', v: 0.25 }],
  dado: [
    { t: 0, f: 2400, d: 0.05, onda: 'rumore', v: 0.35 },
    { t: 0.08, f: 2000, d: 0.05, onda: 'rumore', v: 0.3 },
    { t: 0.17, f: 1700, d: 0.05, onda: 'rumore', v: 0.25 },
    { t: 0.28, f: 1500, d: 0.06, onda: 'rumore', v: 0.2 },
  ],
  monete: [
    { t: 0, f: 988, d: 0.06, onda: 'square', v: 0.3 },
    { t: 0.06, f: 1319, d: 0.16, onda: 'square', v: 0.3 },
  ],
  gloria: arpeggio([523, 659, 784, 1047], 0.06, 0.12, 'triangle', 0.45),
  perdita: [
    { t: 0, f: 392, d: 0.14, onda: 'square', v: 0.3 },
    { t: 0.14, f: 311, d: 0.22, onda: 'square', v: 0.3, fine: 262 },
  ],
  oggetto: arpeggio([659, 784, 988], 0.05, 0.1, 'square', 0.3),
  reliquia: [...arpeggio([523, 659, 784, 1047, 1319], 0.07, 0.18, 'triangle', 0.45), { t: 0.35, f: 1568, d: 0.4, onda: 'sine', v: 0.3 }],
  colpo: [
    { t: 0, f: 900, d: 0.12, onda: 'rumore', v: 0.5 },
    { t: 0, f: 180, d: 0.12, onda: 'square', v: 0.35, fine: 60 },
  ],
  vittoria: arpeggio([523, 659, 784, 1047, 784, 1047], 0.09, 0.14, 'square', 0.35),
  sconfitta: arpeggio([392, 349, 311, 262], 0.13, 0.18, 'triangle', 0.45),
  teletrasporto: [{ t: 0, f: 300, d: 0.35, onda: 'sine', v: 0.4, fine: 1400 }],
  ruggito: [
    { t: 0, f: 400, d: 0.7, onda: 'rumore', v: 0.45 },
    { t: 0, f: 110, d: 0.7, onda: 'sawtooth', v: 0.3, fine: 70 },
  ],
  ali: [
    { t: 0, f: 500, d: 0.12, onda: 'rumore', v: 0.3 },
    { t: 0.22, f: 500, d: 0.12, onda: 'rumore', v: 0.3 },
    { t: 0.44, f: 500, d: 0.12, onda: 'rumore', v: 0.25 },
  ],
  leva: [
    { t: 0, f: 220, d: 0.06, onda: 'square', v: 0.3 },
    { t: 0.1, f: 440, d: 0.1, onda: 'square', v: 0.3 },
  ],
  via: arpeggio([784, 1047], 0.08, 0.14, 'triangle', 0.4),
  fanfara: [
    ...arpeggio([523, 523, 523, 659], 0.12, 0.1, 'square', 0.35),
    { t: 0.5, f: 784, d: 0.5, onda: 'square', v: 0.35 },
    { t: 0.5, f: 523, d: 0.5, onda: 'triangle', v: 0.35 },
  ],
} satisfies Record<string, Nota[]>;

export type NomeSuono = keyof typeof SUONI;

/** Suono che accompagna un evento del motore sulla mappa, o null. I tiri hanno il loro suono a parte. */
export function suonoPerEvento(evento: EventoGioco): NomeSuono | null {
  switch (evento.tipo) {
    case 'passo':
      return 'passo';
    case 'monete':
      return evento.variazione > 0 ? 'monete' : evento.variazione < 0 ? 'perdita' : null;
    case 'gloria':
      return evento.variazione > 0 ? 'gloria' : evento.variazione < 0 ? 'perdita' : null;
    case 'acquisto':
      return 'monete';
    case 'usabileOttenuto':
      return 'oggetto';
    case 'reliquiaOttenuta':
      return 'reliquia';
    case 'teletrasporto':
    case 'scambio':
      return 'teletrasporto';
    case 'trappolaScattata':
    case 'fulmine':
      return 'colpo';
    case 'dragoComparso':
      return 'ruggito';
    case 'dragoPartito':
      return 'ali';
    case 'sfidaRiuscita':
      return 'vittoria';
    case 'sfidaFallita':
    case 'turnoSaltato':
    case 'saltaProssimoTurno':
    case 'braceBrucia':
      return 'perdita';
    case 'scorciatoiaAperta':
      return 'leva';
    case 'passaggioVia':
      return 'via';
    default:
      return null;
  }
}

const CHIAVE = 'myldroll-suoni';

/** Lettura sicura della preferenza: se il browser non la dà (o è strana) i suoni sono accesi. */
export function leggiPreferenza(archivio: Pick<Storage, 'getItem'> | null): boolean {
  try {
    return archivio?.getItem(CHIAVE) !== 'no';
  } catch {
    return true;
  }
}

class Audio {
  #contesto: AudioContext | null = null;
  #rumore: AudioBuffer | null = null;
  #acceso = leggiPreferenza(typeof localStorage === 'undefined' ? null : localStorage);
  /** Volume generale, basso: sono effetti di sottofondo. */
  #volume = 0.18;

  get acceso(): boolean {
    return this.#acceso;
  }

  set acceso(valore: boolean) {
    this.#acceso = valore;
    try {
      localStorage.setItem(CHIAVE, valore ? 'si' : 'no');
    } catch {
      // Niente archivio (es. navigazione privata): vale solo per questa pagina.
    }
  }

  suona(nome: NomeSuono | null): void {
    if (!nome || !this.#acceso) return;
    const c = this.#prepara();
    if (!c) return;
    const ora = c.currentTime + 0.01;
    for (const n of SUONI[nome] as Nota[]) this.#nota(c, n, ora);
  }

  #prepara(): AudioContext | null {
    if (typeof AudioContext === 'undefined') return null;
    try {
      this.#contesto ??= new AudioContext();
      if (this.#contesto.state === 'suspended') void this.#contesto.resume();
      return this.#contesto;
    } catch {
      return null;
    }
  }

  #nota(c: AudioContext, n: Nota, ora: number): void {
    const inizio = ora + n.t;
    const fine = inizio + n.d;
    const guadagno = c.createGain();
    guadagno.gain.setValueAtTime(0, inizio);
    guadagno.gain.linearRampToValueAtTime((n.v ?? 0.5) * this.#volume, inizio + 0.005);
    guadagno.gain.exponentialRampToValueAtTime(0.0001, fine);
    guadagno.connect(c.destination);
    let sorgente: AudioScheduledSourceNode;
    if (n.onda === 'rumore') {
      const b = c.createBufferSource();
      b.buffer = this.#bufferRumore(c);
      const filtro = c.createBiquadFilter();
      filtro.type = 'bandpass';
      filtro.frequency.value = n.f;
      b.connect(filtro).connect(guadagno);
      sorgente = b;
    } else {
      const o = c.createOscillator();
      o.type = n.onda;
      o.frequency.setValueAtTime(n.f, inizio);
      if (n.fine) o.frequency.exponentialRampToValueAtTime(n.fine, fine);
      o.connect(guadagno);
      sorgente = o;
    }
    sorgente.start(inizio);
    sorgente.stop(fine + 0.02);
  }

  #bufferRumore(c: AudioContext): AudioBuffer {
    if (this.#rumore) return this.#rumore;
    const b = c.createBuffer(1, Math.floor(c.sampleRate * 0.8), c.sampleRate);
    const dati = b.getChannelData(0);
    for (let i = 0; i < dati.length; i++) dati[i] = Math.random() * 2 - 1;
    this.#rumore = b;
    return b;
  }
}

/** L'audio del gioco (uno solo per la pagina). */
export const audio = new Audio();
