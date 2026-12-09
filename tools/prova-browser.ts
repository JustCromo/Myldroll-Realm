/**
 * Prova "da utente" nel browser: avvia il server di sviluppo, apre il gioco in Chromium
 * senza finestra, compila il modulo, gioca una partita breve (1 umano + 3 bot) con
 * tastiera e clic (tiro, aggiusti, oggetti, negozio, bivi, eventi, portali), controlla la classifica e salva degli screenshot.
 * Fallisce se la pagina dà errori JavaScript.
 *
 * Uso: npm run prova:browser [-- cartella-screenshot [seme]]
 */
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const turni = 12;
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
  // Gli errori si scrivono anche subito: se la prova si blocca prima della fine si vede perché.
  const errore = (testo: string) => {
    errori.push(testo);
    console.error(testo);
  };
  pagina.on('pageerror', (e) => errore(`pageerror: ${e.message}\n${e.stack ?? ''}`));
  pagina.on('console', (m) => m.type() === 'error' && errore(`console: ${m.text()}`));

  await pagina.goto(indirizzo);
  await pagina.fill('input[name="nome-1"]', 'Ivan');
  await pagina.selectOption('select[name="tipo-2"]', 'bot');
  await pagina.fill('input[name="turni"]', String(turni));
  await pagina.fill('input[name="seme"]', seme);
  // Animazioni veloci per la prova lunga (la velocità normale si guarda a parte).
  await pagina.selectOption('select[name="velocita"]', process.env.VELOCITA ?? 'veloce');
  await pagina.screenshot({ path: join(cartella, '1-modulo.png') });

  // Prova anche un errore del modulo: turni non validi.
  await pagina.fill('input[name="turni"]', '0');
  await pagina.click('button[type="submit"]');
  const testoErrore = await pagina.textContent('.errore');
  if (!testoErrore?.includes('turni')) throw new Error(`errore del modulo non mostrato: "${testoErrore}"`);
  await pagina.fill('input[name="turni"]', String(turni));
  await pagina.click('button[type="submit"]');

  // Scelta degli avatar a turno: tocca a Ivan (posto 1), poi ai tre bot.
  await pagina.waitForFunction(() => (window as any).__myldroll?.scenaAttiva() === 'SceltaAvatar');
  await pagina.waitForTimeout(400);
  await pagina.screenshot({ path: join(cartella, '1b-scelta-avatar.png') });
  const cartaAvatar = (i: number) => ({ x: 640 - 1.5 * 250 + (i % 4) * 250, y: 250 + Math.floor(i / 4) * 214 });
  await pagina.mouse.click(cartaAvatar(1).x, cartaAvatar(1).y);
  // Un secondo clic mentre sceglie un bot non deve contare.
  await pagina.mouse.click(cartaAvatar(2).x, cartaAvatar(2).y);
  await pagina.waitForTimeout(1000);
  await pagina.screenshot({ path: join(cartella, '1c-scelta-avatar-bot.png') });
  await pagina.waitForFunction(() => (window as any).__myldroll?.scenaAttiva() === 'Partita', null, { timeout: 15000 });
  const avatarScelti: string[] = await pagina.evaluate(() => (window as any).__myldroll.stato().giocatori.map((g: any) => g.avatar));
  if (new Set(avatarScelti).size !== 4) throw new Error(`avatar ripetuti: ${avatarScelti.join(', ')}`);
  if (avatarScelti[0] !== 'slime') throw new Error(`Ivan doveva avere slime, ha ${avatarScelti[0]}`);
  console.log(`avatar scelti: ${avatarScelti.join(', ')}`);
  await pagina.waitForTimeout(400);
  await pagina.screenshot({ path: join(cartella, '2-inizio.png') });
  // Finestra d'inizio con Presagio e titoli: finché è aperta non si gioca.
  if (await pagina.evaluate(() => (window as any).__myldroll.prontaPerUmano())) throw new Error('la finestra d\'inizio non ferma la partita');
  await pagina.keyboard.press('Enter');
  await pagina.waitForTimeout(300);

  let tiriUmano = 0;
  let biviUmano = 0;
  let eventiUmano = 0;
  let portaliUmano = 0;
  let aggiustiUmano = 0;
  let acquistiUmano = 0;
  let oggettiUmano = 0;
  let creatureUmano = 0;
  let reliquieUmano = 0;
  let draghiVisti = 0;
  /** Centro del bottone i-esimo di una fila di n nel pannello (come in scenaPartita). */
  const xFila = (i: number, n: number, larghezza: number) => 1090 + (i - (n - 1) / 2) * (larghezza + 6);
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
  while (Date.now() - inizio < 540_000) {
    const scena = await pagina.evaluate(() => (window as any).__myldroll.scenaAttiva());
    if (scena === 'Fine') break;
    // Foto quando compare un drago (mentre vola) e dopo la trasformazione del Reame.
    const draghi = await pagina.evaluate(() => (window as any).__myldroll.stato()?.draghi.filter((d: any) => d.comparso).length ?? 0);
    if (draghi > draghiVisti) {
      draghiVisti = draghi;
      await pagina.waitForTimeout(500);
      await scatta(`drago-${draghi}`);
      await pagina.waitForTimeout(1800);
      await scatta(`drago-${draghi}-sfida`);
      if (draghi === 3) {
        // A trasformazione finita, vista intera per vedere le zone del Reame, poi si torna allo zoom di prima.
        await pagina.waitForFunction(() => (window as any).__myldroll.stato()?.reame !== null, null, { timeout: 20000 });
        await pagina.waitForTimeout(6000);
        await pagina.mouse.click(26, 24);
        await pagina.mouse.click(26, 24);
        await pagina.waitForTimeout(500);
        await scatta('reame');
        const zone = await pagina.evaluate(() => (window as any).__myldroll.stato().reame.zone.length);
        if (zone < 1) throw new Error('il Reame non ha zone');
        await pagina.mouse.click(64, 24);
        await pagina.waitForTimeout(300);
      }
    }
    // Si gioca solo quando le animazioni sono finite e tocca a un umano, come farebbe una persona.
    const pronta = await pagina.evaluate(() => (window as any).__myldroll.prontaPerUmano());
    if (!pronta) {
      await pagina.waitForTimeout(150);
      continue;
    }
    const stato = await pagina.evaluate(() => (window as any).__myldroll.stato());
    const attivo = stato && stato.fase.tipo !== 'finita' ? stato.giocatori[stato.indiceGiocatore] : null;
    // Prima del tiro: usa un oggetto (dado o trappola) se ne ha uno, cliccando il suo bottone.
    const oggetto = attivo?.usabili?.findIndex((u: string) => /^d\d|dadoDoppio|trappola/.test(u)) ?? -1;
    if (attivo?.tipo === 'umano' && stato.fase.tipo === 'attesaTiro' && oggetto >= 0 && !stato.usabileUsato) {
      await pagina.waitForTimeout(300);
      if (!foto.has('oggetti')) {
        await scatta('oggetti');
        // Zaino dal bottone del pannello, primo oggetto selezionato.
        await pagina.mouse.click(952, 345);
        await pagina.waitForTimeout(200);
        await pagina.mouse.click(189, 251);
        await pagina.waitForTimeout(200);
        await scatta('zaino');
        await pagina.mouse.click(744, 86);
        await pagina.waitForTimeout(200);
      }
      await cliccaEControlla(xFila(oggetto, attivo.usabili.length, 116) + 10, 472, stato, `oggetto ${attivo.usabili[oggetto]}`);
      oggettiUmano++;
    } else if (attivo?.tipo === 'umano' && stato.fase.tipo === 'sceltaAggiusto') {
      await pagina.waitForTimeout(250);
      if (aggiustiUmano === 0) {
        await scatta('aggiusto');
        // Bottone "+1": l'ultimo della fila (-1, 0, +1 oppure 0, +1 se il tiro è 1).
        const n = (stato.fase.valore > 1 ? 3 : 2) + (stato.fase.ritiro ? 1 : 0);
        const i = stato.fase.ritiro ? n - 2 : n - 1;
        await cliccaEControlla(xFila(i, n, Math.floor(370 / n) - 6), 472, stato, '+1');
        aggiustiUmano++;
      } else {
        await pagina.keyboard.press('Enter');
        await pagina.waitForTimeout(100);
      }
    } else if (attivo?.tipo === 'umano' && stato.fase.tipo === 'sceltaCreatura') {
      await pagina.waitForTimeout(300);
      if (!foto.has('creatura')) await scatta('creatura');
      // Bottone "Combatti" nella finestra della creatura.
      await cliccaEControlla(320, 500, stato, 'Combatti');
      if (creatureUmano === 0) {
        await pagina.waitForTimeout(900);
        await scatta('battaglia');
        await pagina.waitForTimeout(1100);
        await scatta('battaglia-esito');
      }
      creatureUmano++;
    } else if (attivo?.tipo === 'umano' && stato.fase.tipo === 'sceltaReliquia') {
      await pagina.waitForTimeout(300);
      if (!foto.has('reliquia')) await scatta('reliquia');
      // "Prendi" sulla prima carta.
      const carte = stato.fase.opzioni.length;
      await cliccaEControlla(450 - ((carte - 1) / 2) * 190, 452, stato, 'Prendi reliquia');
      reliquieUmano++;
    } else if (attivo?.tipo === 'umano' && stato.fase.tipo === 'sceltaStatistica') {
      await cliccaEControlla(450, 380, stato, 'Fortuna +1');
    } else if (attivo?.tipo === 'umano' && stato.fase.tipo === 'negozio') {
      await pagina.waitForTimeout(300);
      if (!foto.has('negozio')) await scatta('negozio');
      const prezzi = Object.fromEntries(stato.contenuti.usabili.map((u: any) => [u.id, u.prezzo]));
      const i = stato.fase.offerte.findIndex(
        (id: string) => !stato.fase.comprati.includes(id) && prezzi[id] <= attivo.monete && id !== 'fulmine',
      );
      if (i >= 0 && stato.fase.comprati.length === 0 && attivo.usabili.length < 3) {
        await cliccaEControlla(450 + (i - (stato.fase.offerte.length - 1) / 2) * 190, 452, stato, 'Compra');
        acquistiUmano++;
      } else {
        await cliccaEControlla(450, 520, stato, 'Riparti');
      }
    } else if (attivo?.tipo === 'umano' && stato.fase.tipo === 'attesaTiro') {
      if (tiriUmano === 0) {
        // Scheda del giocatore: clic sulla sua riga, foto, pagina Zaino, foto, chiusura con la ×.
        await pagina.mouse.click(1090, 90);
        await pagina.waitForTimeout(200);
        await pagina.screenshot({ path: join(cartella, '2c-scheda.png') });
        await pagina.mouse.click(682, 158);
        await pagina.waitForTimeout(200);
        await pagina.screenshot({ path: join(cartella, '2d-zaino-vuoto.png') });
        await pagina.mouse.click(744, 86);
        await pagina.waitForTimeout(150);
        if (!(await pagina.evaluate(() => (window as any).__myldroll.prontaPerUmano()))) throw new Error('la scheda non si chiude');
      }
      await pagina.keyboard.press('Space');
      await pagina.waitForTimeout(100);
      if (tiriUmano === 0) await pagina.screenshot({ path: join(cartella, '2a-dado-che-gira.png') });
      const dopo = await pagina.evaluate(() => (window as any).__myldroll.stato());
      if (JSON.stringify(dopo) === JSON.stringify(stato)) throw new Error('il tasto Spazio non ha tirato il dado');
      tiriUmano++;
      if (tiriUmano === 1) await pagina.screenshot({ path: join(cartella, '2b-dopo-tiro.png') });
    } else if (attivo?.tipo === 'umano' && stato.fase.tipo === 'sceltaBivio') {
      await pagina.waitForTimeout(300);
      if (!foto.has('bivio')) await scatta('bivio');
      // Bottone "Strada B" nel pannello (coordinate della scena 1280x720).
      await cliccaEControlla(1150, 472, stato, 'Strada B');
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
      await cliccaEControlla(1005, 472, stato, 'usa il portale');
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
  if (finale.draghi.filter((d: any) => d.comparso).length !== 3) throw new Error('non sono comparsi tutti e 3 i draghi');
  if (tiriUmano < 1 || tiriUmano > turni) throw new Error(`numero di tiri dell'umano strano: ${tiriUmano}`);

  // Nuova partita: torna al modulo.
  await pagina.mouse.click(640, 655);
  await pagina.waitForSelector('#impostazioni:not([hidden])');

  if (errori.length > 0) throw new Error(`errori nella pagina:\n${errori.join('\n')}`);
  console.log(
    `OK: partita giocata nel browser (${tiriUmano} tiri dell'umano, bivi ${biviUmano}, eventi ${eventiUmano}, ` +
      `portali ${portaliUmano}, aggiusti ${aggiustiUmano}, acquisti ${acquistiUmano}, oggetti usati ${oggettiUmano}, creature ${creatureUmano}, reliquie ${reliquieUmano}, sfide riuscite ${finale.giocatori.filter((g: any) => g.tipo === 'umano').map((g: any) => g.sfideCompletate.length).join('+')}). Gloria finale: ${finale.giocatori.map((g: any) => g.gloria).join(', ')}.`,
  );
  console.log(`Screenshot in ${cartella}`);
} finally {
  await browser.close();
  await server.close();
}
