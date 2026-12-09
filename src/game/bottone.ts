import * as Phaser from 'phaser';
import { COLORE_TESTO } from './colori.ts';
import { stile } from './testo.ts';
import { cornice } from './caricamento.ts';
import { audio } from './suoni.ts';

type Stato = 'bottone_normale' | 'bottone_sopra' | 'bottone_spento';

export interface OpzioniBottone {
  altezza?: number;
  dimensioneTesto?: number;
  /** Testo allineato a sinistra e a capo automatico (per bottoni con descrizioni lunghe). */
  aCapo?: boolean;
  /** Texture di un'icona 16×16 da mettere a sinistra del testo (al centro se il testo è vuoto). */
  icona?: string;
  /** Ingrandimento dell'icona (intero, per pixel nitidi). */
  scalaIcona?: number;
  /** Bottone "importante" (es. il dado): dorato anche quando non ci si passa sopra. */
  principale?: boolean;
  /** Nome per riconoscere il bottone (prova automatica; i bottoni a sola icona non hanno testo). */
  nome?: string;
}

/** Bottone visibile in una scena, come lo vede la prova automatica nel browser. */
export interface VoceBottone {
  nome: string;
  testo: string;
  x: number;
  y: number;
  attivo: boolean;
}

/** Bottone: cornice 9-slice del pacchetto pixel + testo, cliccabile solo quando è attivo. */
export class Bottone {
  readonly contenitore: Phaser.GameObjects.Container;
  #sfondo: Phaser.GameObjects.NineSlice;
  /** Icona del bottone, se c'è (si può cambiare, es. l'oggetto in un posto). */
  icona: Phaser.GameObjects.Image | null = null;
  readonly #principale: boolean;
  #etichetta: Phaser.GameObjects.Text;
  #attivo = true;
  #selezionato = false;
  #nome: string;

  constructor(
    scena: Phaser.Scene,
    x: number,
    y: number,
    larghezza: number,
    testo: string,
    alClic: () => void,
    opzioni: OpzioniBottone = {},
  ) {
    const altezza = opzioni.altezza ?? 44;
    this.#principale = opzioni.principale ?? false;
    this.#sfondo = cornice(scena, 0, 0, larghezza, altezza, this.#principale ? 'bottone_sopra' : 'bottone_normale');
    const etichetta = scena.add.text(0, 0, testo, {
      ...stile(opzioni.dimensioneTesto ?? 18, COLORE_TESTO),
      ...(opzioni.aCapo ? { wordWrap: { width: larghezza - 24 }, align: 'left' } : {}),
    });
    if (opzioni.aCapo) etichetta.setOrigin(0, 0.5).setX(-larghezza / 2 + 12);
    else etichetta.setOrigin(0.5);
    this.#etichetta = etichetta;
    const parti: Phaser.GameObjects.GameObject[] = [this.#sfondo, etichetta];
    if (opzioni.icona) {
      // Icona a sinistra, testo centrato nello spazio che resta.
      const scala = opzioni.scalaIcona ?? 1;
      const sola = testo === '';
      this.icona = scena.add.image(sola ? 0 : -larghezza / 2 + 8 + 8 * scala, -1, opzioni.icona).setScale(scala);
      parti.push(this.icona);
      if (!opzioni.aCapo && !sola) etichetta.setX(4 + 4 * scala);
    }
    this.contenitore = scena.add.container(x, y, parti);
    this.contenitore.setData('bottone', this);
    this.#nome = opzioni.nome ?? testo;

    this.#sfondo.setInteractive({ useHandCursor: true });
    this.#sfondo.on('pointerover', () => this.#attivo && this.#stato('bottone_sopra'));
    this.#sfondo.on('pointerout', () => this.#aggiorna());
    this.#sfondo.on('pointerup', () => {
      if (!this.#attivo) return;
      audio.suona('clic');
      alClic();
    });
  }

  get testo(): string {
    return this.#etichetta.text;
  }

  get nome(): string {
    return this.#nome;
  }

  /** Cambia la scritta del bottone. */
  set testo(valore: string) {
    this.#etichetta.setText(valore);
  }

  get attivo(): boolean {
    return this.#attivo;
  }

  set attivo(valore: boolean) {
    this.#attivo = valore;
    this.#etichetta.setAlpha(valore ? 1 : 0.55);
    this.icona?.setAlpha(valore ? 1 : 0.45);
    this.#aggiorna();
  }

  /** Bottone "scelto" (es. la linguetta della pagina aperta): resta evidenziato. */
  set selezionato(valore: boolean) {
    this.#selezionato = valore;
    this.#aggiorna();
  }

  #aggiorna(): void {
    this.#stato(!this.#attivo ? 'bottone_spento' : this.#selezionato || this.#principale ? 'bottone_sopra' : 'bottone_normale');
  }

  #stato(stato: Stato): void {
    this.#sfondo.setTexture(`icona-${stato}`);
  }

  distruggi(): void {
    this.contenitore.destroy();
  }
}

/** Bottoni visibili della scena con la loro posizione sullo schermo (solo per la prova automatica). */
export function elencoBottoni(scena: Phaser.Scene): VoceBottone[] {
  const voci: VoceBottone[] = [];
  const visita = (lista: Phaser.GameObjects.GameObject[], dx: number, dy: number) => {
    for (const o of lista) {
      if (!(o instanceof Phaser.GameObjects.Container) || !o.visible) continue;
      const b = o.getData('bottone') as Bottone | undefined;
      if (b) voci.push({ nome: b.nome, testo: b.testo, x: dx + o.x, y: dy + o.y, attivo: b.attivo });
      else visita(o.list, dx + o.x, dy + o.y);
    }
  };
  visita(scena.children.list, 0, 0);
  return voci;
}
