import * as Phaser from 'phaser';
import { anteprimaArrivo, trovaCasella } from '../engine/mappa.ts';
import { applicaAzione } from '../engine/partita.ts';
import type { Azione, EventoGioco, StatoPartita, ZonaReame } from '../engine/tipi.ts';
import { formatta, testi, testoErrore } from '../i18n/testi.ts';
import { Bottone } from './bottone.ts';
import {
  COLORE_BORDO,
  COLORE_EVIDENZA_NUM,
  COLORE_PANNELLO,
  COLORE_RIGA_ATTIVA,
  COLORE_TESTO,
  COLORE_TESTO_SPENTO,
  COLORI_CASELLA,
  numero,
  PALETTE,
} from './colori.ts';
import { ANIMAZIONI, assegnaAvatar, chiaveAnimazione, fotogrammi, reazione } from './avatar.ts';
import { AVATAR, CASELLE_DISEGNATE, urlAvatar, urlCasella, urlIcona, urlOggetto, urlStruttura } from './risorse.ts';
import { coloreDrago } from './colori.ts';
import { probabilitaSfida } from '../engine/draghi.ts';
import {
  definizioneDrago,
  definizionePresagio,
  draghiPresenti,
  turniRimasti,
  inTestaPerTitolo,
  passiDelTiro,
  probabilitaReliquia,
  nelReame,
  reameAttivo,
  sogliaCreatura,
} from '../engine/flusso.ts';
import { animaBattaglia, type VoceBottino } from './battaglia.ts';
import { FinestraGiocatore, type Pagina } from './finestraGiocatore.ts';
import { successiviAttuali } from '../engine/mappa.ts';
import {
  descriviPresagio,
  descriviReame,
  descriviSfida,
  descriviTitolo,
  nomePresagio,
  nomeTitolo,
  nomeDrago,
  descriviEffetti,
  descriviReliquia,
  descrizioneUsabile,
  nomeCreatura,
  nomeReliquia,
  nomeUsabile,
  premioCreatura,
  testiEvento,
} from './descrizioni.ts';
import { scostamentoPedina, type Punto } from './layout.ts';
import { caricaImmaginiMondo, creaTextureMondo, trasformaTextureMondo } from './disegnoMappa.ts';
import { caricaGrafica, cornice, giocaEffetto, preparaGrafica } from './caricamento.ts';
import { audio, suonoPerEvento } from './suoni.ts';
import { chiaveAnimCreatura, chiaveCreatura, chiaveAnimDrago, chiaveDrago, chiaveEffetto, chiavePresagio, chiaveReliquia, chiaveTitolo } from './fogli.ts';
import type { MappaGenerata } from '../mapgen/index.ts';
import { Regia } from './regia.ts';
import { RiquadroInCorso } from './riquadroInCorso.ts';
import { Suggerimento } from './suggerimento.ts';
import { creaIconeHud, Diario, SchedaGiocatore, TargaTurno } from './hud.ts';
import type { Velocita } from './impostazioni.ts';
import { bonusCreatura, costoFuga, prezzoPer } from '../engine/flusso.ts';
import { probabilitaRiuscita } from '../bots/semplice.ts';
import { stile, stileEtichetta } from './testo.ts';
import { rigaRegistro } from './registro.ts';

export const LARGHEZZA = 1280;
export const ALTEZZA = 720;
/** La mappa occupa tutto lo schermo; l'interfaccia le sta sopra (layout "Tavolo"). */
const LARGHEZZA_MAPPA = LARGHEZZA;
/** Barra delle azioni in basso al centro: chi gioca, il dado, gli oggetti, zaino e scheda. */
const BARRA = { x: 320, y: ALTEZZA - 118, larghezza: 640, altezza: 112 };
/** Le scelte (bivio, aggiusti, portale, bersaglio) stanno in fila subito sopra la barra. */
const CENTRO_SCELTE = LARGHEZZA / 2;
const Y_SCELTE = BARRA.y - 26;
/** Bottoni a icona in alto a destra. */
const LATO_BOTTONE_ALTO = 42;
/** Caselle 16×16 a grandezza naturale, come nel disegno della mappa (pixel nitidi). */
const SCALA_CASELLA = 1;
const RAGGIO_CASELLA = 8;
/** Avatar 32×32 a grandezza naturale sulla mappa, ×2 nel pannello e ×3 nella classifica. */
const DISTANZA_PEDINA = 8;
/**
 * La mappa sta in coordinate lontane dall'interfaccia (da x = MONDO_X in poi): la vede solo la
 * telecamera della mappa, che si muove e ingrandisce; l'interfaccia la vede la telecamera principale.
 */
const MONDO_X = 4000;
/** Ingrandimenti della mappa: il primo (vista intera) si calcola, gli altri sono interi. */
const ZOOM_INTERI = [1, 2];
const ZOOM_INIZIALE = 1;
/** Tempi a velocità "normale" (ms); la velocità scelta nel modulo li moltiplica. */
const DURATA_PASSO = 270;
const PAUSA_BOT = 1000;
const PAUSA_SCELTA_BOT = 2000;
const DURATA_DADO = 650;
const DURATA_CARTELLO = 1700;
const RITMO: Record<Velocita, number> = { lenta: 1.6, normale: 1, veloce: 0.45 };
const LETTERE = ['A', 'B', 'C'];

export interface DatiScenaPartita {
  stato: StatoPartita;
  /** Mappa generata (mondo e sentieri) da cui è nata `stato.mappa`: serve per disegnarla. */
  generata: MappaGenerata;
  /** Chiamata dalla schermata finale con "Nuova partita". */
  nuovaPartita: () => void;
  velocita?: Velocita;
}


/** Scena principale: mappa, pedine e pannello laterale. Lo stato vive nel motore, qui si disegna. */
export class ScenaPartita extends Phaser.Scene {
  private regia!: Regia;
  private generata!: MappaGenerata;
  private camMappa!: Phaser.Cameras.Scene2D.Camera;
  private zoomPossibili: number[] = [];
  private trascinamento: { x: number; y: number; attivo: boolean } | null = null;
  /** Pedina seguita dalla telecamera (-1: nessuna, la mappa è stata spostata a mano). */
  private seguita = -1;
  private nuovaPartita!: () => void;
  private posizioni = new Map<string, Punto>();
  private pedine: Phaser.GameObjects.Sprite[] = [];
  private avatarGiocatori: string[] = [];
  private scorciatoie!: Phaser.GameObjects.Graphics;
  private targa!: TargaTurno;
  private diario!: Diario;
  private schede: SchedaGiocatore[] = [];
  private testoMessaggio!: Phaser.GameObjects.Text;
  private testoAiuto!: Phaser.GameObjects.Text;
  private ritrattoBarra!: Phaser.GameObjects.Sprite;
  private testoDado!: Phaser.GameObjects.Text;
  private iconaDado!: Phaser.GameObjects.Image;
  /** Posti degli oggetti nella barra: si usano cliccandoli. */
  private postiOggetto: Bottone[] = [];
  private segniTrappole: Phaser.GameObjects.Image[] = [];
  /** True mentre l'umano sceglie con chi usare lo Scambio. */
  private sceltaBersaglio = false;
  private bottoneTira!: Bottone;
  /** Bottoni e segni della scelta in corso (bivio, portale, evento): si tolgono tutti insieme. */
  private bottoniScelta: Bottone[] = [];
  private segniScelta: Phaser.GameObjects.GameObject[] = [];
  private occupato = false;
  /** Moltiplicatore dei tempi (velocità scelta nel modulo). */
  private ritmo = 1;
  /** Reliquia scelta mentre si decide quale lasciare (con le reliquie al massimo). */
  private reliquiaDaPrendere: string | null = null;
  private finestraGiocatore: FinestraGiocatore | null = null;
  /** Finestra d'inizio con Presagio e titoli: finché è aperta la partita non parte. */
  private inizio: { oggetti: Phaser.GameObjects.GameObject[]; bottone: Bottone; rivedi: boolean } | null = null;
  private cartello: Phaser.GameObjects.GameObject[] = [];
  private strade!: Phaser.GameObjects.Graphics;
  private immaginiCaselle = new Map<string, Phaser.GameObjects.Sprite>();
  /** Anelli dei Santuari accesi, ghiaccio e altri segni dei draghi sulla mappa. */
  private segniDraghi: Phaser.GameObjects.GameObject[] = [];
  private nido!: Phaser.GameObjects.Sprite;
  /** Solo per provaZoneReame: la mappa prima delle zone. */
  private pixelOriginali: ImageData | null = null;
  private riquadro!: RiquadroInCorso;
  private suggerimento!: Suggerimento;

  constructor() {
    super('Partita');
  }

  /** Copia dello stato attuale (usata solo dagli strumenti di prova in sviluppo). */
  get copiaStato(): StatoPartita {
    return structuredClone(this.regia.stato);
  }

  /** True quando le animazioni sono finite e si aspetta un umano (strumenti di prova). */
  get prontaPerUmano(): boolean {
    return !this.occupato && !this.inizio && !this.finestraGiocatore && this.regia.attivo?.tipo === 'umano';
  }

  init(dati: DatiScenaPartita): void {
    this.regia = new Regia(dati.stato);
    this.generata = dati.generata;
    this.trascinamento = null;
    this.nuovaPartita = dati.nuovaPartita;
    this.pedine = [];
    this.schede = [];
    this.postiOggetto = [];
    this.segniTrappole = [];
    this.sceltaBersaglio = false;
    this.reliquiaDaPrendere = null;
    this.finestraGiocatore = null;
    this.inizio = null;
    this.cartello = [];
    this.immaginiCaselle = new Map();
    this.segniDraghi = [];
    this.ritmo = RITMO[dati.velocita ?? 'normale'];
    this.bottoniScelta = [];
    this.segniScelta = [];
    this.occupato = false;
  }

  preload(): void {
    caricaImmaginiMondo(this);
    caricaGrafica(this, this.regia.stato.contenuti);
  }

  /** Animazioni pronte; chi non ha un avatar valido (non succede dal modulo) prende il primo libero. */
  private preparaGrafica(): void {
    preparaGrafica(this, this.regia.stato.contenuti);
    const scelti = this.regia.stato.giocatori.map((g) => (g.avatar && AVATAR.avatars.includes(g.avatar) ? g.avatar : null));
    this.avatarGiocatori = assegnaAvatar(scelti, AVATAR.avatars) ?? scelti.map(() => AVATAR.avatars[0]!);
  }

  create(): void {
    this.preparaGrafica();
    this.suggerimento = new Suggerimento(this, LARGHEZZA, ALTEZZA);
    this.posizioni = new Map(Object.values(this.regia.stato.mappa.caselle).map((c) => [c.id, { x: MONDO_X + c.x, y: c.y }]));
    creaIconeHud(this);
    this.disegnaMappa();
    this.creaTelecamera();
    this.creaPedine();
    this.creaInterfaccia();
    this.disegnaDraghi();

    const tasti = this.input.keyboard;
    tasti?.on('keydown-SPACE', () => this.tastoAvanti());
    tasti?.on('keydown-ENTER', () => this.tastoAvanti());

    this.aggiornaPannello();
    this.mostraInizio();
  }

  // ---------- disegno ----------

  private disegnaMappa(): void {
    const mappa = this.regia.stato.mappa;
    // Terreno, acqua, sentieri, decorazioni e strutture in un'unica immagine.
    const disegno = creaTextureMondo(this, this.generata, 'mondo');
    // Partita ripresa dopo il Reame: le zone sono già trasformate.
    const reame = this.regia.stato.reame;
    if (reame) trasformaTextureMondo(this, 'mondo', reame.zone, reame.drago, this.regia.stato.seme);
    this.add.image(MONDO_X, 0, 'mondo').setOrigin(0, 0);
    // Nido del drago al centro della mappa: si accende quando c'è un drago.
    this.nido = this.add.sprite(MONDO_X + disegno.nido.x, disegno.nido.y, 'struttura-nido').setDepth(1);
    this.strade = this.add.graphics().setDepth(2);
    this.scorciatoie = this.add.graphics().setDepth(2);
    this.disegnaStrade();

    for (const casella of Object.values(mappa.caselle)) {
      const { x, y } = this.pos(casella.id);
      const sprite = this.add.sprite(x, y, 'casella-normale').setDepth(2);
      this.immaginiCaselle.set(casella.id, sprite);
      this.suggerimento.aggiungi(sprite, () => this.spiegaCasella(casella.id));
    }
    this.aggiornaCaselle();
    // Draghi con la loro sfida, Reame, Presagio, titoli: riquadro fisso in alto a sinistra sopra la mappa.
    this.riquadro = new RiquadroInCorso(this, this.suggerimento);
  }

  /**
   * Telecamera della mappa: guarda solo la parte sinistra dello schermo, segue la pedina di turno,
   * si trascina col mouse e si ingrandisce con la rotella o i bottoni. Si disegna prima dell'interfaccia.
   */
  private creaTelecamera(): void {
    const { larghezza, altezza } = this.generata.mondo;
    const cam = this.cameras.add(0, 0, LARGHEZZA_MAPPA, ALTEZZA, false, 'mappa');
    cam.setBounds(MONDO_X, 0, larghezza, altezza).setRoundPixels(true);
    const lista = this.cameras.cameras;
    lista.splice(lista.indexOf(cam), 1);
    lista.unshift(cam);
    this.camMappa = cam;
    const intera = Math.min(LARGHEZZA_MAPPA / larghezza, ALTEZZA / altezza);
    this.zoomPossibili = [intera, ...ZOOM_INTERI];
    cam.setZoom(ZOOM_INIZIALE);
    cam.centerOn(this.pedine[0]?.x ?? MONDO_X + larghezza / 2, this.pedine[0]?.y ?? altezza / 2);

    const sullaMappa = (p: Phaser.Input.Pointer) => p.x < LARGHEZZA_MAPPA && !this.inizio && !this.finestraGiocatore;
    this.input.on('wheel', (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => {
      if (sullaMappa(p)) this.cambiaZoom(dy > 0 ? -1 : 1);
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (sullaMappa(p)) this.trascinamento = { x: p.x, y: p.y, attivo: false };
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      const t = this.trascinamento;
      if (!t || !p.isDown) return;
      if (!t.attivo && Math.hypot(p.x - t.x, p.y - t.y) < 6) return;
      t.attivo = true;
      cam.stopFollow();
      this.seguita = -1;
      cam.scrollX -= (p.x - t.x) / cam.zoom;
      cam.scrollY -= (p.y - t.y) / cam.zoom;
      t.x = p.x;
      t.y = p.y;
    });
    this.input.on('pointerup', () => (this.trascinamento = null));

    this.creaBottoniAlti();
  }

  /** Bottoni a icona in alto a destra: centra, zoom, suoni, aiuto. */
  private creaBottoniAlti(): void {
    const L = LATO_BOTTONE_ALTO;
    let suoni: Bottone | null = null;
    const voci: { nome: string; icona?: string; testo?: string; alClic: () => void; aiuto: string }[] = [
      { nome: 'centra', icona: 'hud-centra', alClic: () => this.segui(), aiuto: testi.hud.centra },
      { nome: 'zoomMeno', testo: '−', alClic: () => this.cambiaZoom(-1), aiuto: testi.hud.zoomMeno },
      { nome: 'zoomPiu', testo: '+', alClic: () => this.cambiaZoom(1), aiuto: testi.hud.zoomPiu },
      {
        nome: 'suoni',
        icona: audio.acceso ? 'hud-suono' : 'hud-muto',
        // Suoni sì/no: si ricorda nel browser.
        alClic: () => {
          audio.acceso = !audio.acceso;
          suoni?.icona?.setTexture(audio.acceso ? 'hud-suono' : 'hud-muto');
        },
        aiuto: testi.hud.suoni,
      },
      { nome: 'aiuto', testo: testi.aiuto.bottone, alClic: () => this.mostraInizio(true), aiuto: testi.aiuto.suggerimentoBottone },
    ];
    voci.forEach((v, i) => {
      const x = LARGHEZZA - 10 - L / 2 - (voci.length - 1 - i) * (L + 4);
      const b = new Bottone(this, x, 10 + L / 2, L, v.testo ?? '', v.alClic, {
        altezza: L,
        dimensioneTesto: 20,
        nome: v.nome,
        ...(v.icona ? { icona: v.icona } : {}),
      });
      if (i === 3) suoni = b;
      b.contenitore.setDepth(10);
      this.suggerimento.aggiungi(b.contenitore.list[0]!, () => v.aiuto);
    });
  }

  private cambiaZoom(verso: number): void {
    const cam = this.camMappa;
    const attuale = this.zoomPossibili.findIndex((z) => Math.abs(z - cam.zoom) < 0.01);
    const indice = Phaser.Math.Clamp((attuale < 0 ? 1 : attuale) + verso, 0, this.zoomPossibili.length - 1);
    cam.zoomTo(this.zoomPossibili[indice]!, 250);
  }

  /** La telecamera segue la pedina del giocatore indicato (di base quello di turno). */
  private segui(indice = this.regia.stato.indiceGiocatore): void {
    const pedina = this.pedine[indice];
    if (!pedina) return;
    this.camMappa.startFollow(pedina, true, 0.12, 0.12);
    this.seguita = indice;
  }

  /** I sentieri sono nel disegno della mappa: qui si segnano solo le strade chiuse dal Drago del Reame. */
  private disegnaStrade(): void {
    const stato = this.regia.stato;
    const g = this.strade;
    g.clear();
    const chiusa = (da: string, verso: string) => !successiviAttuali(stato, da).includes(verso);
    g.lineStyle(3, numero(PALETTE.sfortuna), 0.9);
    for (const casella of Object.values(stato.mappa.caselle)) {
      for (const id of casella.successivi) if (chiusa(casella.id, id)) this.tratteggio(g, this.pos(casella.id), this.pos(id));
    }
    this.disegnaScorciatoie();
  }

  private tratteggio(g: Phaser.GameObjects.Graphics, da: Punto, a: Punto): void {
    const lunghezza = Math.hypot(a.x - da.x, a.y - da.y);
    const pezzi = Math.max(1, Math.floor(lunghezza / 5));
    for (let i = 0; i < pezzi; i += 2) {
      const t0 = i / pezzi;
      const t1 = Math.min(1, (i + 1) / pezzi);
      g.lineBetween(da.x + (a.x - da.x) * t0, da.y + (a.y - da.y) * t0, da.x + (a.x - da.x) * t1, da.y + (a.y - da.y) * t1);
    }
  }

  /** Cosa fa una casella (per il suggerimento sulla mappa). */
  private spiegaCasella(id: string): string | null {
    if (this.trascinamento?.attivo) return null;
    const stato = this.regia.stato;
    const casella = stato.mappa.caselle[id];
    if (!casella) return null;
    const coperta = reameAttivo(stato)?.tipo === 'ombra' && nelReame(stato, id) && !stato.reame!.scoperte.includes(id);
    if (coperta) return testi.aiuto.coperta;
    const righe = [testi.aiuto.caselle[casella.tipo]];
    if (nelReame(stato, id) && stato.reame) righe.push(formatta(testi.aiuto.zonaReame, { testo: descriviReame(stato.reame.drago) }));
    return righe.join('\n');
  }

  /** Aspetto di ogni casella secondo il tipo attuale (il Reame può cambiarlo, l'Ombra le copre). */
  private aggiornaCaselle(): void {
    const stato = this.regia.stato;
    const ombra = reameAttivo(stato)?.tipo === 'ombra';
    const accesi = new Set(draghiPresenti(stato).flatMap((d) => d.santuari));
    for (const [id, immagine] of this.immaginiCaselle) {
      const casella = stato.mappa.caselle[id]!;
      const coperta = ombra && nelReame(stato, id) && !stato.reame!.scoperte.includes(id);
      const tipo = coperta ? 'normale' : casella.tipo;
      const acceso = tipo === 'santuario' && accesi.has(id);
      const animazione = tipo === 'portale' ? chiaveEffetto('portale') : acceso ? chiaveEffetto('santuario_acceso') : null;
      if (animazione && this.anims.exists(animazione)) {
        if (immagine.anims.currentAnim?.key !== animazione) immagine.play(animazione);
      } else {
        immagine.stop();
        immagine.setTexture(`casella-${(CASELLE_DISEGNATE as readonly string[]).includes(tipo) ? tipo : 'normale'}`);
      }
      immagine.setScale(tipo === 'via' ? SCALA_CASELLA + 1 : SCALA_CASELLA);
      if (coperta && this.textures.exists('reame-ombra')) immagine.stop().setTexture('reame-ombra');
      else if (coperta) immagine.setTint(numero(PALETTE.rovine));
      else immagine.clearTint();
    }
  }

  /** Santuari accesi (un anello per drago, nel suo colore), ghiaccio, nido acceso ed elenco dei draghi. */
  private disegnaDraghi(): void {
    for (const s of this.segniDraghi) {
      this.tweens.killTweensOf(s);
      s.destroy();
    }
    this.segniDraghi = [];
    const stato = this.regia.stato;
    const comparsi = draghiPresenti(stato);
    if (comparsi.length > 0 && this.anims.exists(chiaveEffetto('nido_acceso'))) {
      if (!this.nido.anims.isPlaying) this.nido.play(chiaveEffetto('nido_acceso'));
    } else {
      this.nido.stop();
      this.nido.setTexture(comparsi.length > 0 ? 'struttura-nido_acceso' : 'struttura-nido');
    }
    // I draghi presenti restano posati attorno al nido.
    for (const [i, d] of comparsi.entries()) {
      if (!this.textures.exists(chiaveDrago(d.id))) continue;
      const lato = i % 2 === 0 ? 1 : -1;
      const passo = Math.floor(i / 2);
      const posato = this.add
        .sprite(this.nido.x + lato * (20 + passo * 26), this.nido.y - 14 - passo * 6, chiaveDrago(d.id), 0)
        .setFlipX(lato > 0)
        .setDepth(4);
      if (this.anims.exists(chiaveAnimDrago(d.id, 'posato'))) posato.play(chiaveAnimDrago(d.id, 'posato'));
      this.segniDraghi.push(posato);
    }
    this.aggiornaCaselle();
    const anelliPerCasella = new Map<string, number>();
    for (const d of comparsi) {
      const colore = numero(coloreDrago(d.id));
      for (const id of d.santuari) {
        const n = anelliPerCasella.get(id) ?? 0;
        anelliPerCasella.set(id, n + 1);
        const { x, y } = this.pos(id);
        const anello = this.add.circle(x, y, RAGGIO_CASELLA + 4 + n * 5).setStrokeStyle(4, colore).setDepth(3);
        this.tweens.add({ targets: anello, alpha: 0.35, duration: 700, yoyo: true, repeat: -1 });
        this.segniDraghi.push(anello);
      }
    }
    // Trasformazioni del Reame sopra le caselle: ghiaccio, brace sulle Sfortuna, vento sulla mappa.
    const reame = reameAttivo(stato);
    for (const id of stato.reame?.ghiaccio ?? []) {
      const { x, y } = this.pos(id);
      this.segniDraghi.push(this.add.image(x, y, chiaveEffetto('ghiaccio')).setDepth(2.5));
    }
    // Segno sopra le caselle delle zone che il Reame cambia davvero.
    const segno = (id: string, chiave: string, pulsa = false) => {
      if (!this.textures.exists(chiave)) return;
      const { x, y } = this.pos(id);
      const s = this.add.image(x, y, chiave).setDepth(2.5);
      if (pulsa) this.tweens.add({ targets: s, alpha: 0.6, duration: 600, yoyo: true, repeat: -1 });
      this.segniDraghi.push(s);
    };
    for (const c of Object.values(stato.mappa.caselle)) {
      if (!nelReame(stato, c.id)) continue;
      if (reame?.tipo === 'brace' && c.tipo === 'sfortuna') segno(c.id, chiaveEffetto('brace'), true);
      if (reame?.tipo === 'rigoglio' && c.tipo === 'fortuna') segno(c.id, 'reame-rigoglio');
      if (reame?.tipo === 'oro' && (c.tipo === 'fortuna' || c.tipo === 'negozio' || c.tipo === 'leva')) segno(c.id, 'reame-oro', true);
    }
    for (const id of stato.reame?.bivi ?? []) segno(id, 'reame-marea');
    for (const { da } of stato.reame?.chiuse ?? []) segno(da, 'reame-frana');
    if (reame?.tipo === 'vento' && this.anims.exists(chiaveEffetto('vento'))) {
      for (const [i, z] of (stato.reame?.zone ?? []).entries()) {
        for (const [dx, dy] of [[-40, -30], [30, 10], [-10, 45]] as const) {
          const vento = this.add.sprite(MONDO_X + z.x + dx, z.y + dy, chiaveEffetto('vento')).setScale(2).setDepth(4).setAlpha(0.8);
          vento.play({ key: chiaveEffetto('vento'), startFrame: (i + dx) & 3 });
          this.segniDraghi.push(vento);
        }
      }
    }
    this.aggiornaInfo();
  }

  /** Presagio, titoli (con chi è in testa) e draghi nel riquadro in alto a sinistra. */
  private aggiornaInfo(): void {
    this.riquadro.aggiorna(this.regia.stato, this.avatarGiocatori);
  }

  /** Per chi aprire scheda e zaino dai bottoni: l'umano di turno, altrimenti il primo umano. */
  private indicePerFinestra(): number {
    const stato = this.regia.stato;
    const attivo = this.regia.attivo;
    if (attivo?.tipo === 'umano') return stato.giocatori.indexOf(attivo);
    return Math.max(0, stato.giocatori.findIndex((g) => g.tipo === 'umano'));
  }

  private apriFinestra(indice: number, pagina: Pagina): void {
    this.finestraGiocatore?.chiudi();
    // Un suggerimento rimasto aperto (il mouse era sopra una scheda) resterebbe sopra la finestra.
    this.suggerimento.nascondi();
    const stato = this.regia.stato;
    if (!stato.giocatori[indice]) return;
    const finestra = new FinestraGiocatore(this, {
      stato,
      indice,
      avatar: this.avatarGiocatori[indice]!,
      pagina,
      centro: { x: LARGHEZZA_MAPPA / 2, y: ALTEZZA / 2 },
      larghezzaSchermo: LARGHEZZA,
      altezzaSchermo: ALTEZZA,
      // Si usa solo dallo zaino di chi è di turno, se è umano e il motore lo accetterebbe.
      puoUsare: (id) => {
        const g = stato.giocatori[indice]!;
        if (this.occupato || this.regia.attivo?.id !== g.id || g.tipo !== 'umano') return false;
        const def = stato.contenuti.usabili.find((u) => u.id === id);
        if (def?.tipo === 'scambio') return stato.giocatori.some((x) => x.id !== g.id && this.accettabile(this.regia.azioneUsa(id, x.id)));
        return this.accettabile(def?.tipo === 'dado' ? this.regia.azioneTira(id) : this.regia.azioneUsa(id));
      },
      usa: (id) => this.usaUsabile(id),
    });
    finestra.alChiudere.push(() => {
      if (this.finestraGiocatore === finestra) this.finestraGiocatore = null;
    });
    this.finestraGiocatore = finestra;
  }

  /** Finestra d'inizio: il Presagio della partita e i titoli in palio. */
  /**
   * Finestra con le regole in breve, il Presagio e i titoli. A inizio partita la partita aspetta
   * che si chiuda; col bottone "?" si riapre quando si vuole (`rivedi`).
   */
  private mostraInizio(rivedi = false): void {
    if (this.inizio) return;
    const stato = this.regia.stato;
    const presagio = definizionePresagio(stato);
    const cx = LARGHEZZA_MAPPA / 2;
    const cy = ALTEZZA / 2;
    const larghezza = 700;
    const sinistra = cx - larghezza / 2 + 34;
    const oggetti: Phaser.GameObjects.GameObject[] = [];
    const velo = this.add.rectangle(0, 0, LARGHEZZA, ALTEZZA, COLORE_BORDO, 0.35).setOrigin(0, 0).setDepth(55).setInteractive();
    const fondo = cornice(this, cx, cy, larghezza, 600).setDepth(56);
    oggetti.push(velo, fondo);
    const testo = (x: number, y: number, t: string, dimensione: number, colore = COLORE_TESTO, centrato = true) => {
      const o = this.add
        .text(x, y, t, { ...stile(dimensione, colore), align: centrato ? 'center' : 'left', wordWrap: { width: larghezza - 100 } })
        .setOrigin(centrato ? 0.5 : 0, 0)
        .setDepth(57);
      oggetti.push(o);
      return o;
    };
    const icona = (x: number, y: number, chiave: string, scala = 1) => {
      if (this.textures.exists(chiave)) oggetti.push(this.add.image(x, y, chiave).setScale(scala).setDepth(57));
    };
    let y = cy - 280;
    testo(cx, y, rivedi ? testi.aiuto.comeSiGioca : testi.inizio.titolo, 26);
    y += 46;
    // Le regole in quattro righe, ognuna con la sua icona.
    if (!rivedi) {
      testo(sinistra, y, testi.aiuto.comeSiGioca, 13, COLORE_TESTO_SPENTO, false);
      y += 22;
    }
    const icone = ['oggetto-gloria', 'icona-d12', 'casella-creatura', 'icona-moneta'];
    testi.aiuto.regole.forEach((regola, i) => {
      icona(sinistra + 10, y + 10, icone[i]!, 1.25);
      const t = testo(sinistra + 30, y, formatta(regola, { turni: stato.turniTotali }), 15, COLORE_TESTO, false);
      y += t.height + 10;
    });
    y += 6;
    oggetti.push(this.add.rectangle(cx, y, larghezza - 68, 2, COLORE_BORDO, 0.3).setDepth(57));
    y += 14;
    if (presagio) {
      testo(cx, y, testi.inizio.presagio, 13, COLORE_TESTO_SPENTO);
      const nome = testo(cx, y + 18, nomePresagio(presagio.id), 20, PALETTE.rovine);
      icona(cx - nome.width / 2 - 20, y + 18 + nome.height / 2, chiavePresagio(presagio.id), 2);
      y += 48 + testo(cx, y + 46, descriviPresagio(presagio.id), 14).height + 14;
    }
    if (stato.titoli.length > 0) {
      testo(cx, y, formatta(testi.inizio.titoli, { gloria: stato.contenuti.regole.titoli.gloria }), 13, COLORE_TESTO_SPENTO);
      y += 22;
      for (const id of stato.titoli) {
        const riga = testo(cx, y, `${nomeTitolo(id)}: ${descriviTitolo(id)}`, 15);
        icona(cx - riga.width / 2 - 14, y + riga.height / 2, chiaveTitolo(id));
        y += 24;
      }
    }
    // La finestra è alta quanto il contenuto; il bottone subito sotto.
    const alto = cy - 300;
    const basso = y + 84;
    fondo.setSize(larghezza / 2, (basso - alto) / 2).setY((alto + basso) / 2);
    const bottone = new Bottone(this, cx, y + 30, 200, rivedi ? testi.aiuto.chiudi : testi.inizio.via, () => this.chiudiInizio(), { altezza: 40 });
    bottone.contenitore.setDepth(57);
    testo(cx, y + 54, rivedi ? '' : testi.inizio.aiuto, 12, COLORE_TESTO_SPENTO);
    if (rivedi) velo.on('pointerup', () => this.chiudiInizio());
    this.inizio = { oggetti, bottone, rivedi };
  }

  private chiudiInizio(): void {
    if (!this.inizio) return;
    for (const o of this.inizio.oggetti) o.destroy();
    this.inizio.bottone.distruggi();
    const rivedi = this.inizio.rivedi;
    this.inizio = null;
    if (!rivedi) this.avanza();
  }

  /** Scorciatoie: tratteggiate e chiare se chiuse, piene se aperte. */
  /** Scorciatoie ancora chiuse: tratteggio sul primo tratto, finché qualcuno non tira la Leva. */
  private disegnaScorciatoie(): void {
    const g = this.scorciatoie;
    g.clear();
    g.lineStyle(3, COLORE_BORDO, 0.9);
    for (const s of this.regia.stato.mappa.scorciatoie) {
      if (!this.regia.stato.scorciatoieAperte.includes(s.id)) this.tratteggio(g, this.pos(s.da), this.pos(s.verso));
    }
  }

  /** Icona della trappola sulle caselle dove ce n'è una. */
  private disegnaTrappole(): void {
    for (const segno of this.segniTrappole) segno.destroy();
    this.segniTrappole = this.regia.stato.trappole.map((t) => {
      const { x, y } = this.pos(t.casella);
      return this.add.image(x + 10, y - 10, 'oggetto-trappola').setDepth(5);
    });
  }

  private creaPedine(): void {
    this.regia.stato.giocatori.forEach((g, i) => {
      const { x, y } = this.posPedina(i, g.posizione);
      const avatar = this.avatarGiocatori[i]!;
      const pedina = this.add.sprite(x, y, `avatar-${avatar}`, 0).setOrigin(0.5, 0.8).setDepth(10);
      pedina.play(chiaveAnimazione(avatar, 'fermo'));
      this.pedine.push(pedina);
    });
  }

  private animaPedina(indice: number, animazione: 'fermo' | 'cammina' | 'felice' | 'triste'): void {
    const pedina = this.pedine[indice];
    const avatar = this.avatarGiocatori[indice];
    if (!pedina || !avatar) return;
    const chiave = chiaveAnimazione(avatar, animazione);
    if (animazione === 'felice' || animazione === 'triste') {
      // Reazione breve (ripetuta qualche volta), poi torna ferma.
      pedina.play({ key: chiave, repeat: 2 });
      pedina.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => pedina.play(chiaveAnimazione(avatar, 'fermo')));
      return;
    }
    if (pedina.anims.currentAnim?.key !== chiave) pedina.play(chiave);
  }

  /** Schede dei giocatori, targa del turno, barra delle azioni e diario. */
  private creaInterfaccia(): void {
    const stato = this.regia.stato;
    const regole = stato.contenuti.regole;
    this.schede = stato.giocatori.map(
      (_g, i) =>
        new SchedaGiocatore(this, i, this.avatarGiocatori[i]!, regole.maxUsabili, this.suggerimento, () => this.apriFinestra(i, 'scheda'), (k: string) =>
          formatta(testi.aiuto.valori[k as keyof typeof testi.aiuto.valori] ?? '', { max: regole.reliquie.massimo }),
        ),
    );
    this.targa = new TargaTurno(this, LARGHEZZA / 2);
    this.diario = new Diario(this, 10, ALTEZZA - Diario.ALTEZZA - 6);
    this.creaBarra();
    this.disegnaTrappole();
  }

  private creaBarra(): void {
    const { x, y, larghezza, altezza } = BARRA;
    cornice(this, x + larghezza / 2, y + altezza / 2, larghezza, altezza).setDepth(10);
    // Chi gioca: ritratto e cosa deve fare.
    this.add.rectangle(x + 46, y + 50, 64, 64, numero(PALETTE.gloriaChiaro)).setStrokeStyle(3, COLORE_BORDO).setDepth(11);
    this.ritrattoBarra = this.add.sprite(x + 46, y + 50, `avatar-${this.avatarGiocatori[0]}`, 0).setScale(2).setDepth(12);
    this.testoMessaggio = this.add.text(x + 90, y + 12, '', stile(17, COLORE_TESTO, { larghezza: 168, interlinea: -2 })).setDepth(11);
    this.testoAiuto = this.add.text(x + 90, y + 60, '', stile(12, COLORE_TESTO_SPENTO, { larghezza: 168, interlinea: -2 })).setDepth(11);
    // Il dado: un grande bottone dorato, col risultato accanto all'icona.
    const xDado = x + 330;
    this.bottoneTira = new Bottone(this, xDado, y + 48, 128, '', () => this.tiraUmano(), { altezza: 82, principale: true, nome: 'tira' });
    this.bottoneTira.contenitore.setDepth(11);
    this.iconaDado = this.add.image(xDado - 28, y + 46, 'icona-d12').setScale(3).setDepth(12);
    this.testoDado = this.add.text(xDado + 32, y + 46, '', stile(30, COLORE_TESTO, { bordo: PALETTE.crema })).setOrigin(0.5).setDepth(12);
    this.add.text(xDado, y + 96, testi.hud.tira, stileEtichetta(9, COLORE_TESTO_SPENTO)).setOrigin(0.5).setDepth(11);
    // Posti degli oggetti di chi gioca.
    const max = this.regia.stato.contenuti.regole.maxUsabili;
    const passo = Math.min(62, Math.floor(180 / Math.max(1, max)));
    const xOggetti = x + 432;
    for (let k = 0; k < max; k++) {
      // Posto vuoto: una casella chiara; il bottone compare solo quando c'è un oggetto.
      const casella = this.add.rectangle(xOggetti + k * passo, y + 42, passo - 10, 50, numero(PALETTE.pergamena));
      casella.setStrokeStyle(2, numero(PALETTE.terra)).setDepth(11);
      this.suggerimento.aggiungi(casella, () => this.spiegaPosto(k));
      const b = new Bottone(this, xOggetti + k * passo, y + 42, passo - 6, '', () => this.usaPosto(k), {
        altezza: 56,
        icona: 'oggetto-gloria',
        scalaIcona: 2,
        nome: `oggetto-${k}`,
      });
      b.contenitore.setDepth(11);
      this.suggerimento.aggiungi(b.contenitore.list[0]!, () => this.spiegaPosto(k));
      this.postiOggetto.push(b);
    }
    this.add.text(xOggetti + ((max - 1) * passo) / 2, y + 86, testi.hud.oggetti, stileEtichetta(9, COLORE_TESTO_SPENTO)).setOrigin(0.5, 0).setDepth(11);
    for (const [i, pagina] of (['zaino', 'scheda'] as const).entries()) {
      const b = new Bottone(this, x + larghezza - 34, y + 30 + i * 48, 46, '', () => this.apriFinestra(this.indicePerFinestra(), pagina), {
        altezza: 42,
        icona: `icona-${pagina}`,
        scalaIcona: 2,
        nome: pagina,
      });
      b.contenitore.setDepth(11);
      this.suggerimento.aggiungi(b.contenitore.list[0]!, () => (pagina === 'zaino' ? testi.finestra.apriZaino : testi.finestra.apriScheda));
    }
  }

  /** Oggetto nel posto `k` di chi gioca: nome e cosa fa. */
  private spiegaPosto(k: number): string | null {
    const id = this.regia.attivo?.usabili[k];
    return id ? `${nomeUsabile(id)}\n${descrizioneUsabile(id)}` : testi.hud.postoVuoto;
  }

  private usaPosto(k: number): void {
    const id = this.regia.attivo?.usabili[k];
    if (id) this.usaUsabile(id);
  }

  private aggiornaPannello(): void {
    const stato = this.regia.stato;
    this.targa.aggiorna(stato.turno, stato.turniTotali);
    const attivo = this.regia.attivo;
    stato.giocatori.forEach((g, i) => this.schede[i]?.aggiorna(g, g === attivo));
    this.aggiornaInfo();
    if (attivo) {
      const indice = stato.giocatori.indexOf(attivo);
      const avatar = this.avatarGiocatori[indice]!;
      if (this.ritrattoBarra.texture.key !== `avatar-${avatar}`) this.ritrattoBarra.setTexture(`avatar-${avatar}`, 0).play(chiaveAnimazione(avatar, 'fermo'));
      else if (!this.ritrattoBarra.anims.isPlaying) this.ritrattoBarra.play(chiaveAnimazione(avatar, 'fermo'));
    }
    this.aggiornaPosti();
    this.testoAiuto.setText(this.aiutoFase());
    this.testoAiuto.setY(this.testoMessaggio.y + this.testoMessaggio.height + 4);

    const fase = stato.fase;
    if (!attivo) {
      this.testoMessaggio.setText('');
    } else if (fase.tipo === 'sceltaBivio') {
      this.testoMessaggio.setText(formatta(testi.partita.sceltaBivio, { nome: attivo.nome }));
    } else if (fase.tipo === 'sceltaEvento') {
      this.testoMessaggio.setText(formatta(testi.partita.sceltaEvento, { nome: attivo.nome }));
    } else if (fase.tipo === 'sceltaPortale') {
      this.testoMessaggio.setText(formatta(testi.partita.sceltaPortale, { nome: attivo.nome }));
    } else if (fase.tipo === 'sceltaAggiusto') {
      this.testoMessaggio.setText(formatta(testi.partita.sceltaAggiusto, { nome: attivo.nome, valore: fase.valore }));
    } else if (fase.tipo === 'negozio') {
      this.testoMessaggio.setText(formatta(testi.negozio.monete, { monete: attivo.monete }));
    } else if (fase.tipo === 'sceltaCreatura') {
      this.testoMessaggio.setText(formatta(testi.registro.creaturaIncontrata, { nome: attivo.nome, creatura: nomeCreatura(fase.creatura) }));
    } else if (fase.tipo === 'sceltaReliquia') {
      this.testoMessaggio.setText(testi.reliquia.titolo);
    } else if (fase.tipo === 'sceltaStatistica') {
      this.testoMessaggio.setText(testi.drago.sceltaStatistica);
    } else if (this.sceltaBersaglio) {
      this.testoMessaggio.setText(formatta(testi.partita.sceltaBersaglio, { nome: attivo.nome }));
    } else {
      const modello = attivo.tipo === 'bot' ? testi.partita.toccaABot : testi.partita.toccaA;
      this.testoMessaggio.setText(formatta(modello, { nome: attivo.nome }));
    }
  }

  private scriviRegistro(riga: string): void {
    this.diario.scrivi(riga);
  }

  /** Riga di aiuto sotto il messaggio della barra: cosa si può fare adesso. */
  private aiutoFase(): string {
    const attivo = this.regia.attivo;
    if (!attivo || this.regia.finita) return '';
    if (attivo.tipo === 'bot') return testi.hud.aiutoBot;
    switch (this.regia.stato.fase.tipo) {
      case 'attesaTiro':
        return this.sceltaBersaglio ? testi.hud.aiutoBersaglio : attivo.usabili.length > 0 ? testi.hud.aiutoTiroOggetti : testi.hud.aiutoTiro;
      case 'sceltaBivio':
        return testi.hud.aiutoBivio;
      case 'sceltaAggiusto':
        return testi.hud.aiutoAggiusto;
      case 'sceltaPortale':
        return testi.hud.aiutoPortale;
      default:
        return '';
    }
  }

  /** Posti degli oggetti nella barra: gli oggetti di chi gioca, usabili solo quando il motore li accetta. */
  private aggiornaPosti(): void {
    const g = this.regia.attivo;
    const puoUsare = !!g && g.tipo === 'umano' && !this.occupato && !this.sceltaBersaglio && this.regia.stato.fase.tipo === 'attesaTiro';
    this.postiOggetto.forEach((b, k) => {
      const id = g?.usabili[k];
      const chiave = id ? `oggetto-${id}` : null;
      if (chiave && this.textures.exists(chiave)) b.icona?.setTexture(chiave);
      b.contenitore.setVisible(!!id);
      if (!id || !g || !puoUsare) {
        b.attivo = false;
        return;
      }
      const def = this.regia.stato.contenuti.usabili.find((u) => u.id === id);
      const azione = def?.tipo === 'dado' ? this.regia.azioneTira(id) : this.regia.azioneUsa(id);
      // Lo Scambio chiede prima il bersaglio: è attivo se c'è almeno un altro giocatore da scegliere.
      b.attivo =
        def?.tipo === 'scambio'
          ? this.regia.stato.giocatori.some((x) => x.id !== g.id && this.accettabile(this.regia.azioneUsa(id, x.id)))
          : this.accettabile(azione);
    });
  }

  // ---------- scelte (bivio, portale, evento) ----------

  private aggiornaControlli(): void {
    this.bottoneTira.attivo = !this.occupato && this.regia.azioneTira() !== null;
    this.togliScelte();
    if (this.regia.finita) return;
    const fase = this.regia.stato.fase;
    const umano = this.regia.attivo?.tipo === 'umano';

    // Evento e negozio si mostrano anche quando sceglie un bot, con i bottoni spenti.
    if (fase.tipo === 'sceltaEvento') {
      this.mostraEvento(fase.evento, umano && !this.occupato);
      return;
    }
    if (fase.tipo === 'negozio') {
      this.mostraNegozio(fase.offerte, fase.comprati, umano && !this.occupato);
      return;
    }
    if (fase.tipo === 'sceltaCreatura') {
      this.mostraCreatura(fase.creatura, umano && !this.occupato);
      return;
    }
    if (fase.tipo === 'sceltaReliquia') {
      this.mostraReliquie(fase.opzioni, umano && !this.occupato);
      return;
    }
    if (fase.tipo === 'sceltaStatistica') {
      this.mostraSceltaStatistica(umano && !this.occupato);
      return;
    }
    if (!umano || this.occupato) return;
    if (fase.tipo === 'sceltaBivio') this.mostraBivio(fase.opzioni);
    if (fase.tipo === 'sceltaPortale') this.mostraPortale(fase.destinazione, fase.prezzo);
    if (fase.tipo === 'sceltaAggiusto') this.mostraAggiusti(fase.valore, fase.ritiro);
    if (fase.tipo === 'attesaTiro') {
      if (this.sceltaBersaglio) this.mostraBersagli();
    }
  }

  /** True se il motore accetterebbe l'azione adesso (prova su una copia, nulla cambia). */
  private accettabile(azione: Azione | null): boolean {
    return azione !== null && applicaAzione(this.regia.stato, azione).ok;
  }

  private usaUsabile(id: string): void {
    if (this.occupato) return;
    const def = this.regia.stato.contenuti.usabili.find((u) => u.id === id);
    if (def?.tipo === 'scambio') {
      this.sceltaBersaglio = true;
      this.aggiornaPannello();
      this.aggiornaControlli();
      return;
    }
    this.inviaSeValida(def?.tipo === 'dado' ? this.regia.azioneTira(id) : this.regia.azioneUsa(id));
  }

  /** Scambio: bottoni con i nomi degli altri giocatori, più Annulla. */
  private mostraBersagli(): void {
    const g = this.regia.attivo;
    if (!g) return;
    const altri = this.regia.stato.giocatori.filter((x) => x.id !== g.id);
    const larghezza = Math.min(150, Math.floor(560 / (altri.length + 1)) - 6);
    [...altri.map((x) => ({ testo: x.nome, id: x.id as string | null })), { testo: testi.partita.annulla, id: null }].forEach(
      (voce, i, tutte) => {
        const x = CENTRO_SCELTE + (i - (tutte.length - 1) / 2) * (larghezza + 6);
        const alClic = () => {
          this.sceltaBersaglio = false;
          if (voce.id === null) {
            this.aggiornaPannello();
            this.aggiornaControlli();
          } else this.inviaSeValida(this.regia.azioneUsa('scambio', voce.id));
        };
        this.bottoniScelta.push(new Bottone(this, x, Y_SCELTE, larghezza, voce.testo, alClic, { altezza: 34, dimensioneTesto: 13 }));
        if (voce.id !== null) {
          const altro = this.regia.stato.giocatori.find((p) => p.id === voce.id);
          if (altro) this.evidenziaCasella(altro.posizione, null, alClic);
        }
      },
    );
  }

  /** Aggiusti: un bottone per ogni correzione possibile, con l'arrivo evidenziato sulla mappa. */
  private mostraAggiusti(valore: number, ritiro: boolean): void {
    const g = this.regia.attivo;
    if (!g) return;
    const scelte: number[] = [];
    const massimo = Math.min(2, g.aggiusti);
    for (let a = -massimo; a <= massimo; a++) if (valore + a >= 1) scelte.push(a);
    const posti = scelte.length + (ritiro ? 1 : 0);
    const larghezza = Math.min(150, Math.floor(560 / posti) - 6);
    if (ritiro) {
      // "Ritira" per ultimo nella fila.
      const x = CENTRO_SCELTE + (posti - 1 - (posti - 1) / 2) * (larghezza + 6);
      this.bottoniScelta.push(
        new Bottone(this, x, Y_SCELTE, larghezza, testi.drago.ritira, () => this.inviaSeValida(this.regia.azioneRitira()), {
          altezza: 34,
          dimensioneTesto: 13,
        }),
      );
    }
    scelte.forEach((a, i) => {
      const passi = passiDelTiro(this.regia.stato, valore, a);
      const testo = a === 0 ? formatta(testi.partita.aggiustoNessuno, { passi }) : `${a > 0 ? '+' : ''}${a} (${passi})`;
      const alClic = () => this.inviaSeValida(this.regia.azioneMuovi(a));
      this.bottoniScelta.push(
        new Bottone(this, CENTRO_SCELTE + (i - (posti - 1) / 2) * (larghezza + 6), Y_SCELTE, larghezza, testo, alClic, {
          nome: `aggiusto${a > 0 ? '+' : ''}${a}`,
          altezza: 34,
          dimensioneTesto: 13,
        }),
      );
      const arrivo = anteprimaArrivo(this.regia.stato, g.posizione, passi);
      if (a !== 0 || !arrivo.bivio) this.evidenziaCasella(arrivo.casella, arrivo.bivio ? null : `${a > 0 ? '+' : ''}${a}`, alClic);
    });
  }

  /** Finestra del negozio al centro della mappa: 3 offerte con icona, descrizione e prezzo. */
  private mostraNegozio(offerte: string[], comprati: string[], attivo: boolean): void {
    const g = this.regia.attivo;
    if (!g) return;
    const stato = this.regia.stato;
    const cx = LARGHEZZA_MAPPA / 2;
    const cy = ALTEZZA / 2;
    this.velo();
    const fondo = cornice(this, cx, cy, 600, 380).setDepth(30);
    const titolo = this.add.text(cx, cy - 172, testi.negozio.titolo, { ...stile(24) }).setOrigin(0.5, 0).setDepth(31);
    const monete = this.add.image(cx - 60, cy - 124, 'icona-moneta').setScale(2).setDepth(31);
    const testoMonete = this.add
      .text(cx - 44, cy - 124, formatta(testi.negozio.monete, { monete: g.monete }), stile(16))
      .setOrigin(0, 0.5)
      .setDepth(31);
    this.segniScelta.push(fondo, titolo, monete, testoMonete);

    const pieno = g.usabili.length >= stato.contenuti.regole.maxUsabili;
    offerte.forEach((id, i) => {
      const x = cx + (i - (offerte.length - 1) / 2) * 190;
      const prezzo = prezzoPer(stato, g, id) ?? 0;
      const carta = this.add.rectangle(x, cy + 10, 178, 210, numero(PALETTE.pergamena)).setStrokeStyle(2, COLORE_BORDO).setDepth(31);
      const segni: Phaser.GameObjects.GameObject[] = [carta];
      if (this.textures.exists(`oggetto-${id}`)) segni.push(this.add.image(x, cy - 60, `oggetto-${id}`).setScale(3).setDepth(32));
      segni.push(
        this.add.text(x, cy - 24, nomeUsabile(id), { ...stile(15) }).setOrigin(0.5, 0).setDepth(32),
        this.add
          .text(x, cy - 2, descrizioneUsabile(id), { ...stile(12), align: 'center', wordWrap: { width: 160 } })
          .setOrigin(0.5, 0)
          .setDepth(32),
        this.add.text(x, cy + 62, formatta(testi.negozio.prezzo, { prezzo }), stile(14)).setOrigin(0.5).setDepth(32),
      );
      this.segniScelta.push(...segni);

      const comprato = comprati.includes(id);
      const testo = comprato
        ? testi.negozio.comprato
        : pieno
          ? formatta(testi.negozio.pieno, { max: stato.contenuti.regole.maxUsabili })
          : g.monete < prezzo
            ? testi.negozio.senzaMonete
            : testi.negozio.compra;
      const b = new Bottone(this, x, cy + 92, 160, testo, () => this.compra(id), { altezza: 30, dimensioneTesto: 13, nome: `compra-${i}` });
      b.contenitore.setDepth(32);
      b.attivo = attivo && this.accettabile(this.regia.azioneCompra(id));
      this.bottoniScelta.push(b);
    });
    const esci = new Bottone(this, cx, cy + 160, 200, testi.negozio.esci, () => this.esciNegozio(), { altezza: 34, dimensioneTesto: 15, nome: 'esci' });
    esci.contenitore.setDepth(32);
    esci.attivo = attivo;
    this.bottoniScelta.push(esci);
  }

  /** Anello che pulsa su una casella; la lettera si mette spostata verso `lontanoDa` (la casella di partenza). */
  private evidenziaCasella(id: string, lettera: string | null, alClic: (() => void) | null, lontanoDa?: string): void {
    const { x, y } = this.pos(id);
    const anello = this.add.circle(x, y, RAGGIO_CASELLA + 7).setStrokeStyle(4, COLORE_EVIDENZA_NUM).setDepth(20);
    if (alClic) anello.setInteractive({ useHandCursor: true }).on('pointerup', alClic);
    this.tweens.add({ targets: anello, scale: 1.25, duration: 450, yoyo: true, repeat: -1 });
    this.segniScelta.push(anello);
    if (lettera) {
      // La lettera va dalla parte opposta alla casella di partenza, così due strade vicine non si coprono.
      const da = lontanoDa ? this.pos(lontanoDa) : { x, y: y + 1 };
      const l = Math.hypot(x - da.x, y - da.y) || 1;
      const etichetta = this.add
        .text(x + ((x - da.x) / l) * 24, y + ((y - da.y) / l) * 24, lettera, {
          ...stile(22, PALETTE.crema),
          fontStyle: 'bold',
          stroke: PALETTE.contorno,
          strokeThickness: 5,
        })
        .setOrigin(0.5)
        .setDepth(20);
      this.segniScelta.push(etichetta);
    }
  }

  private mostraBivio(opzioni: string[]): void {
    opzioni.forEach((id, i) => {
      const lettera = LETTERE[i] ?? String(i + 1);
      this.evidenziaCasella(id, lettera, () => this.scegliBivio(id), this.regia.attivo?.posizione);
      this.bottoniScelta.push(
        new Bottone(
          this,
          CENTRO_SCELTE + (i - (opzioni.length - 1) / 2) * 120,
          Y_SCELTE,
          110,
          formatta(testi.partita.strada, { lettera }),
          () => this.scegliBivio(id),
          { altezza: 36 },
        ),
      );
    });
  }

  private mostraPortale(destinazione: string, prezzo: number): void {
    this.evidenziaCasella(destinazione, null, null);
    const testoUsa = prezzo > 0 ? formatta(testi.portale.usa, { prezzo }) : testi.portale.usaGratis;
    this.bottoniScelta.push(
      new Bottone(this, CENTRO_SCELTE - 85, Y_SCELTE, 165, testoUsa, () => this.scegliPortale(true), {
        nome: 'portaleUsa',
        altezza: 36,
        dimensioneTesto: 13,
      }),
      new Bottone(this, CENTRO_SCELTE + 92, Y_SCELTE, 150, testi.portale.resta, () => this.scegliPortale(false), {
        altezza: 36,
        dimensioneTesto: 14,
      }),
    );
  }

  /** Finestra dell'evento al centro della mappa, con le due scelte. */
  private mostraEvento(idEvento: string, attivo: boolean): void {
    const evento = this.regia.stato.contenuti.eventi.find((e) => e.id === idEvento);
    if (!evento) return;
    const t = testiEvento(evento);
    const cx = LARGHEZZA_MAPPA / 2;
    const cy = ALTEZZA / 2;
    const larghezza = 560;

    this.velo();
    const fondo = cornice(this, cx, cy, larghezza, 360).setDepth(30);
    const titolo = this.add.text(cx, cy - 150, t.titolo, { ...stile(24) }).setOrigin(0.5, 0).setDepth(31);
    const testo = this.add
      .text(cx, cy - 112, t.testo, { ...stile(16), align: 'center', wordWrap: { width: larghezza - 60 } })
      .setOrigin(0.5, 0)
      .setDepth(31);
    this.segniScelta.push(fondo, titolo, testo);

    const sicura = new Bottone(
      this,
      cx,
      cy - 20,
      larghezza - 40,
      `${testi.evento.sicura}: ${t.sicura}`,
      () => this.scegliEvento('sicura'),
      { altezza: 56, dimensioneTesto: 14, aCapo: true, nome: 'sicura' },
    );
    const rischiosa = new Bottone(
      this,
      cx,
      cy + 90,
      larghezza - 40,
      `${testi.evento.rischiosa}: ${t.rischiosa}`,
      () => this.scegliEvento('rischiosa'),
      { altezza: 96, dimensioneTesto: 14, aCapo: true, nome: 'rischiosa' },
    );
    for (const b of [sicura, rischiosa]) {
      b.contenitore.setDepth(31);
      b.attivo = attivo;
      this.bottoniScelta.push(b);
    }
  }

  /** Velo scuro dietro una finestra di scelta: la finestra risalta, il resto passa in secondo piano. */
  private velo(): void {
    this.suggerimento.nascondi();
    this.segniScelta.push(this.add.rectangle(0, 0, LARGHEZZA, ALTEZZA, COLORE_BORDO, 0.35).setOrigin(0, 0).setDepth(29));
  }

  /** Finestra al centro della mappa con fondo e titolo; restituisce il centro. */
  private finestra(titolo: string, altezza: number, larghezza = 600): { cx: number; cy: number } {
    const cx = LARGHEZZA_MAPPA / 2;
    const cy = ALTEZZA / 2;
    this.velo();
    const fondo = cornice(this, cx, cy, larghezza, altezza).setDepth(30);
    const testo = this.add
      .text(cx, cy - altezza / 2 + 16, titolo, { ...stile(24) })
      .setOrigin(0.5, 0)
      .setDepth(31);
    this.segniScelta.push(fondo, testo);
    return { cx, cy };
  }

  private testoFinestra(x: number, y: number, testo: string, dimensione = 15, larghezza = 540): Phaser.GameObjects.Text {
    const t = this.add
      .text(x, y, testo, { ...stile(dimensione), align: 'center', wordWrap: { width: larghezza } })
      .setOrigin(0.5, 0)
      .setDepth(31);
    this.segniScelta.push(t);
    return t;
  }

  /** Creatura: chi è, quanto serve, cosa si vince o si perde; Combatti o Scappa. */
  private mostraCreatura(id: string, attivo: boolean): void {
    const stato = this.regia.stato;
    const g = this.regia.attivo;
    const c = stato.contenuti.creature.find((x) => x.id === id);
    if (!g || !c) return;
    const { cx, cy } = this.finestra(formatta(testi.creatura.titolo, { nome: nomeCreatura(id) }), 380);
    // Finché non c'è il disegno della creatura si usa l'icona della casella, ingrandita.
    // La creatura animata, se ha il suo foglio; se no il segno della casella.
    const conFoglio = this.textures.exists(chiaveCreatura(id));
    const immagine = this.add
      .sprite(cx, cy - 92, conFoglio ? chiaveCreatura(id) : 'casella-creatura', 0)
      .setScale(conFoglio ? 3 : 4)
      .setDepth(31);
    if (conFoglio && this.anims.exists(chiaveAnimCreatura(id, 'fermo'))) immagine.play(chiaveAnimCreatura(id, 'fermo'));
    this.segniScelta.push(immagine);
    this.tweens.add({ targets: immagine, y: immagine.y - 6, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const bonus = bonusCreatura(stato, g);
    const soglia = sogliaCreatura(stato, c);
    const percentuale = Math.round(probabilitaRiuscita(soglia, bonus) * 100);
    const righe = [
      ...(c.rara ? [testi.creatura.rara] : []),
      formatta(testi.creatura.soglia, { soglia, bonus, percentuale }),
      formatta(testi.creatura.premio, { premio: premioCreatura(c) }),
      ...(c.reliquia > 0 ? [formatta(testi.creatura.reliquiaPossibile, { percentuale: probabilitaReliquia(stato, c) })] : []),
      formatta(testi.creatura.sconfitta, { penalita: descriviEffetti(c.sconfitta) }),
    ];
    this.testoFinestra(cx, cy - 46, righe.join('\n'), 15).setLineSpacing(4);
    const fuga = costoFuga(stato, g);
    const combatti = new Bottone(this, cx - 130, cy + 140, 220, testi.creatura.combatti, () => this.affronta('combatti'), { altezza: 42 });
    const scappa = new Bottone(
      this,
      cx + 130,
      cy + 140,
      220,
      fuga > 0 ? formatta(testi.creatura.fuggi, { monete: fuga }) : testi.creatura.fuggiGratis,
      () => this.affronta('fuggi'),
      { altezza: 42, dimensioneTesto: 16 },
    );
    combatti.attivo = attivo;
    scappa.attivo = attivo && g.monete >= fuga;
    for (const b of [combatti, scappa]) {
      b.contenitore.setDepth(32);
      this.bottoniScelta.push(b);
    }
  }

  /** Reliquie offerte: una carta per reliquia; con le reliquie al massimo si sceglie poi quale lasciare. */
  private mostraReliquie(opzioni: string[], attivo: boolean): void {
    const stato = this.regia.stato;
    const g = this.regia.attivo;
    if (!g) return;
    const massimo = stato.contenuti.regole.reliquie.massimo;
    const pieno = g.reliquie.length >= massimo;
    const { cx, cy } = this.finestra(testi.reliquia.titolo, 400);
    this.testoFinestra(cx, cy - 150, formatta(pieno ? testi.reliquia.pieno : testi.reliquia.sottotitolo, { max: massimo }), 14);

    if (this.reliquiaDaPrendere !== null && pieno) {
      // Secondo passo: quale lasciare.
      const nuova = this.reliquiaDaPrendere;
      g.reliquie.forEach((id, i) => {
        const b = new Bottone(this, cx, cy - 92 + i * 44, 420, formatta(testi.reliquia.lascia, { reliquia: nomeReliquia(id) }), () =>
          this.prendiReliquia(nuova, id),
        { altezza: 36, dimensioneTesto: 15 });
        b.contenitore.setDepth(32);
        b.attivo = attivo;
        this.bottoniScelta.push(b);
      });
      const annulla = new Bottone(this, cx, cy + 160, 200, testi.partita.annulla, () => {
        this.reliquiaDaPrendere = null;
        this.aggiornaControlli();
      }, { altezza: 34, dimensioneTesto: 15 });
      annulla.contenitore.setDepth(32);
      annulla.attivo = attivo;
      this.bottoniScelta.push(annulla);
      return;
    }

    opzioni.forEach((id, i) => {
      const x = cx + (i - (opzioni.length - 1) / 2) * 190;
      const def = stato.contenuti.reliquie.find((r) => r.id === id);
      const carta = this.add
        .rectangle(x, cy + 6, 178, 220, numero(def?.rara ? PALETTE.gloriaChiaro : PALETTE.pergamena))
        .setStrokeStyle(2, COLORE_BORDO)
        .setDepth(31);
      this.segniScelta.push(carta);
      this.testoFinestra(x, cy - 96, nomeReliquia(id), 15, 160);
      if (this.textures.exists(chiaveReliquia(id))) this.segniScelta.push(this.add.image(x, cy - 56, chiaveReliquia(id)).setScale(2).setDepth(32));
      if (def?.drago) {
        this.testoFinestra(x, cy - 36, formatta(testi.reliquia.delDrago, { drago: nomeDrago(def.drago) }), 12, 160)
          .setColor(coloreDrago(def.drago))
          ;
      } else if (def?.rara) this.testoFinestra(x, cy - 36, testi.reliquia.rara, 12, 160);
      this.testoFinestra(x, cy - 18, def ? descriviReliquia(def.effetto) : '', 13, 160);
      const b = new Bottone(this, x, cy + 92, 150, testi.reliquia.prendi, () => this.prendiReliquia(id, undefined), {
        nome: `prendi-${i}`,
        altezza: 32,
        dimensioneTesto: 15,
      });
      b.contenitore.setDepth(32);
      b.attivo = attivo;
      this.bottoniScelta.push(b);
    });
    const nessuna = new Bottone(this, cx, cy + 162, 240, testi.reliquia.nessuna, () => this.prendiReliquia(null, undefined), {
      altezza: 34,
      dimensioneTesto: 15,
    });
    nessuna.contenitore.setDepth(32);
    nessuna.attivo = attivo;
    this.bottoniScelta.push(nessuna);
  }

  /** Premio "+1 a scelta": tre bottoni. */
  private mostraSceltaStatistica(attivo: boolean): void {
    const { cx, cy } = this.finestra(testi.drago.sceltaStatistica, 200, 520);
    (['forza', 'fortuna', 'astuzia'] as const).forEach((s, i) => {
      const b = new Bottone(this, cx + (i - 1) * 160, cy + 20, 140, `${testi.statistiche[s]} +1`, () => {
        if (!this.occupato) this.inviaSeValida(this.regia.azioneStatistica(s));
      }, { altezza: 44, dimensioneTesto: 16, icona: `icona-${s}` });
      b.contenitore.setDepth(32);
      b.attivo = attivo;
      this.bottoniScelta.push(b);
    });
  }

  /**
   * Un drago attraversa la mappa e si posa sul nido (o riparte dal nido e se ne va).
   * Finché non c'è il suo disegno si usa il Draghetto ingrandito, colorato come il drago.
   */
  private async voloDrago(id: string, partenza = false): Promise<void> {
    const cam = this.camMappa;
    cam.stopFollow();
    this.seguita = -1;
    await new Promise<void>((fatto) => {
      cam.pan(this.nido.x, this.nido.y, 500 * this.ritmo, 'Sine.easeInOut', false, (_c: unknown, t: number) => t >= 1 && fatto());
    });
    const vista = cam.worldView;
    const nido = { x: this.nido.x, y: this.nido.y - 30 };
    const fuori = { x: partenza ? vista.right + 80 : vista.x - 80, y: vista.y + 80 };
    const da = partenza ? nido : fuori;
    // Il foglio del drago guarda a destra: arriva da sinistra e riparte verso destra.
    const conFoglio = this.textures.exists(chiaveDrago(id));
    const drago = conFoglio
      ? this.add.sprite(da.x, da.y, chiaveDrago(id), 0).setScale(2).setDepth(45)
      : this.add.sprite(da.x, da.y, 'avatar-draghetto', 0).setScale(3).setTint(numero(coloreDrago(id))).setDepth(45);
    const anima = (a: 'vola' | 'posato' | 'ruggito') => {
      if (conFoglio && this.anims.exists(chiaveAnimDrago(id, a))) drago.play(chiaveAnimDrago(id, a));
      else drago.play(chiaveAnimazione('draghetto', a === 'vola' ? 'cammina' : 'felice'));
    };
    if (partenza) {
      // Si alza dal nido: ora il drago posato è quello in volo.
      for (const s of this.segniDraghi) if (s instanceof Phaser.GameObjects.Sprite && s.texture.key === chiaveDrago(id)) s.setVisible(false);
      anima('ruggito');
      await this.attesa(500);
    }
    anima('vola');
    if (this.anims.exists(chiaveEffetto('vento'))) {
      const scia = this.add.sprite(drago.x - 40, drago.y, chiaveEffetto('vento')).setScale(2).setDepth(44).setAlpha(0.7);
      scia.play(chiaveEffetto('vento'));
      this.tweens.add({ targets: scia, ...(partenza ? { x: fuori.x - 40, y: fuori.y } : { x: nido.x - 40, y: nido.y }), duration: 1400 * this.ritmo, ease: 'Sine.easeInOut', onComplete: () => scia.destroy() });
    }
    await this.tween({ targets: drago, ...(partenza ? fuori : nido), duration: 1400, ease: 'Sine.easeInOut' });
    if (!partenza) {
      anima('ruggito');
      this.cameras.main.shake(200, 0.003);
      await this.attesa(700);
      anima('posato');
      await this.attesa(300);
    }
    drago.destroy();
    this.segui();
  }

  /** Riquadro che spiega la sfida del drago appena arrivato: vale per tutti, si chiude da solo. */
  private async cartaDrago(id: string): Promise<void> {
    const stato = this.regia.stato;
    const def = definizioneDrago(stato, id);
    if (!def) return;
    const turni = stato.contenuti.regole.draghi.turniPermanenza;
    const statistica = def.statistica ? testi.statistiche[def.statistica] : testi.drago.aScelta;
    const cx = LARGHEZZA_MAPPA / 2;
    const cy = ALTEZZA / 2;
    const fondo = cornice(this, cx, cy, 560, 190).setDepth(46);
    const ritratto = this.add.sprite(cx - 215, cy, chiaveDrago(id), 0).setScale(2).setDepth(47);
    if (this.anims.exists(chiaveAnimDrago(id, 'posato'))) ritratto.play(chiaveAnimDrago(id, 'posato'));
    const titolo = this.add
      .text(cx + 45, cy - 62, `${nomeDrago(id)} · ${testi.drago.sfidaPerTutti}`, {
        ...stile(18, coloreDrago(id)),
        stroke: PALETTE.contorno,
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(47);
    const righe = [
      descriviSfida(def.sfida, turni),
      formatta(testi.drago.probabilita, { percentuale: Math.round(probabilitaSfida(def.sfida, turni) * 100) }),
      formatta(testi.drago.premio, { gloria: stato.contenuti.regole.draghi.gloriaSfida, statistica }),
    ];
    const testo = this.add
      .text(cx + 45, cy + 14, righe.join('\n'), { ...stile(14), align: 'center', lineSpacing: 4, wordWrap: { width: 420 } })
      .setOrigin(0.5)
      .setDepth(47);
    const parti = [fondo, ritratto, titolo, testo];
    for (const p of parti) p.setAlpha(0);
    await this.tween({ targets: parti, alpha: 1, duration: 250 });
    await this.attesa(3600);
    await this.tween({ targets: parti, alpha: 0, duration: 300 });
    for (const p of parti) p.destroy();
  }

  private prendiReliquia(reliquia: string | null, scarta: string | undefined): void {
    if (this.occupato) return;
    const g = this.regia.attivo;
    if (!g) return;
    const pieno = g.reliquie.length >= this.regia.stato.contenuti.regole.reliquie.massimo;
    if (reliquia !== null && pieno && scarta === undefined) {
      this.reliquiaDaPrendere = reliquia;
      this.aggiornaControlli();
      return;
    }
    this.reliquiaDaPrendere = null;
    this.inviaSeValida(this.regia.azioneReliquia(reliquia, scarta));
  }

  private affronta(scelta: 'combatti' | 'fuggi'): void {
    if (!this.occupato) this.inviaSeValida(this.regia.azioneCreatura(scelta));
  }

  /**
   * Scontro animato con la creatura. Il bottino si legge dagli eventi che seguono
   * (Gloria, Monete, reliquia trovata), fino alla fine del turno.
   */
  private async battaglia(evento: Extract<EventoGioco, { tipo: 'tiroCreatura' }>, seguito: EventoGioco[]): Promise<void> {
    const stato = this.regia.stato;
    const indice = this.indiceGiocatore(evento.giocatore);
    const g = stato.giocatori[indice];
    const c = stato.contenuti.creature.find((x) => x.id === evento.creatura);
    if (!g || !c) return;
    const bottino: VoceBottino[] = [];
    if (evento.riuscito) {
      for (const e of seguito) {
        if (e.tipo === 'turnoFinito' || e.tipo === 'tiroCreatura') break;
        if (!('giocatore' in e) || e.giocatore !== g.id) continue;
        if (e.tipo === 'gloria' && e.variazione > 0) bottino.push({ icona: 'oggetto-gloria', testo: formatta(testi.battaglia.gloria, { n: e.variazione }), effetto: 'scintille_gloria' });
        if (e.tipo === 'monete' && e.variazione > 0) bottino.push({ icona: 'icona-moneta', testo: formatta(testi.battaglia.monete, { n: e.variazione }), effetto: 'monete' });
        if (e.tipo === 'reliquiaOfferta') bottino.push({ icona: 'icona-reliquia', testo: testi.battaglia.reliquia, reliquia: true, effetto: 'apertura_reliquia' });
      }
    } else {
      bottino.push({ icona: null, testo: formatta(testi.battaglia.penalita, { testo: descriviEffetti(c.sconfitta) }) });
    }
    // La pedina sulla mappa resta ferma durante lo scontro.
    await animaBattaglia(
      this,
      { x: LARGHEZZA_MAPPA / 2, y: ALTEZZA / 2 },
      {
        avatar: this.avatarGiocatori[indice]!,
        nomeGiocatore: g.nome,
        creatura: c.id,
        nomeCreatura: nomeCreatura(c.id),
        area: c.area,
        rara: c.rara,
        dado: evento.dado,
        bonus: evento.bonus,
        totale: evento.totale,
        soglia: evento.soglia,
        riuscito: evento.riuscito,
        bottino,
      },
      {
        tween: (config) => this.tween(config),
        attesa: (ms) => this.attesa(ms),
        attesaFissa: (ms) => this.attesaFissa(ms),
        ritmo: this.ritmo,
      },
    );
  }

  /** Cartello in alto sulla mappa con quello che è appena successo, per seguirlo bene. */
  private mostraCartello(testo: string, colore: string = PALETTE.crema): void {
    for (const x of this.cartello) {
      this.tweens.killTweensOf(x);
      x.destroy();
    }
    // Sotto la targa del turno, al centro.
    const cx = LARGHEZZA / 2;
    const scritta = this.add
      .text(cx, 80, testo, { ...stile(20, colore), stroke: PALETTE.contorno, strokeThickness: 5, align: 'center' })
      .setOrigin(0.5, 0)
      .setDepth(40);
    const fondo = this.add
      .rectangle(cx, 74, scritta.width + 40, scritta.height + 14, COLORE_BORDO, 0.55)
      .setOrigin(0.5, 0)
      .setDepth(39);
    this.cartello = [fondo, scritta];
    for (const x of this.cartello) {
      (x as Phaser.GameObjects.Text).setAlpha(0);
      this.tweens.add({ targets: x, alpha: 1, duration: 150 * this.ritmo });
      this.tweens.add({ targets: x, alpha: 0, delay: DURATA_CARTELLO * this.ritmo, duration: 300 * this.ritmo });
    }
  }

  /**
   * Piccola animazione del dado: l'icona trema e gira mentre i numeri scorrono a caso,
   * poi si ferma sul risultato. Il caso qui è solo grafico: il risultato vero arriva dal motore.
   */
  private async animaDado(texture: string, facce: number, valore: number, finale: number = valore): Promise<void> {
    this.iconaDado.setTexture(texture);
    audio.suona('dado');
    const durata = DURATA_DADO * this.ritmo;
    const inizio = this.time.now;
    this.tweens.add({ targets: this.iconaDado, angle: { from: -25, to: 25 }, duration: 90, yoyo: true, repeat: Math.ceil(durata / 180) });
    this.tweens.add({ targets: this.iconaDado, scale: 3.6, duration: durata / 2, yoyo: true });
    this.testoDado.setColor(COLORE_TESTO_SPENTO);
    while (this.time.now - inizio < durata) {
      this.testoDado.setText(String(1 + Math.floor(Math.random() * facce)));
      await this.attesaFissa(60);
    }
    this.tweens.killTweensOf(this.iconaDado);
    this.iconaDado.setAngle(0).setScale(3);
    this.testoDado.setColor(COLORE_TESTO).setText(String(valore)).setScale(1.7);
    await this.tween({ targets: this.testoDado, scale: 1, duration: 240, ease: 'Back.easeOut' });
    if (finale !== valore) {
      await this.attesa(350);
      this.testoDado.setText(String(finale)).setScale(1.4);
      await this.tween({ targets: this.testoDado, scale: 1, duration: 200, ease: 'Back.easeOut' });
    }
  }

  private togliScelte(): void {
    for (const segno of this.segniScelta) {
      this.tweens.killTweensOf(segno);
      segno.destroy();
    }
    for (const bottone of this.bottoniScelta) bottone.distruggi();
    this.segniScelta = [];
    this.bottoniScelta = [];
  }

  // ---------- flusso del gioco ----------

  private tiraUmano(): void {
    if (this.occupato) return;
    this.sceltaBersaglio = false;
    this.inviaSeValida(this.regia.azioneTira());
  }

  /** Spazio/Invio: tira, oppure parte senza aggiusti, oppure esce dal negozio. */
  private tastoAvanti(): void {
    if (this.inizio) {
      this.chiudiInizio();
      return;
    }
    if (this.finestraGiocatore) {
      this.finestraGiocatore.chiudi();
      return;
    }
    if (this.occupato) return;
    const azione = this.regia.azioneMuovi(0) ?? this.regia.azioneEsciNegozio();
    if (azione) this.inviaSeValida(azione);
    else this.tiraUmano();
  }

  private compra(id: string): void {
    if (!this.occupato) this.inviaSeValida(this.regia.azioneCompra(id));
  }

  private esciNegozio(): void {
    if (!this.occupato) this.inviaSeValida(this.regia.azioneEsciNegozio());
  }

  private scegliBivio(verso: string): void {
    if (!this.occupato) this.inviaSeValida(this.regia.azioneBivio(verso));
  }

  private scegliPortale(usa: boolean): void {
    if (!this.occupato) this.inviaSeValida(this.regia.azionePortale(usa));
  }

  private scegliEvento(scelta: 'sicura' | 'rischiosa'): void {
    if (!this.occupato) this.inviaSeValida(this.regia.azioneEvento(scelta));
  }

  private inviaSeValida(azione: Azione | null): void {
    if (azione) void this.invia(azione);
  }

  /** Decide cosa succede adesso: fine partita, turno del bot o attesa dell'umano. */
  private avanza(): void {
    this.aggiornaPannello();
    if (this.seguita !== this.regia.stato.indiceGiocatore) this.segui();
    if (this.regia.finita) {
      this.occupato = true;
      this.aggiornaControlli();
      this.time.delayedCall(1200, () =>
        this.scene.start('Fine', { stato: this.regia.stato, nuovaPartita: this.nuovaPartita }),
      );
      return;
    }
    if (this.regia.toccaAlBot) {
      this.occupato = true;
      this.aggiornaControlli();
      if (this.regia.stato.fase.tipo !== 'attesaTiro') {
        this.testoMessaggio.setText(formatta(testi.partita.botSceglie, { nome: this.regia.attivo?.nome ?? '' }));
      }
      // Sulle scelte il bot aspetta di più, così si fa in tempo a leggere (non sugli aggiusti, che sono a ogni tiro).
      const tipoFase = this.regia.stato.fase.tipo;
      const pausa = tipoFase === 'attesaTiro' || tipoFase === 'sceltaAggiusto' ? PAUSA_BOT : PAUSA_SCELTA_BOT;
      this.time.delayedCall(pausa * this.ritmo, () => {
        const azione = this.regia.azioneBot();
        if (azione) void this.invia(azione, true);
      });
      return;
    }
    this.aggiornaControlli();
  }

  private async invia(azione: Azione, giaOccupato = false): Promise<void> {
    if (this.occupato && !giaOccupato) return;
    this.occupato = true;
    this.aggiornaControlli();
    this.togliScelte();

    const esito = this.regia.esegui(azione);
    if (!esito.ok) {
      this.testoMessaggio.setText(testoErrore(esito.errore));
      this.occupato = false;
      this.aggiornaControlli();
      return;
    }
    await this.animaEventi(esito.eventi);
    this.occupato = false;
    this.avanza();
  }

  private async animaEventi(eventi: EventoGioco[]): Promise<void> {
    for (const [indiceEvento, evento] of eventi.entries()) {
      const riga = rigaRegistro(evento, this.regia.stato);
      // Per i tiri il risultato si scrive (e la pedina reagisce) solo quando il dado si è fermato.
      const tiro = evento.tipo === 'dadoTirato' || evento.tipo === 'tiroTabella' || evento.tipo === 'tiroEvento' || evento.tipo === 'tiroCreatura';
      const umore = reazione(evento);
      const reagisci = () => {
        if (umore && 'giocatore' in evento) this.animaPedina(this.indiceGiocatore(evento.giocatore), umore);
      };
      if (!tiro) {
        if (riga) this.scriviRegistro(riga);
        reagisci();
        audio.suona(suonoPerEvento(evento));
      }

      switch (evento.tipo) {
        case 'dadoTirato': {
          const texture = this.textures.exists(`oggetto-${evento.dado}`) ? `oggetto-${evento.dado}` : 'icona-d12';
          await this.animaDado(texture, evento.facce * evento.tiri.length, evento.valore);
          if (riga) this.scriviRegistro(riga);
          if (riga) this.testoMessaggio.setText(riga);
          await this.attesa(350);
          break;
        }
        case 'tiroCreatura': {
          await this.battaglia(evento, eventi.slice(indiceEvento + 1));
          reagisci();
          if (riga) {
            this.scriviRegistro(riga);
            this.testoMessaggio.setText(riga);
          }
          break;
        }
        case 'tiroTabella':
        case 'tiroEvento': {
          // Prima il d12, poi il totale con i bonus.
          await this.animaDado('icona-d12', 12, evento.dado, evento.totale);
          reagisci();
          if (riga) this.scriviRegistro(riga);
          if (riga) {
            this.testoMessaggio.setText(riga);
            const riuscito = evento.tipo === 'tiroTabella' ? null : evento.riuscito;
            this.mostraCartello(riga, riuscito === null ? PALETTE.crema : riuscito ? PALETTE.gloriaChiaro : PALETTE.crema);
          }
          await this.attesa(900);
          break;
        }
        case 'passo': {
          const indice = this.indiceGiocatore(evento.giocatore);
          const pedina = this.pedine[indice];
          if (!pedina) break;
          pedina.setDepth(11);
          if (this.seguita !== indice && !this.trascinamento?.attivo) this.segui(indice);
          const arrivo = this.posPedina(indice, evento.a);
          if (arrivo.x !== pedina.x) pedina.setFlipX(arrivo.x < pedina.x);
          this.animaPedina(indice, 'cammina');
          await this.tween({ targets: pedina, x: arrivo.x, y: arrivo.y, duration: DURATA_PASSO, ease: 'Sine.easeInOut' });
          pedina.setDepth(10);
          break;
        }
        case 'fermato': {
          // Con l'Ombra la casella si scopre.
          if (this.regia.stato.reame) this.aggiornaCaselle();
          const indice = this.indiceGiocatore(evento.giocatore);
          if (this.pedine[indice]?.anims.currentAnim?.key.endsWith('-cammina')) this.animaPedina(indice, 'fermo');
          this.segnaArrivo(evento.casella);
          await this.attesa(350);
          break;
        }
        case 'turnoFinito':
          await this.attesa(400);
          break;
        case 'passaggioVia':
        case 'creaturaIncontrata':
        case 'creaturaBattuta':
        case 'fuga':
        case 'reliquiaOttenuta':
        case 'reliquiaScartata':
        case 'reliquiaAttivata':
        case 'saltaProssimoTurno':
        case 'turnoSaltato':
        case 'trappolaScattata':
        case 'fulmine':
        case 'usabileOttenuto':
        case 'scudoUsato':
        case 'eventoPescato':
          if (riga) this.mostraCartello(riga, evento.tipo === 'creaturaBattuta' || evento.tipo === 'reliquiaOttenuta' ? PALETTE.gloriaChiaro : PALETTE.crema);
          if (evento.tipo === 'turnoSaltato') this.aggiornaPannello();
          await this.attesa(evento.tipo === 'reliquiaAttivata' ? 500 : 800);
          break;
        case 'teletrasporto': {
          const indice = this.indiceGiocatore(evento.giocatore);
          const pedina = this.pedine[indice];
          if (!pedina) break;
          void giocaEffetto(this, 'teletrasporto', pedina.x, pedina.y - 8, 1.5, 24);
          await this.tween({ targets: pedina, alpha: 0, scale: 0.3, duration: 250 });
          const arrivo = this.posPedina(indice, evento.a);
          pedina.setPosition(arrivo.x, arrivo.y);
          void giocaEffetto(this, 'teletrasporto', arrivo.x, arrivo.y - 8, 1.5, 24);
          await this.tween({ targets: pedina, alpha: 1, scale: 1, duration: 250 });
          break;
        }
        case 'monete':
        case 'gloria': {
          if (evento.variazione === 0) break;
          const segno = evento.variazione > 0 ? '+' : '';
          const colore = evento.tipo === 'gloria' ? PALETTE.gloria : PALETTE.gloriaChiaro;
          const etichetta = evento.tipo === 'gloria' ? testi.partita.gloria : testi.partita.monete;
          this.numeroVolante(evento.giocatore, formatta(etichetta, { valore: `${segno}${evento.variazione}` }), colore);
          const pedina = this.pedine[this.indiceGiocatore(evento.giocatore)];
          if (pedina && evento.variazione > 0) {
            void giocaEffetto(this, evento.tipo === 'gloria' ? 'scintille_gloria' : 'monete', pedina.x, pedina.y - 20, 1.5, 24);
          }
          await this.attesa(250);
          break;
        }
        case 'scorciatoiaAperta':
          this.disegnaScorciatoie();
          await this.attesa(300);
          break;
        case 'trappolaPiazzata':
          this.disegnaTrappole();
          await this.attesa(300);
          break;
        case 'usabileUsato':
        case 'acquisto':
          this.aggiornaPannello();
          if (riga) this.testoMessaggio.setText(riga);
          await this.attesa(350);
          break;
        case 'scambio': {
          for (const id of [evento.giocatore, evento.con]) {
            const indice = this.indiceGiocatore(id);
            const pedina = this.pedine[indice];
            const g = this.regia.stato.giocatori[indice];
            if (!pedina || !g) continue;
            await this.tween({ targets: pedina, alpha: 0, scale: 0.3, duration: 150 });
            const arrivo = this.posPedina(indice, g.posizione);
            pedina.setPosition(arrivo.x, arrivo.y);
            await this.tween({ targets: pedina, alpha: 1, scale: 1, duration: 150 });
          }
          break;
        }
        case 'bonusMovimento':
        case 'aiutoRimonta':
          this.aggiornaPannello();
          if (riga) this.mostraCartello(riga);
          await this.attesa(500);
          break;
        case 'titoloAssegnato':
          this.aggiornaPannello();
          for (const id of evento.giocatori) this.numeroVolante(id, `+${evento.gloria}`, PALETTE.gloria);
          if (riga) this.mostraCartello(riga, PALETTE.gloriaChiaro);
          await this.attesa(1500);
          break;
        case 'nuovoTurno':
          this.aggiornaPannello();
          this.disegnaDraghi();
          // Le maree aprono e chiudono i bivi a turni alterni.
          this.disegnaStrade();
          if (riga) this.mostraCartello(riga);
          await this.attesa(700);
          break;
        case 'dragoComparso': {
          const testo = formatta(evento.reame ? testi.drago.compareReame : testi.drago.compare, { drago: nomeDrago(evento.drago) });
          this.mostraCartello(testo, coloreDrago(evento.drago));
          await this.voloDrago(evento.drago);
          this.disegnaDraghi();
          this.mostraCartello(formatta(testi.drago.santuari, { n: evento.santuari.length }), coloreDrago(evento.drago));
          await this.cartaDrago(evento.drago);
          break;
        }
        case 'dragoPartito':
          this.mostraCartello(formatta(testi.drago.parte, { drago: nomeDrago(evento.drago) }), coloreDrago(evento.drago));
          await this.voloDrago(evento.drago, true);
          this.disegnaDraghi();
          break;
        case 'santuarioRaggiunto':
          this.aggiornaPannello();
          if (riga) this.mostraCartello(riga, coloreDrago(evento.draghi[0]!));
          await this.attesa(900);
          break;
        case 'trasformazione':
          this.mostraCartello(formatta(testi.drago.trasforma, { testo: descriviReame(evento.drago) }), coloreDrago(evento.drago));
          await this.animaZone(evento.drago, evento.zone);
          this.aggiornaCaselle();
          this.disegnaStrade();
          this.disegnaDraghi();
          await this.attesa(1600);
          this.segui();
          break;
        case 'sfidaTiro':
        case 'sfidaRiuscita':
        case 'sfidaFallita':
        case 'vento':
        case 'scivolata':
        case 'braceBrucia':
        case 'dadoRitirato':
          this.aggiornaPannello();
          if (riga) this.mostraCartello(riga, evento.tipo === 'sfidaRiuscita' ? PALETTE.gloriaChiaro : PALETTE.crema);
          await this.attesa(evento.tipo === 'sfidaRiuscita' ? 1400 : 800);
          break;
        default:
          break;
      }
    }
    this.aggiornaPannello();
  }

  /** Solo per i mockup: nasconde la UI e mostra la mappa a tutto schermo. */
  soloMappa(): void {
    this.cameras.main.setVisible(false);
    this.camMappa.setViewport(0, 0, LARGHEZZA, ALTEZZA);
  }

  /** Solo per la prova nel browser: ridisegna la mappa con le zone del Reame di `drago` (3 zone fisse) a vista intera. */
  provaZoneReame(drago: string): void {
    const texture = this.textures.get('mondo') as Phaser.Textures.CanvasTexture;
    this.pixelOriginali ??= texture.getContext().getImageData(0, 0, texture.width, texture.height);
    texture.getContext().putImageData(this.pixelOriginali, 0, 0);
    const caselle = Object.values(this.regia.stato.mappa.caselle);
    const { raggio } = this.regia.stato.contenuti.regole.draghi.zoneReame;
    const zone = [0.2, 0.5, 0.8].map((f) => {
      const c = caselle[Math.floor(caselle.length * f)]!;
      return { x: c.x, y: c.y, raggio };
    });
    trasformaTextureMondo(this, 'mondo', zone, drago, this.regia.stato.seme);
    this.camMappa.stopFollow();
    this.camMappa.setZoom(1).centerOn(MONDO_X + zone[1]!.x, zone[1]!.y);
  }

  /** Solo in sviluppo: apre una finestra con dati di esempio, per guardarne la grafica. */
  provaFinestra(tipo: string): void {
    const c = this.regia.stato.contenuti;
    this.togliScelte();
    if (tipo === 'negozio') this.mostraNegozio(c.usabili.slice(0, 3).map((u) => u.id), [], true);
    if (tipo === 'creatura') this.mostraCreatura(c.creature[0]!.id, true);
    if (tipo === 'reliquie') this.mostraReliquie(c.reliquie.slice(0, 3).map((r) => r.id), true);
    if (tipo === 'statistica') this.mostraSceltaStatistica(true);
    if (tipo === 'battaglia') {
      const g = this.regia.stato.giocatori[0]!;
      const evento = { tipo: 'tiroCreatura', giocatore: g.id, creatura: c.creature[0]!.id, dado: 9, bonus: 1, totale: 10, soglia: 8, riuscito: true } as Extract<EventoGioco, { tipo: 'tiroCreatura' }>;
      void this.battaglia(evento, [{ tipo: 'gloria', giocatore: g.id, variazione: 3 } as EventoGioco]);
    }
  }

  /** Il Reame si allarga: vista intera, cerchi che crescono dalle zone, poi la mappa cambia lì dentro. */
  private async animaZone(drago: string, zone: readonly ZonaReame[]): Promise<void> {
    const cam = this.camMappa;
    cam.stopFollow();
    this.seguita = -1;
    const { larghezza, altezza } = this.generata.mondo;
    cam.zoomTo(this.zoomPossibili[0]!, 400 * this.ritmo);
    cam.pan(MONDO_X + larghezza / 2, altezza / 2, 400 * this.ritmo);
    await this.attesa(450);
    const colore = numero(coloreDrago(drago));
    const anelli = zone.map((z) =>
      this.add.circle(MONDO_X + z.x, z.y, 4, colore, 0.35).setStrokeStyle(4, colore).setDepth(6),
    );
    await this.tween({ targets: anelli, radius: zone[0]?.raggio ?? 0, duration: 900, ease: 'Quad.easeOut' });
    trasformaTextureMondo(this, 'mondo', zone, drago, this.regia.stato.seme);
    this.cameras.main.flash(250, 255, 248, 232);
    await this.tween({ targets: anelli, alpha: 0, duration: 500 });
    for (const a of anelli) a.destroy();
  }

  /** Scritta che sale sopra la pedina e sparisce (es. "Monete +4"). */
  private numeroVolante(idGiocatore: string, testo: string, colore: string): void {
    const pedina = this.pedine[this.indiceGiocatore(idGiocatore)];
    if (!pedina) return;
    const scritta = this.add
      .text(pedina.x, pedina.y - 34, testo, { ...stile(16, colore), stroke: PALETTE.contorno, strokeThickness: 4 })
      .setOrigin(0.5)
      .setDepth(25);
    this.tweens.add({ targets: scritta, y: scritta.y - 36, alpha: 0, duration: 1200, onComplete: () => scritta.destroy() });
  }

  // ---------- utilità ----------

  private pos(idCasella: string): Punto {
    const p = this.posizioni.get(idCasella);
    if (!p || !trovaCasella(this.regia.stato.mappa, idCasella)) throw new Error('casella sconosciuta');
    return p;
  }

  private posPedina(indice: number, idCasella: string): Punto {
    const base = this.pos(idCasella);
    const s = scostamentoPedina(indice, DISTANZA_PEDINA);
    return { x: base.x + s.x, y: base.y + s.y };
  }

  private indiceGiocatore(id: string): number {
    return this.regia.stato.giocatori.findIndex((g) => g.id === id);
  }

  /** Anello che si allarga e sparisce sulla casella dove ci si è fermati. */
  private segnaArrivo(idCasella: string): void {
    const { x, y } = this.pos(idCasella);
    const anello = this.add.circle(x, y, RAGGIO_CASELLA + 2).setStrokeStyle(3, numero(PALETTE.gloria)).setDepth(9);
    this.tweens.add({ targets: anello, scale: 1.8, alpha: 0, duration: 600 * this.ritmo, onComplete: () => anello.destroy() });
  }

  /** Tween con la durata adattata alla velocità scelta. */
  private tween(config: Phaser.Types.Tweens.TweenBuilderConfig): Promise<void> {
    const durata = typeof config.duration === 'number' ? config.duration * this.ritmo : config.duration;
    return new Promise((fatto) => {
      this.tweens.add({ ...config, duration: durata, onComplete: () => fatto() });
    });
  }

  /** Pausa adattata alla velocità scelta. */
  private attesa(ms: number): Promise<void> {
    return this.attesaFissa(ms * this.ritmo);
  }

  private attesaFissa(ms: number): Promise<void> {
    return new Promise((fatto) => {
      this.time.delayedCall(ms, () => fatto());
    });
  }
}

/** Nome corto per i bottoni stretti (es. "Dado doppio (2d6)" → "Dado doppio"). */
function nomeBreve(id: string): string {
  return nomeUsabile(id).replace(/\s*\(.*\)$/, '');
}
