/**
 * Disegno della mappa senza DOM: colori di ogni pixel (terreno, rilievo, acqua, sentieri) e
 * posizione di decorazioni e strutture. Porta in TypeScript `render` di tools/pixel/mapgen.py.
 * Le caselle non si disegnano qui: le mette la scena, che le colora e le anima.
 */
import { Generatore } from '../engine/casuale.ts';
import { AREE, type Area } from '../engine/tipi.ts';
import { fbm, rumore } from './rumore.ts';
import { traccia, type Punto } from './mondo.ts';
import { puntoAsciutto } from './sentieri.ts';
import type { MappaGenerata } from './index.ts';

type Rgb = readonly [number, number, number];

/** Colori della palette Pergamena calda usati per acqua e sentieri. */
const PAL = {
  p: [210, 176, 122],
  e: [138, 106, 66],
  o: [142, 87, 51],
  K: [74, 58, 42],
  B: [95, 163, 184],
  b: [62, 127, 150],
  C: [159, 208, 222],
} as const satisfies Record<string, Rgb>;

/** Pixel RGBA di un'immagine 16×16 (o più grande), riga per riga. */
export interface Pixel {
  larghezza: number;
  altezza: number;
  dati: Uint8ClampedArray | Uint8Array;
}

/** Decorazioni (16×16) e strutture (dimensioni diverse) da disegnare sopra il terreno. */
export const DECORAZIONI = ['albero', 'cespuglio', 'funghetto', 'canne', 'roccia', 'cristallo', 'colonna', 'runa'] as const;
export const STRUTTURE = ['montagna', 'montagnola', 'pino', 'casetta', 'casetta_blu', 'torre', 'mulino', 'tempio', 'arco', 'statua', 'cascata'] as const;
export type NomeSprite = (typeof DECORAZIONI)[number] | (typeof STRUTTURE)[number];

export interface Sprite {
  nome: NomeSprite;
  /** Angolo in alto a sinistra. */
  x: number;
  y: number;
}

export interface DisegnoMondo {
  larghezza: number;
  altezza: number;
  /** RGBA di ogni pixel (terreno, rilievo, acqua, sentieri). */
  pixel: Uint8ClampedArray;
  /** Da disegnare in quest'ordine (dall'alto in basso). */
  sprite: Sprite[];
  /** Dove sta il Nido del drago (centro, sull'asciutto). */
  nido: Punto;
}

/** Dimensione di ogni sprite (le strutture grandi sono 24 o 32 px). */
export const DIMENSIONE: Record<NomeSprite, number> = {
  albero: 16,
  cespuglio: 16,
  funghetto: 16,
  canne: 16,
  roccia: 16,
  cristallo: 16,
  colonna: 16,
  runa: 16,
  montagna: 24,
  montagnola: 16,
  pino: 16,
  casetta: 16,
  casetta_blu: 16,
  torre: 32,
  mulino: 32,
  tempio: 32,
  arco: 16,
  statua: 16,
  cascata: 24,
};

/**
 * Distanza (a passi di 4 vicini) dal pixel acceso più vicino della maschera.
 * dilata(m, r) = distanza <= r, come r passi di dilatazione a croce.
 */
function distanze(m: Uint8Array, W: number, H: number): Uint16Array {
  const MAX = 65535;
  const d = new Uint16Array(W * H);
  for (let i = 0; i < d.length; i++) d[i] = m[i] ? 0 : MAX;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (y > 0) d[i] = Math.min(d[i]!, d[i - W]! + 1);
      if (x > 0) d[i] = Math.min(d[i]!, d[i - 1]! + 1);
    }
  }
  for (let y = H - 1; y >= 0; y--) {
    for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x;
      if (y < H - 1) d[i] = Math.min(d[i]!, d[i + W]! + 1);
      if (x < W - 1) d[i] = Math.min(d[i]!, d[i + 1]! + 1);
    }
  }
  return d;
}

function negata(m: Uint8Array): Uint8Array {
  return m.map((v) => (v ? 0 : 1));
}

/**
 * Calcola il disegno. `terreni` dà i pixel di `<area>_<variante>` (3 varianti per area).
 * Il caso passa da un generatore suo (stesso seme = stesso disegno).
 */
export function disegnaMondo(gen: MappaGenerata, terreni: (area: Area, variante: number) => Pixel): DisegnoMondo {
  const m = gen.mondo;
  const W = m.larghezza;
  const H = m.altezza;
  const rng = new Generatore((gen.seme ^ 0x9e3779b9) >>> 0);
  const griglia = { larghezza: W, altezza: H };
  const px = new Uint8ClampedArray(W * H * 4);
  const metti = (i: number, c: Rgb) => {
    px[i * 4] = c[0];
    px[i * 4 + 1] = c[1];
    px[i * 4 + 2] = c[2];
  };
  const scurisci = (i: number, f: number) => {
    px[i * 4] = Math.floor(px[i * 4]! * f);
    px[i * 4 + 1] = Math.floor(px[i * 4 + 1]! * f);
    px[i * 4 + 2] = Math.floor(px[i * 4 + 2]! * f);
  };

  // Terreno: ogni area col suo disegno 16×16, in 3 varianti scelte a caso per quadretto.
  const tex = AREE.map((a) => [0, 1, 2].map((v) => terreni(a, v)));
  const qw = Math.ceil(W / 16);
  const varianti = AREE.map(() =>
    Uint8Array.from({ length: qw * Math.ceil(H / 16) }, () => {
      const r = rng.numero() * 9;
      return r < 5 ? 0 : r < 8 ? 1 : 2;
    }),
  );
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const a = m.regione[i]!;
      const t = tex[a]![varianti[a]![Math.floor(y / 16) * qw + Math.floor(x / 16)]!]!;
      const j = ((y % t.altezza) * t.larghezza + (x % t.larghezza)) * 4;
      // rilievo a terrazze: più chiaro in alto
      const f = 0.84 + 0.06 * m.livello[i]!;
      px[i * 4] = Math.min(255, Math.floor(t.dati[j]! * f));
      px[i * 4 + 1] = Math.min(255, Math.floor(t.dati[j + 1]! * f));
      px[i * 4 + 2] = Math.min(255, Math.floor(t.dati[j + 2]! * f));
      px[i * 4 + 3] = 255;
    }
  }
  // Bordo scuro sul lato sud di ogni gradino (2 pixel), poi i confini tra le aree.
  for (let y = 0; y < H - 1; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (m.livello[i]! > m.livello[i + W]!) {
        scurisci(i, 0.72);
        scurisci(i + W, 0.72);
      }
    }
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if ((y > 0 && m.regione[i] !== m.regione[i - W]) || (x > 0 && m.regione[i] !== m.regione[i - 1])) scurisci(i, 0.8);
    }
  }

  // Acqua: sponda chiara, bordo d'acqua basso, acqua profonda, qualche onda.
  const versoAcqua = distanze(m.acqua, W, H);
  const versoRiva = distanze(negata(m.acqua), W, H);
  const onde = rumore(rng, 5, griglia);
  for (let i = 0; i < W * H; i++) {
    if (!m.acqua[i]) {
      if (versoAcqua[i]! <= 2) metti(i, PAL.p);
      continue;
    }
    const riva = versoRiva[i]!; // erode(acqua, r) = riva > r
    metti(i, riva > 6 ? PAL.b : PAL.B);
    if (riva <= 2) metti(i, PAL.C);
    else if (riva > 4 && onde[i]! > 0.86) metti(i, PAL.C);
  }

  // Sentieri, ponti e passerelle.
  const sentiero = new Uint8Array(W * H);
  for (const linea of gen.rete.percorsi) traccia(sentiero, W, H, linea, 6);
  const versoSentiero = distanze(sentiero, W, H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const d = versoSentiero[i]!;
      if (d === 0) {
        const ponte = versoAcqua[i]! <= 1;
        metti(i, ponte ? ((x + y) % 4 === 0 ? PAL.e : PAL.o) : PAL.p);
      } else if (d === 1) {
        metti(i, versoAcqua[i]! <= 2 ? PAL.K : PAL.e);
      }
    }
  }

  // Decorazioni e strutture: non sui sentieri né sull'acqua, senza sovrapporsi.
  const bloccato = (i: number) => versoSentiero[i]! <= 12 || versoAcqua[i]! <= 3;
  const occupato = new Uint8Array(W * H);
  const pezzi: { base: number; s: Sprite }[] = [];
  const piazza = (nome: NomeSprite, x: number, y: number, lato: number, controlla = true): boolean => {
    const x0 = Math.trunc(x - lato / 2);
    const y0 = Math.trunc(y - lato);
    if (x0 < 0 || y0 < 0 || x0 + lato > W || y0 + lato > H) return false;
    const y1 = Math.max(0, y0 + Math.floor(lato / 2));
    if (controlla) {
      for (let yy = y1; yy < y0 + lato; yy++) {
        for (let xx = x0; xx < x0 + lato; xx++) if (bloccato(yy * W + xx) || occupato[yy * W + xx]) return false;
      }
    }
    for (let yy = y1; yy < y0 + lato; yy++) for (let xx = x0; xx < x0 + lato; xx++) occupato[yy * W + xx] = 1;
    pezzi.push({ base: y0 + lato, s: { nome, x: x0, y: y0 } });
    return true;
  };
  const caso = () => rng.numero();
  const intero = (a: number, b: number) => rng.intero(a, b);
  const scegli = <T>(l: readonly T[]) => l[intero(0, l.length - 1)]!;

  const bosco = fbm(rng, 48, griglia, 3);
  const vicinoStagno = distanze(m.stagni, W, H);
  for (let gy = 8; gy < H; gy += 10) {
    for (let gx = 8; gx < W; gx += 10) {
      const x = gx + intero(-4, 4);
      const y = gy + intero(-4, 4);
      if (x < 0 || x >= W || y < 0 || y >= H) continue;
      const i = y * W + x;
      if (bloccato(i)) continue;
      const area = AREE[m.regione[i]!]!;
      const lv = m.livello[i]!;
      const fo = bosco[i]!;
      if (area === 'gole' && lv >= 3) {
        if (caso() < 0.55) {
          const grande = lv === 4 || caso() < 0.4;
          piazza(grande ? 'montagna' : 'montagnola', x, y + 8, lv === 4 ? 24 : 16);
        }
      } else if (area === 'gole') {
        if (caso() < 0.1) piazza('roccia', x, y + 8, 16);
        else if (caso() < 0.06) piazza('pino', x, y + 8, 16);
      } else if (area === 'bosco') {
        if (fo > 0.55 && caso() < 0.75) piazza('albero', x, y + 8, 16);
        else if (caso() < 0.04) piazza('cespuglio', x, y + 8, 16);
        else if (caso() < 0.02) piazza('funghetto', x, y + 8, 16);
      } else if (area === 'paludi') {
        if (vicinoStagno[i]! <= 6 && caso() < 0.5) piazza('canne', x, y + 8, 16);
        else if (fo > 0.6 && caso() < 0.35) piazza('albero', x, y + 8, 16);
      } else if (area === 'cascate') {
        if (fo > 0.58 && caso() < 0.6) piazza('pino', x, y + 8, 16);
        else if (caso() < 0.05) piazza('cristallo', x, y + 8, 16);
      } else if (area === 'rovine') {
        if (fo < 0.42 && caso() < 0.22) piazza(scegli(['colonna', 'colonna', 'arco', 'statua', 'runa'] as const), x, y + 8, 16);
        else if (caso() < 0.02) piazza('colonna', x, y + 8, 16);
        else if (fo > 0.62 && caso() < 0.4) piazza('cespuglio', x, y + 8, 16);
      }
    }
  }

  // Strutture vicino ai sentieri della loro area.
  const nodi = gen.file.caselle;
  function* vicinoAlSentiero(area: Area, dist: number): Generator<Punto> {
    const candidati = nodi.filter((c) => c.area === area);
    for (let i = candidati.length - 1; i > 0; i--) {
      const j = intero(0, i);
      [candidati[i], candidati[j]] = [candidati[j]!, candidati[i]!];
    }
    for (const c of candidati) {
      for (let a = 0; a < 360; a += 30) {
        yield { x: Math.trunc(c.x + dist * Math.cos((a * Math.PI) / 180)), y: Math.trunc(c.y + dist * Math.sin((a * Math.PI) / 180)) };
      }
    }
  }
  const mettiVicino = (nome: NomeSprite, area: Area, quante = 1, dist = 34) => {
    const lato = DIMENSIONE[nome];
    let fatte = 0;
    for (const p of vicinoAlSentiero(area, dist)) {
      if (piazza(nome, p.x, p.y + Math.floor(lato / 2), lato) && ++fatte === quante) return;
    }
  };
  // un villaggio nel Bosco
  const dentro = (x: number, y: number) => Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x));
  const posizioniCase = [
    [-14, -8],
    [6, -12],
    [-8, 10],
    [14, 6],
    [0, 26],
  ] as const;
  for (const p of vicinoAlSentiero('bosco', 46)) {
    if (posizioniCase.every(([dx, dy]) => !bloccato(dentro(p.x + dx, p.y + dy)))) {
      posizioniCase.forEach(([dx, dy], i) => piazza(i % 2 === 0 ? 'casetta' : 'casetta_blu', p.x + dx, p.y + dy + 8, 16, false));
      piazza('statua', p.x + 22, p.y + 24, 16);
      break;
    }
  }
  mettiVicino('torre', 'gole', 1, 40);
  // il mulino sulla riva del lago
  const lagoVicino = distanze(m.lago, W, H);
  const anello: number[] = [];
  for (let i = 0; i < W * H; i++) if (lagoVicino[i]! > 14 && lagoVicino[i]! <= 22) anello.push(i);
  for (let k = 0; k < Math.min(400, anello.length); k++) {
    const j = intero(k, anello.length - 1);
    [anello[k], anello[j]] = [anello[j]!, anello[k]!];
    const i = anello[k]!;
    if (piazza('mulino', i % W, Math.floor(i / W) + 16, 32)) break;
  }
  mettiVicino('tempio', 'rovine', 1, 40);
  mettiVicino('arco', 'rovine', 2);
  mettiVicino('statua', 'rovine', 2);
  mettiVicino('statua', 'bosco', 1);
  // cascate sul bordo nord del lago
  for (const dx of [-40, 25]) {
    const col = Math.trunc(m.centroLago.x + dx);
    for (let y = 0; y < H; y++) {
      if (m.lago[y * W + col]) {
        pezzi.push({ base: y + 2, s: { nome: 'cascata', x: col - 12, y: y - 20 } });
        break;
      }
    }
  }
  pezzi.sort((a, b) => a.base - b.base);
  return { larghezza: W, altezza: H, pixel: px, sprite: pezzi.map((p) => p.s), nido: puntoAsciutto(m, { x: W / 2, y: H / 2 }) };
}
