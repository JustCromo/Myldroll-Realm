/**
 * Prova "da utente" nel browser: avvia il server di sviluppo, apre il gioco in Chromium
 * senza finestra, compila il modulo, gioca una partita breve (1 umano + 3 bot) con
 * tastiera e clic, controlla la classifica e salva degli screenshot.
 * Fallisce se la pagina dà errori JavaScript.
 *
 * Uso: npm run prova:browser [-- cartella-screenshot]
 */
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const cartella = process.argv[2] ?? mkdtempSync(join(tmpdir(), 'myldroll-prova-'));
const server = await createServer({ server: { port: 0 }, logLevel: 'error' });
await server.listen();
const indirizzo = server.resolvedUrls?.local[0];
if (!indirizzo) throw new Error('server non avviato');

const browser = await chromium.launch();
const errori: string[] = [];
try {
  const pagina = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  pagina.on('pageerror', (e) => errori.push(`pageerror: ${e.message}`));
  pagina.on('console', (m) => m.type() === 'error' && errori.push(`console: ${m.text()}`));

  await pagina.goto(indirizzo);
  await pagina.fill('input[name="nome-1"]', 'Ivan');
  await pagina.selectOption('select[name="tipo-2"]', 'bot');
  await pagina.fill('input[name="turni"]', '3');
  await pagina.fill('input[name="seme"]', '42');
  await pagina.screenshot({ path: join(cartella, '1-modulo.png') });

  // Prova anche un errore del modulo: turni non validi.
  await pagina.fill('input[name="turni"]', '0');
  await pagina.click('button[type="submit"]');
  const testoErrore = await pagina.textContent('.errore');
  if (!testoErrore?.includes('turni')) throw new Error(`errore del modulo non mostrato: "${testoErrore}"`);
  await pagina.fill('input[name="turni"]', '3');
  await pagina.click('button[type="submit"]');

  await pagina.waitForFunction(() => (window as any).__myldroll?.scenaAttiva() === 'Partita');
  await pagina.waitForTimeout(400);
  await pagina.screenshot({ path: join(cartella, '2-inizio.png') });

  let tiriUmano = 0;
  let biviUmano = 0;
  let fotoBivio = false;
  const inizio = Date.now();
  while (Date.now() - inizio < 120_000) {
    const scena = await pagina.evaluate(() => (window as any).__myldroll.scenaAttiva());
    if (scena === 'Fine') break;
    const stato = await pagina.evaluate(() => (window as any).__myldroll.stato());
    const attivo = stato && stato.fase.tipo !== 'finita' ? stato.giocatori[stato.indiceGiocatore] : null;
    if (attivo?.tipo === 'umano' && stato.fase.tipo === 'attesaTiro') {
      await pagina.waitForTimeout(150);
      await pagina.keyboard.press('Space');
      await pagina.waitForTimeout(300);
      // Durante le animazioni il tasto viene ignorato (giusto così): conta solo i tiri accettati.
      const dopo = await pagina.evaluate(() => (window as any).__myldroll.stato());
      if (JSON.stringify(dopo) === JSON.stringify(stato)) continue;
      tiriUmano++;
      if (tiriUmano === 1) await pagina.screenshot({ path: join(cartella, '3-dopo-tiro.png') });
    } else if (attivo?.tipo === 'umano' && stato.fase.tipo === 'sceltaBivio') {
      await pagina.waitForTimeout(300);
      if (!fotoBivio) {
        await pagina.screenshot({ path: join(cartella, '4-bivio.png') });
        fotoBivio = true;
      }
      // Bottone "Strada B" nel pannello (coordinate della scena 1280x720).
      const prima = stato.giocatori[stato.indiceGiocatore].posizione;
      await pagina.mouse.click(1090 + 60, 490);
      biviUmano++;
      await pagina.waitForTimeout(300);
      const dopo = await pagina.evaluate(() => (window as any).__myldroll.stato());
      if (dopo.fase.tipo === 'sceltaBivio' && dopo.giocatori[dopo.indiceGiocatore].posizione === prima) {
        throw new Error('il clic su "Strada B" non ha avuto effetto');
      }
    } else {
      await pagina.waitForTimeout(150);
    }
  }

  await pagina.waitForFunction(() => (window as any).__myldroll.scenaAttiva() === 'Fine', null, { timeout: 5000 });
  await pagina.waitForTimeout(300);
  await pagina.screenshot({ path: join(cartella, '5-classifica.png') });
  const finale = await pagina.evaluate(() => (window as any).__myldroll.stato());
  if (finale.fase.tipo !== 'finita') throw new Error('la partita non risulta finita');
  if (finale.semeIniziale !== 42) throw new Error(`seme iniziale sbagliato: ${finale.semeIniziale}`);
  if (tiriUmano !== 3) throw new Error(`l'umano doveva tirare 3 volte, ha tirato ${tiriUmano} volte`);

  // Nuova partita: torna al modulo.
  await pagina.mouse.click(640, 580);
  await pagina.waitForSelector('#impostazioni:not([hidden])');

  if (errori.length > 0) throw new Error(`errori nella pagina:\n${errori.join('\n')}`);
  console.log(`OK: partita giocata nel browser (${tiriUmano} tiri dell'umano, ${biviUmano} bivi scelti col clic).`);
  console.log(`Screenshot in ${cartella}`);
} finally {
  await browser.close();
  await server.close();
}
