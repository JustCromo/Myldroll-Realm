import * as Phaser from 'phaser';
import { formatta, testi } from '../i18n/testi.ts';
import { chiaveAnimazione } from './avatar.ts';
import { COLORE_BORDO, COLORE_TESTO, numero, PALETTE } from './colori.ts';
import { cornice, giocaEffetto } from './caricamento.ts';
import { audio } from './suoni.ts';
import { chiaveAnimCreatura, chiaveCreatura, type AnimazioneCreatura, type Effetto } from './fogli.ts';
import type { Punto } from './layout.ts';

/** Tempi della scena; li adatta la velocità scelta (tween e attesa li moltiplicano). */
export interface Tempi {
  tween(config: Phaser.Types.Tweens.TweenBuilderConfig): Promise<void>;
  attesa(ms: number): Promise<void>;
  attesaFissa(ms: number): Promise<void>;
  ritmo: number;
}

/** Un premio (o una penalità) da mostrare alla fine dello scontro. */
export interface VoceBottino {
  icona: string | null;
  testo: string;
  /** La reliquia si mostra come una carta che brilla. */
  reliquia?: boolean;
  /** Effetto animato del pacchetto che parte sulla voce quando compare. */
  effetto?: Effetto;
}

export interface DatiBattaglia {
  avatar: string;
  nomeGiocatore: string;
  creatura: string;
  nomeCreatura: string;
  /** Area della creatura: dà lo sfondo dell'arena. */
  area: string;
  rara: boolean;
  dado: number;
  bonus: number;
  totale: number;
  soglia: number;
  riuscito: boolean;
  bottino: VoceBottino[];
}

const PROFONDITA = 60;
/** L'arena del pacchetto è 160×100, ingrandita ×4; il terreno comincia a y = 62 (×4). */
const SCALA_ARENA = 4;
const LARGHEZZA_ARENA = 160 * SCALA_ARENA;
const ALTEZZA_ARENA = 100 * SCALA_ARENA;
const ORIZZONTE = 62 * SCALA_ARENA;

const stile = (dimensione: number, colore = COLORE_TESTO): Phaser.Types.GameObjects.Text.TextStyle => ({
  fontFamily: 'sans-serif',
  fontSize: `${dimensione}px`,
  color: colore,
});

/**
 * Scontro con una creatura, sopra la mappa: il personaggio contro la creatura, il tiro,
 * il colpo (con lampo, scossa e numero del danno) e poi il bottino o la penalità.
 * Il risultato arriva già deciso dal motore: qui si racconta soltanto.
 */
export async function animaBattaglia(scena: Phaser.Scene, centro: Punto, dati: DatiBattaglia, tempi: Tempi): Promise<void> {
  const oggetti: Phaser.GameObjects.GameObject[] = [];
  const aggiungi = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
    (o as unknown as Phaser.GameObjects.Components.Depth).setDepth?.(PROFONDITA + oggetti.length * 0.001);
    oggetti.push(o);
    return o;
  };
  const { x: cx, y: cy } = centro;

  // Velo e arena.
  const velo = aggiungi(scena.add.rectangle(cx, cy, cx * 2, cy * 2, COLORE_BORDO, 0).setInteractive());
  const alto = cy - ALTEZZA_ARENA / 2;
  const fondale = scena.textures.exists(`arena-${dati.area}`)
    ? scena.add.image(cx, cy, `arena-${dati.area}`).setScale(SCALA_ARENA)
    : scena.add.rectangle(cx, cy, LARGHEZZA_ARENA, ALTEZZA_ARENA, numero(PALETTE.crema));
  const arena = [aggiungi(cornice(scena, cx, cy, LARGHEZZA_ARENA + 16, ALTEZZA_ARENA + 16)), aggiungi(fondale)];
  const conBordo = (dimensione: number, colore = COLORE_TESTO): Phaser.Types.GameObjects.Text.TextStyle => ({
    ...stile(dimensione, colore),
    fontStyle: 'bold',
    stroke: PALETTE.crema,
    strokeThickness: 4,
  });
  const titolo = aggiungi(
    scena.add
      .text(cx, alto + 14, formatta(testi.battaglia.titolo, { nome: dati.nomeGiocatore, creatura: dati.nomeCreatura }), conBordo(22))
      .setOrigin(0.5, 0),
  );
  for (const o of [...arena, titolo]) (o as unknown as Phaser.GameObjects.Components.Alpha).setAlpha(0);
  await tempi.tween({ targets: velo, fillAlpha: 0.45, duration: 200 });
  await tempi.tween({ targets: [...arena, titolo], alpha: 1, duration: 200 });

  // I due contendenti entrano dai lati e si appoggiano sul terreno dell'arena.
  const yPiedi = alto + ORIZZONTE + 60;
  const xGiocatore = cx - 170;
  const xCreatura = cx + 170;
  aggiungi(scena.add.ellipse(xGiocatore, yPiedi - 4, 110, 20, COLORE_BORDO, 0.2));
  aggiungi(scena.add.ellipse(xCreatura, yPiedi - 4, 130, 22, COLORE_BORDO, 0.2));
  const giocatore = aggiungi(
    scena.add.sprite(cx - LARGHEZZA_ARENA / 2 - 40, yPiedi, `avatar-${dati.avatar}`, 0).setOrigin(0.5, 1).setScale(4),
  );
  giocatore.play(chiaveAnimazione(dati.avatar, 'cammina'));
  // Se il foglio della creatura mancasse si usa l'icona della casella Creatura, ingrandita.
  const conFoglio = scena.textures.exists(chiaveCreatura(dati.creatura));
  const creatura = aggiungi(
    scena.add
      .sprite(cx + LARGHEZZA_ARENA / 2 + 40, yPiedi, conFoglio ? chiaveCreatura(dati.creatura) : 'casella-creatura', 0)
      .setOrigin(0.5, 1)
      .setScale(conFoglio ? 4 : 7),
  );
  const animaCreatura = (a: AnimazioneCreatura) => {
    if (conFoglio && scena.anims.exists(chiaveAnimCreatura(dati.creatura, a))) creatura.play(chiaveAnimCreatura(dati.creatura, a));
  };
  animaCreatura('fermo');
  const nomeCreatura = aggiungi(
    scena.add
      .text(xCreatura, yPiedi - 150, dati.rara ? `${dati.nomeCreatura} · ${testi.creatura.rara}` : dati.nomeCreatura, conBordo(15))
      .setOrigin(0.5)
      .setAlpha(0),
  );
  const nomeGiocatore = aggiungi(scena.add.text(xGiocatore, yPiedi - 150, dati.nomeGiocatore, conBordo(15)).setOrigin(0.5).setAlpha(0));
  await Promise.all([
    tempi.tween({ targets: giocatore, x: xGiocatore, duration: 450, ease: 'Quad.easeOut' }),
    tempi.tween({ targets: creatura, x: xCreatura, duration: 450, ease: 'Quad.easeOut' }),
  ]);
  giocatore.play(chiaveAnimazione(dati.avatar, 'fermo'));
  await tempi.tween({ targets: [nomeCreatura, nomeGiocatore], alpha: 1, duration: 150 });

  // Il tiro: il d12 gira al centro, poi il totale contro la soglia.
  const dado = aggiungi(scena.add.image(cx, cy - 92, 'icona-d12').setScale(3));
  const cifra = aggiungi(scena.add.text(cx, cy - 44, '', conBordo(30)).setOrigin(0.5));
  const conto = aggiungi(scena.add.text(cx, cy - 12, '', conBordo(15)).setOrigin(0.5));
  scena.tweens.add({ targets: dado, angle: 360, duration: 650 * tempi.ritmo });
  audio.suona('dado');
  const inizio = scena.time.now;
  while (scena.time.now - inizio < 650 * tempi.ritmo) {
    cifra.setText(String(1 + Math.floor(Math.random() * 12)));
    await tempi.attesaFissa(60);
  }
  dado.setAngle(0);
  cifra.setText(String(dati.dado)).setScale(1.6);
  await tempi.tween({ targets: cifra, scale: 1, duration: 200, ease: 'Back.easeOut' });
  conto.setText(formatta(testi.battaglia.conto, { dado: dati.dado, bonus: dati.bonus, totale: dati.totale, soglia: dati.soglia }));
  await tempi.attesa(550);

  // Lo scontro.
  if (dati.riuscito) {
    giocatore.play(chiaveAnimazione(dati.avatar, 'cammina'));
    await tempi.tween({ targets: giocatore, x: xCreatura - 90, duration: 200, ease: 'Quad.easeIn' });
    void giocaEffetto(scena, 'colpo', creatura.x, creatura.y - 64, 3, PROFONDITA + 1);
    animaCreatura('colpita');
    colpo(scena, creatura, aggiungi, `-${dati.totale}`, tempi);
    await tempi.tween({ targets: giocatore, x: xGiocatore, duration: 260, ease: 'Quad.easeOut' });
    await tempi.attesa(250);
    if (conFoglio) {
      // La creatura si schiaccia, diventa grigia e svanisce (animazione del pacchetto).
      animaCreatura('sconfitta');
      await tempi.attesa(700);
      await tempi.tween({ targets: creatura, alpha: 0, duration: 200 });
    } else {
      await tempi.tween({ targets: creatura, angle: 80, alpha: 0, y: yPiedi + 24, duration: 450, ease: 'Quad.easeIn' });
    }
    giocatore.play(chiaveAnimazione(dati.avatar, 'felice'));
  } else {
    // Il colpo va a vuoto, poi la creatura attacca.
    giocatore.play(chiaveAnimazione(dati.avatar, 'cammina'));
    await tempi.tween({ targets: giocatore, x: xCreatura - 110, duration: 200, ease: 'Quad.easeIn' });
    scritta(scena, aggiungi, xCreatura, yPiedi - 150, testi.battaglia.mancato, PALETTE.crema, tempi);
    await tempi.tween({ targets: giocatore, x: xGiocatore, duration: 260, ease: 'Quad.easeOut' });
    giocatore.play(chiaveAnimazione(dati.avatar, 'fermo'));
    animaCreatura('attacco');
    await tempi.tween({ targets: creatura, x: xGiocatore + 100, duration: 220, ease: 'Quad.easeIn' });
    void giocaEffetto(scena, 'colpo', giocatore.x, giocatore.y - 64, 3, PROFONDITA + 1);
    colpo(scena, giocatore, aggiungi, testi.battaglia.ahi, tempi);
    await tempi.tween({ targets: creatura, x: xCreatura, duration: 300, ease: 'Quad.easeOut' });
    animaCreatura('fermo');
    giocatore.play(chiaveAnimazione(dati.avatar, 'triste'));
  }
  const esito = aggiungi(
    scena.add
      .text(cx, cy + 30, dati.riuscito ? testi.battaglia.vittoria : testi.battaglia.sconfitta, {
        ...stile(30, dati.riuscito ? PALETTE.gloriaChiaro : PALETTE.crema),
        fontStyle: 'bold',
        stroke: PALETTE.contorno,
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setScale(0.4),
  );
  audio.suona(dati.riuscito ? 'vittoria' : 'sconfitta');
  await tempi.tween({ targets: esito, scale: 1, duration: 260, ease: 'Back.easeOut' });

  // Bottino (o penalità), una voce alla volta.
  await mostraBottino(scena, aggiungi, cx, cy + ALTEZZA_ARENA / 2 - 56, dati, tempi);
  await tempi.attesa(dati.bottino.some((v) => v.reliquia) ? 1500 : 1100);

  for (const o of oggetti) scena.tweens.killTweensOf(o);
  await tempi.tween({ targets: oggetti, alpha: 0, duration: 260 });
  for (const o of oggetti) o.destroy();
}

/** Lampo bianco, scossa e numero che vola via. */
function colpo(
  scena: Phaser.Scene,
  bersaglio: Phaser.GameObjects.Sprite,
  aggiungi: <T extends Phaser.GameObjects.GameObject>(o: T) => T,
  testo: string,
  tempi: Tempi,
): void {
  // Lampo: prima bianco pieno, poi rosso pieno, poi normale.
  audio.suona('colpo');
  bersaglio.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
  scena.time.delayedCall(90, () => bersaglio.setTint(numero(PALETTE.sfortuna)));
  scena.time.delayedCall(220, () => bersaglio.clearTint().setTintMode(Phaser.TintModes.MULTIPLY));
  const x = bersaglio.x;
  scena.tweens.add({ targets: bersaglio, x: x + 9, duration: 45, yoyo: true, repeat: 3, onComplete: () => bersaglio.setX(x) });
  scena.cameras.main.shake(140, 0.004);
  scritta(scena, aggiungi, bersaglio.x, bersaglio.y - 150, testo, PALETTE.sfortuna, tempi);
}

function scritta(
  scena: Phaser.Scene,
  aggiungi: <T extends Phaser.GameObjects.GameObject>(o: T) => T,
  x: number,
  y: number,
  testo: string,
  colore: string,
  tempi: Tempi,
): void {
  const t = aggiungi(
    scena.add
      .text(x, y, testo, { ...stile(26, colore), fontStyle: 'bold', stroke: PALETTE.contorno, strokeThickness: 5 })
      .setOrigin(0.5),
  );
  scena.tweens.add({ targets: t, y: y - 40, alpha: 0, delay: 250 * tempi.ritmo, duration: 700 * tempi.ritmo });
}

async function mostraBottino(
  scena: Phaser.Scene,
  aggiungi: <T extends Phaser.GameObjects.GameObject>(o: T) => T,
  cx: number,
  y: number,
  dati: DatiBattaglia,
  tempi: Tempi,
): Promise<void> {
  const voci = dati.bottino;
  if (voci.length === 0) return;
  const larghezza = Math.min(190, Math.floor((LARGHEZZA_ARENA - 40) / voci.length) - 10);
  for (const [i, voce] of voci.entries()) {
    const x = cx + (i - (voci.length - 1) / 2) * (larghezza + 10);
    const fondo = aggiungi(
      scena.add
        .rectangle(x, y, larghezza, 48, numero(voce.reliquia ? PALETTE.gloriaChiaro : PALETTE.pergamena))
        .setStrokeStyle(voce.reliquia ? 3 : 2, voce.reliquia ? numero(PALETTE.gloria) : COLORE_BORDO),
    );
    const parti: Phaser.GameObjects.GameObject[] = [fondo];
    let xTesto = x;
    if (voce.icona && scena.textures.exists(voce.icona)) {
      parti.push(aggiungi(scena.add.image(x - larghezza / 2 + 22, y, voce.icona).setScale(2)));
      xTesto = x + 14;
    }
    parti.push(
      aggiungi(
        scena.add
          .text(xTesto, y, voce.testo, { ...stile(14), fontStyle: 'bold', align: 'center', wordWrap: { width: larghezza - 44 } })
          .setOrigin(0.5),
      ),
    );
    for (const p of parti) (p as unknown as Phaser.GameObjects.Components.Transform).setScale?.(0.2);
    const icona = parti[1] instanceof Phaser.GameObjects.Image ? parti[1] : null;
    await tempi.tween({
      targets: parti,
      scale: (bersaglio: Phaser.GameObjects.GameObject) => (bersaglio === icona ? 2 : 1),
      duration: 220,
      ease: 'Back.easeOut',
    });
    if (voce.effetto) void giocaEffetto(scena, voce.effetto, x, y - 34, voce.effetto === 'apertura_reliquia' ? 3 : 2, PROFONDITA + 2);
    if (voce.reliquia) {
      // La carta della reliquia brilla.
      scena.tweens.add({ targets: fondo, alpha: 0.6, duration: 380, yoyo: true, repeat: -1 });
    }
    await tempi.attesa(160);
  }
}
