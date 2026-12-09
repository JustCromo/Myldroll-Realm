/**
 * Demo da terminale: fa giocare una partita completa ai bot e stampa il riassunto.
 * Uso: npm run demo -- [seme] [turni]
 */
import { readFileSync } from 'node:fs';
import { caricaMappa } from '../../src/data/schemi.ts';
import { applicaAzione, nuovaPartita } from '../../src/engine/partita.ts';
import { azioneBotSemplice } from '../../src/bots/semplice.ts';

const seme = Number(process.argv[2] ?? 42);
const turni = Number(process.argv[3] ?? 30);
const mappa = caricaMappa(JSON.parse(readFileSync(new URL('../../src/data/mappa-prova.json', import.meta.url), 'utf8')));

let stato = nuovaPartita(
  {
    mappa,
    turniTotali: turni,
    giocatori: [
      { nome: 'Anna', tipo: 'bot' },
      { nome: 'Bruno', tipo: 'bot' },
      { nome: 'Carla', tipo: 'bot' },
    ],
  },
  seme,
);

const percorse = new Map<string, number>();
const tiri: number[] = [];
let bivi = 0;
let azioni = 0;
while (stato.fase.tipo !== 'finita') {
  const azione = azioneBotSemplice(stato);
  if (!azione) throw new Error('il bot non sa cosa fare');
  const esito = applicaAzione(stato, azione);
  if (!esito.ok) throw new Error(`azione rifiutata: ${esito.errore}`);
  for (const e of esito.eventi) {
    if (e.tipo === 'dadoTirato') tiri.push(e.valore);
    if (e.tipo === 'passo') percorse.set(e.giocatore, (percorse.get(e.giocatore) ?? 0) + 1);
    if (e.tipo === 'bivioRaggiunto') bivi++;
  }
  stato = esito.stato;
  azioni++;
}

const media = tiri.reduce((a, b) => a + b, 0) / tiri.length;
console.log(`Seme ${seme}, ${turni} turni, ${azioni} azioni, ${bivi} bivi incontrati`);
console.log(`Tiri d12: ${tiri.length}, media ${media.toFixed(2)} (attesa 6,50)`);
for (const g of stato.giocatori) {
  console.log(`  ${g.nome.padEnd(6)} caselle percorse: ${percorse.get(g.id) ?? 0}, ora su "${g.posizione}"`);
}
