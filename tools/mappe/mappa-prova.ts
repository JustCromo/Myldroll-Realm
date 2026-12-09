/**
 * Genera src/data/mappa-prova.json: anello di 30 caselle diviso nelle 5 aree, con un bivio,
 * una scorciatoia a Leva e due portali. Serve ai test del motore: il gioco usa la mappa generata (src/mapgen).
 * Uso: node tools/mappe/mappa-prova.ts > src/data/mappa-prova.json
 */
type Casella = {
  id: string;
  tipo: string;
  area: string;
  successivi: string[];
  x: number;
  y: number;
  portale?: { destinazione: string; prezzo: number };
  leva?: string;
};

const N = 30;
const AREE = ['bosco', 'paludi', 'gole', 'cascate', 'rovine'];
const tipi: Record<number, string> = {
  0: 'via', 1: 'fortuna', 2: 'normale', 3: 'evento', 4: 'sfortuna', 5: 'negozio',
  6: 'creatura', 7: 'evento', 8: 'bivio', 9: 'sfortuna', 10: 'evento', 11: 'portale',
  12: 'creatura', 13: 'santuario', 14: 'leva', 15: 'fortuna', 16: 'evento', 17: 'sfortuna',
  18: 'creatura', 19: 'portale', 20: 'santuario', 21: 'evento', 22: 'fortuna', 23: 'sfortuna',
  24: 'santuario', 25: 'evento', 26: 'creatura', 27: 'sfortuna', 28: 'fortuna', 29: 'evento',
};
const id = (i: number) => (i % N === 0 ? 'via' : `c${i % N}`);
const pos = (i: number) => ({
  x: Math.round(500 + 400 * Math.cos((2 * Math.PI * i) / N)),
  y: Math.round(450 + 280 * Math.sin((2 * Math.PI * i) / N)),
});

const caselle: Casella[] = [];
for (let i = 0; i < N; i++) {
  const c: Casella = { id: id(i), tipo: tipi[i]!, area: AREE[Math.floor(i / 6)]!, successivi: [id(i + 1)], ...pos(i) };
  if (i === 8) c.successivi = ['c9', 'r1'];
  if (i === 11) c.portale = { destinazione: 'c16', prezzo: 2 };
  if (i === 19) c.portale = { destinazione: 'c26', prezzo: 0 };
  if (i === 14) c.leva = 'ponteCascate';
  caselle.push(c);
}

/** Caselle su una curva verso l'interno tra due caselle dell'anello. */
function ramo(prefisso: string, da: number, a: number, tipiRamo: string[], area: string, uscita: string) {
  const p0 = pos(da);
  const p1 = pos(a);
  tipiRamo.forEach((tipo, k) => {
    const t = (k + 1) / (tipiRamo.length + 1);
    const verso = { x: 500 - (p0.x + p1.x) / 2, y: 450 - (p0.y + p1.y) / 2 };
    const piega = 0.45 * Math.sin(Math.PI * t);
    caselle.push({
      id: `${prefisso}${k + 1}`,
      tipo,
      area,
      successivi: [k === tipiRamo.length - 1 ? uscita : `${prefisso}${k + 2}`],
      x: Math.round(p0.x + (p1.x - p0.x) * t + verso.x * piega),
      y: Math.round(p0.y + (p1.y - p0.y) * t + verso.y * piega),
    });
  });
}
ramo('r', 8, 13, ['normale', 'fortuna', 'creatura'], 'paludi', 'c13');
ramo('k', 18, 22, ['fortuna'], 'cascate', 'c22');

const mappa = {
  versione: 1,
  partenza: 'via',
  caselle,
  scorciatoie: [{ id: 'ponteCascate', da: 'c18', verso: 'k1' }],
};
process.stdout.write(JSON.stringify(mappa, null, 2) + '\n');
