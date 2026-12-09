/**
 * Prova "da utente" nel browser: avvia il server di sviluppo, apre il gioco in Chromium
 * senza finestra, compila il modulo, gioca una partita breve (1 umano + 3 bot) con
 * tastiera e clic (tiro, bivi, eventi, portali), controlla la classifica e salva degli screenshot.
 * Fallisce se la pagina dà errori JavaScript.
 *
 * Uso: npm run prova:browser [-- cartella-screenshot [seme]]
 */
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const turni = 8;
const seme = process.argv[3] ?? '42';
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
  await pagina.fill('input[name="turni"]', String(turni));
  await pagina.fill('input[name="seme"]', seme);
  await pagina.screenshot({ path: join(cartella, '1-modulo.png') });

  // Prova anche un errore del modulo: turni non validi.
  await pagina.fill('input[name="turni"]', '0');
  await pagina.click('button[type="submit"]');
  const testoErrore = await pagina.textContent('.errore');
  if (!testoErrore?.includes('turni')) throw new Error(`errore del modulo non mostrato: "${testoErrore}"`);
  await pagina.fill('input[name="turni"]', String(turni));
  await pagina.click('button[type="submit"]');

  await pagina.waitForFunction(() => (window as any).__myldroll?.scenaAttiva() === 'Partita');
  await pagina.waitForTimeout(400);
  await pagina.screenshot({ path: join(cartella, '2-inizio.png') });

  let tiriUmano = 0;
  let biviUmano = 0;
  let eventiUmano = 0;
  let portaliUmano = 0;
  const foto = new Set<string>();
  const scatta = async (nome: string) => {
    foto.add(nome);
    await pagina.screenshot({ path: join(cartella, `${foto.size + 2}-${nome}.png`) });
  };
  /** Clicca e controlla che lo stato sia cambiato (cioè che il bottone abbia funzionato). */
  const cliccaEControlla = async (x: number, y: number, prima: unknown, nome: string) => {
    await pagina.mouse.click(x, y);
    await pagina.waitForTimeout(100);
    const dopo = await pagina.evaluate(() => (window as any).__myldroll.stato());
    if (JSON.stringify(dopo) === JSON.stringify(prima)) throw new Error(`il clic su "${nome}" non ha avuto effetto`);
  };
  const inizio = Date.now();
  while (Date.now() - inizio < 300_000) {
    const scena = await pagina.evaluate(() => (window as any).__myldroll.scenaAttiva());
    if (scena === 'Fine') break;
    // Si gioca solo quando le animazioni sono finite e tocca a un umano, come farebbe una persona.
    const pronta = await pagina.evaluate(() => (window as any).__myldroll.prontaPerUmano());
    if (!pronta) {
      await pagina.waitForTimeout(150);
      continue;
    }
    const stato = await pagina.evaluate(() => (window as any).__myldroll.stato());
    const attivo = stato && stato.fase.tipo !== 'finita' ? stato.giocatori[stato.indiceGiocatore] : null;
    if (attivo?.tipo === 'umano' && stato.fase.tipo === 'attesaTiro') {
      await pagina.keyboard.press('Space');
      await pagina.waitForTimeout(100);
      const dopo = await pagina.evaluate(() => (window as any).__myldroll.stato());
      if (JSON.stringify(dopo) === JSON.stringify(stato)) throw new Error('il tasto Spazio non ha tirato il dado');
      tiriUmano++;
      if (tiriUmano === 1) await pagina.screenshot({ path: join(cartella, '2b-dopo-tiro.png') });
    } else if (attivo?.tipo === 'umano' && stato.fase.tipo === 'sceltaBivio') {
      await pagina.waitForTimeout(300);
      if (!foto.has('bivio')) await scatta('bivio');
      // Bottone "Strada B" nel pannello (coordinate della scena 1280x720).
      await cliccaEControlla(1150, 446, stato, 'Strada B');
      biviUmano++;
    } else if (attivo?.tipo === 'umano' && stato.fase.tipo === 'sceltaEvento') {
      await pagina.waitForTimeout(300);
      if (!foto.has('evento')) await scatta('evento');
      // Bottone della scelta rischiosa nella finestra dell'evento.
      await cliccaEControlla(450, 450, stato, 'scelta rischiosa');
      eventiUmano++;
    } else if (attivo?.tipo === 'umano' && stato.fase.tipo === 'sceltaPortale') {
      await pagina.waitForTimeout(300);
      if (!foto.has('portale')) await scatta('portale');
      await cliccaEControlla(1005, 446, stato, 'usa il portale');
      portaliUmano++;
    } else {
      await pagina.waitForTimeout(150);
    }
  }

  await pagina.waitForFunction(() => (window as any).__myldroll.scenaAttiva() === 'Fine', null, { timeout: 5000 });
  await pagina.waitForTimeout(300);
  await pagina.screenshot({ path: join(cartella, '9-classifica.png') });
  const finale = await pagina.evaluate(() => (window as any).__myldroll.stato());
  if (finale.fase.tipo !== 'finita') throw new Error('la partita non risulta finita');
  if (finale.semeIniziale !== Number(seme)) throw new Error(`seme iniziale sbagliato: ${finale.semeIniziale}`);
  if (tiriUmano < 1 || tiriUmano > turni) throw new Error(`numero di tiri dell'umano strano: ${tiriUmano}`);

  // Nuova partita: torna al modulo.
  await pagina.mouse.click(640, 655);
  await pagina.waitForSelector('#impostazioni:not([hidden])');

  if (errori.length > 0) throw new Error(`errori nella pagina:\n${errori.join('\n')}`);
  console.log(
    `OK: partita giocata nel browser (${tiriUmano} tiri dell'umano, bivi ${biviUmano}, eventi ${eventiUmano}, ` +
      `portali ${portaliUmano} scelti col clic). Gloria finale: ${finale.giocatori.map((g: any) => g.gloria).join(', ')}.`,
  );
  console.log(`Screenshot in ${cartella}`);
} finally {
  await browser.close();
  await server.close();
}
