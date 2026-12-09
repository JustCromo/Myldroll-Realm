/**
 * Caricamento di tutta la grafica del gioco (in `preload`) e creazione delle animazioni (in `create`).
 * Le scene lo condividono: le texture già caricate non si ricaricano.
 */
import * as Phaser from 'phaser';
import datiCreature from '../assets/creature/creature.json' with { type: 'json' };
import datiDraghi from '../assets/draghi/draghi.json' with { type: 'json' };
import datiEffetti from '../assets/effetti/effetti.json' with { type: 'json' };
import type { Contenuti } from '../engine/tipi.ts';
import { AREE } from '../engine/tipi.ts';
import { ANIMAZIONI, chiaveAnimazione, fotogrammi } from './avatar.ts';
import {
  ANIMAZIONI_CREATURA,
  ANIMAZIONI_DRAGO,
  caricaEffetti,
  caricaFogliCreature,
  caricaFogliDraghi,
  chiaveAnimCreatura,
  chiaveAnimDrago,
  chiaveCreatura,
  chiaveDrago,
  chiaveEffetto,
  chiavePresagio,
  chiaveReliquia,
  chiaveTitolo,
  EFFETTI,
  fotogrammiRiga,
  type DatiCreature,
  type DatiDraghi,
  type DatiEffetti,
} from './fogli.ts';
import { AVATAR, CASELLE_DISEGNATE, urlAvatar, urlCasella, urlIcona, urlOggetto, urlPacchetto, urlStruttura } from './risorse.ts';

/** Icone dell'interfaccia (assets/ui), oltre a d12 e moneta. */
export const ICONE_UI = ['d12', 'moneta', 'forza', 'fortuna', 'astuzia', 'aggiusto', 'reliquia', 'zaino', 'scheda', 'presagio', 'titolo'] as const;
/** Segni del Drago del Reame sulle caselle (assets/reame). */
export const SEGNI_REAME = ['marea', 'frana', 'rigoglio', 'oro', 'ombra'] as const;
/** Cornici 9-slice (assets/ui), angoli di 5 px. */
export const CORNICI = ['cornice_pannello', 'bottone_normale', 'bottone_sopra', 'bottone_spento'] as const;
export const ANGOLO_CORNICE = 5;

let fogli: { creature: DatiCreature; draghi: DatiDraghi; effetti: DatiEffetti } | null = null;

/** Fogli animati controllati una volta sola, rispetto ai contenuti del gioco. */
export function datiFogli(contenuti: Contenuti) {
  fogli ??= {
    creature: caricaFogliCreature(datiCreature, contenuti.creature.map((c) => c.id)),
    draghi: caricaFogliDraghi(datiDraghi, contenuti.draghi.map((d) => d.id)),
    effetti: caricaEffetti(datiEffetti),
  };
  return fogli;
}

function immagine(scena: Phaser.Scene, chiave: string, url: string | null): void {
  if (url && !scena.textures.exists(chiave)) scena.load.image(chiave, url);
}

function foglio(scena: Phaser.Scene, chiave: string, url: string | null, frameWidth: number, frameHeight: number): void {
  if (url && !scena.textures.exists(chiave)) scena.load.spritesheet(chiave, url, { frameWidth, frameHeight });
}

/** Da chiamare in `preload`. */
export function caricaGrafica(scena: Phaser.Scene, contenuti: Contenuti): void {
  const f = datiFogli(contenuti);
  for (const a of AVATAR.avatars) foglio(scena, `avatar-${a}`, urlAvatar(a), AVATAR.frameWidth, AVATAR.frameHeight);
  for (const tipo of CASELLE_DISEGNATE) immagine(scena, `casella-${tipo}`, urlCasella(tipo));
  for (const nome of ['nido', 'nido_acceso']) immagine(scena, `struttura-${nome}`, urlStruttura(nome));
  for (const nome of [...ICONE_UI, ...CORNICI]) immagine(scena, `icona-${nome}`, urlIcona(nome));
  for (const u of [...contenuti.usabili, { id: 'gloria' }]) immagine(scena, `oggetto-${u.id}`, urlOggetto(u.id));
  for (const r of contenuti.reliquie) immagine(scena, chiaveReliquia(r.id), urlPacchetto('reliquie', r.id));
  for (const p of contenuti.presagi) immagine(scena, chiavePresagio(p.id), urlPacchetto('presagi', p.id));
  for (const t of contenuti.titoli) immagine(scena, chiaveTitolo(t.id), urlPacchetto('titoli', t.id));
  for (const a of AREE) immagine(scena, `arena-${a}`, urlPacchetto('arena', a));
  for (const r of SEGNI_REAME) immagine(scena, `reame-${r}`, urlPacchetto('reame', r));
  for (const c of contenuti.creature) {
    foglio(scena, chiaveCreatura(c.id), urlPacchetto('creature', c.id), f.creature.frameWidth, f.creature.frameHeight);
  }
  for (const d of contenuti.draghi) foglio(scena, chiaveDrago(d.id), urlPacchetto('draghi', d.id), f.draghi.frameWidth, f.draghi.frameHeight);
  for (const e of EFFETTI) {
    const m = f.effetti[e];
    foglio(scena, chiaveEffetto(e), urlPacchetto('effetti', e), m.frameWidth, m.frameHeight);
  }
}

/** Da chiamare in `create`: pixel nitidi e animazioni di avatar, creature, draghi ed effetti. */
export function preparaGrafica(scena: Phaser.Scene, contenuti: Contenuti): void {
  const f = datiFogli(contenuti);
  for (const chiave of scena.textures.getTextureKeys()) {
    if (/^(avatar|casella|icona|oggetto|struttura|reliquia|presagio|titolo|arena|creatura|drago|effetto|reame)-/.test(chiave)) {
      scena.textures.get(chiave).setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
  }
  const crea = (chiave: string, texture: string, frames: number[], fps: number, loop: boolean) => {
    if (scena.anims.exists(chiave) || !scena.textures.exists(texture)) return;
    scena.anims.create({ key: chiave, frames: scena.anims.generateFrameNumbers(texture, { frames }), frameRate: fps, repeat: loop ? -1 : 0 });
  };
  for (const a of AVATAR.avatars) {
    for (const anim of ANIMAZIONI) {
      const d = AVATAR.animations[anim];
      crea(chiaveAnimazione(a, anim), `avatar-${a}`, fotogrammi(AVATAR, anim), d.fps, d.loop);
    }
  }
  for (const c of contenuti.creature) {
    for (const anim of ANIMAZIONI_CREATURA) {
      const d = f.creature.animations[anim];
      crea(chiaveAnimCreatura(c.id, anim), chiaveCreatura(c.id), fotogrammiRiga(f.creature.columns, d), d.fps, d.loop);
    }
  }
  for (const dr of contenuti.draghi) {
    for (const anim of ANIMAZIONI_DRAGO) {
      const d = f.draghi.animations[anim];
      crea(chiaveAnimDrago(dr.id, anim), chiaveDrago(dr.id), fotogrammiRiga(f.draghi.columns, d), d.fps, d.loop);
    }
  }
  for (const e of EFFETTI) {
    const m = f.effetti[e];
    if (m.frames > 1) crea(chiaveEffetto(e), chiaveEffetto(e), fotogrammiRiga(m.frames, { row: 0, frames: m.frames }), m.fps, m.loop);
  }
}

/** Effetto animato che si gioca una volta e sparisce. */
export function giocaEffetto(
  scena: Phaser.Scene,
  effetto: (typeof EFFETTI)[number],
  x: number,
  y: number,
  scala = 1,
  profondita = 40,
): Promise<void> {
  return new Promise((fatto) => {
    if (!scena.anims.exists(chiaveEffetto(effetto))) return fatto();
    const s = scena.add.sprite(x, y, chiaveEffetto(effetto), 0).setScale(scala).setDepth(profondita);
    s.play(chiaveEffetto(effetto));
    s.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      s.destroy();
      fatto();
    });
  });
}

/** Cornice 9-slice (pannello o bottone) grande quanto serve, coi pixel ingranditi ×2. */
export function cornice(
  scena: Phaser.Scene,
  x: number,
  y: number,
  larghezza: number,
  altezza: number,
  tipo: (typeof CORNICI)[number] = 'cornice_pannello',
): Phaser.GameObjects.NineSlice {
  const a = ANGOLO_CORNICE;
  return scena.add.nineslice(x, y, `icona-${tipo}`, undefined, larghezza / 2, altezza / 2, a, a, a, a).setScale(2);
}
