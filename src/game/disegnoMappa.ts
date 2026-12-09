import * as Phaser from 'phaser';
import { AREE } from '../engine/tipi.ts';
import { DECORAZIONI, disegnaMondo, STRUTTURE, type DisegnoMondo, type Pixel } from '../mapgen/disegno.ts';
import type { MappaGenerata } from '../mapgen/index.ts';
import type { ZonaReame } from '../engine/tipi.ts';
import { trasformaZone } from './zoneReame.ts';
import { urlDecorazione, urlStruttura, urlTerreno } from './risorse.ts';

const chiaveTerreno = (area: string, v: number) => `terreno-${area}_${v}`;
const chiaveSprite = (nome: string) => `mondo-${nome}`;

/** Carica le immagini che servono al disegno della mappa (terreni, decorazioni, strutture). */
export function caricaImmaginiMondo(scena: Phaser.Scene): void {
  for (const a of AREE) {
    for (const v of [0, 1, 2]) {
      if (!scena.textures.exists(chiaveTerreno(a, v))) scena.load.image(chiaveTerreno(a, v), urlTerreno(a, v));
    }
  }
  for (const n of DECORAZIONI) if (!scena.textures.exists(chiaveSprite(n))) scena.load.image(chiaveSprite(n), urlDecorazione(n));
  for (const n of STRUTTURE) if (!scena.textures.exists(chiaveSprite(n))) scena.load.image(chiaveSprite(n), urlStruttura(n));
}

function pixelDi(scena: Phaser.Scene, chiave: string): Pixel {
  const img = scena.textures.get(chiave).getSourceImage() as CanvasImageSource & { width: number; height: number };
  const tela = document.createElement('canvas');
  tela.width = img.width;
  tela.height = img.height;
  const ctx = tela.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  return { larghezza: img.width, altezza: img.height, dati: ctx.getImageData(0, 0, img.width, img.height).data };
}

/**
 * Disegna la mappa in una texture `chiave` (terreno, acqua, sentieri, decorazioni e strutture).
 * Restituisce il disegno, che dice anche dove sta il Nido.
 */
export function creaTextureMondo(scena: Phaser.Scene, gen: MappaGenerata, chiave: string): DisegnoMondo {
  const terreni = new Map<string, Pixel>();
  const disegno = disegnaMondo(gen, (area, v) => {
    const k = chiaveTerreno(area, v);
    if (!terreni.has(k)) terreni.set(k, pixelDi(scena, k));
    return terreni.get(k)!;
  });
  if (scena.textures.exists(chiave)) scena.textures.remove(chiave);
  const texture = scena.textures.createCanvas(chiave, disegno.larghezza, disegno.altezza);
  if (!texture) throw new Error('texture della mappa non creata');
  const ctx = texture.getContext();
  ctx.putImageData(new ImageData(new Uint8ClampedArray(disegno.pixel), disegno.larghezza, disegno.altezza), 0, 0);
  ctx.imageSmoothingEnabled = false;
  for (const s of disegno.sprite) {
    ctx.drawImage(scena.textures.get(chiaveSprite(s.nome)).getSourceImage() as CanvasImageSource, s.x, s.y);
  }
  texture.refresh();
  texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
  return disegno;
}

/** Trasforma la texture del mondo nelle zone del Drago del Reame (vedi zoneReame.ts). */
export function trasformaTextureMondo(scena: Phaser.Scene, chiave: string, zone: readonly ZonaReame[], drago: string, seme: number): void {
  const texture = scena.textures.get(chiave) as Phaser.Textures.CanvasTexture;
  if (!(texture instanceof Phaser.Textures.CanvasTexture)) return;
  const ctx = texture.getContext();
  const immagine = ctx.getImageData(0, 0, texture.width, texture.height);
  trasformaZone(immagine.data, texture.width, texture.height, zone, drago, seme);
  ctx.putImageData(immagine, 0, 0);
  texture.refresh();
}
