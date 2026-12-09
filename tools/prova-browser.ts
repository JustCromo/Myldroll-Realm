/**
 * Prova "da utente" nel browser: avvia il server di sviluppo, apre il gioco in Chromium
 * senza finestra, compila la schermata iniziale, gioca una partita breve (1 umano + 3 bot) con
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
  /** Bottoni visibili della scena attiva, con nome, testo e posizione (aggancio di sviluppo). */
  const bottoni = (): Promise<{ nome: string; testo: string; x: number; y: number; attivo: boolean }[]> =>
    pagina.evaluate(() => (window as any).__myldroll.bottoni());
  /** Clicca il bottone col nome (o il testo) dato: deve esserci ed essere attivo. */
  const clicca = async (nome: string) => {
    const tutti = await bottoni();
    const b = tutti.find((x) => x.nome === nome) ?? tutti.find((x) => x.testo === nome);
    if (!b) throw new Error(`bottone "${nome}" non trovato tra: ${tutti.map((x) => x.nome).join(', ')}`);
    if (!b.attivo) throw new Error(`bottone "${nome}" spento`);
    await pagina.mouse.click(b.x, b.y);
  };
  await pagina.waitForFunction(() => (window as any).__myldroll?.scenaAttiva() === 'Inizio');
  await pagina.waitForTimeout(300);
  await pagina.fill('input[name="nome-1"]', 'Ivan');
  await pagina.fill('input[name="turni"]', String(turni));
  await pagina.fill('input[name="seme"]', seme);
  // Animazioni veloci per la prova lunga (la velocità normale si guarda a parte).
  const velocita = { lenta: 'Lenta', normale: 'Normale', veloce: 'Veloce' }[process.env.VELOCITA ?? 'veloce'] ?? 'Veloce';
  await clicca(velocita);
  // I bottoni Giocatore/Bot: il posto 2 diventa Giocatore e torna Bot (resta 1 umano + 3 bot).
  const tipi = (await bottoni()).filter((b) => b.testo === 'Giocatore');
  await pagina.mouse.click(tipi[1]!.x, tipi[1]!.y);
  await pagina.mouse.click(tipi[1]!.x + 122, tipi[1]!.y);

  // Prova anche un errore: turni non validi, la schermata non va avanti.
  await pagina.fill('input[name="turni"]', '0');
  await pagina.keyboard.press('Enter');
  await pagina.waitForTimeout(300);
  await pagina.screenshot({ path: join(cartella, '1-inizio-errore.png') });
  if ((await pagina.evaluate(() => (window as any).__myldroll.scenaAttiva())) !== 'Inizio') throw new Error('turni non validi accettati');
  await pagina.fill('input[name="turni"]', String(turni));
  await pagina.screenshot({ path: join(cartella, '1-inizio.png') });
  await clicca('Avanti: scelta degli avatar');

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
  const foto = new Set<string>();
  const scatta = async (nome: string) => {
    foto.add(nome);
    await pagina.screenshot({ path: join(cartella, `${foto.size + 2}-${nome}.png`) });
  };
  /** Clicca e controlla che lo stato sia cambiato (cioè che il bottone abbia funzionato). */
  const cliccaEControlla = async (nome: string, prima: unknown) => {
    await clicca(nome);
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
        await clicca('zoomMeno');
        await clicca('zoomMeno');
        await pagina.waitForTimeout(500);
        await scatta('reame');
        const zone = await pagina.evaluate(() => (window as any).__myldroll.stato().reame.zone.length);
        if (zone < 1) throw new Error('il Reame non ha zone');
        await clicca('zoomPiu');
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
        // Zaino dal bottone della barra, primo oggetto selezionato.
        await clicca('zaino');
        await pagina.waitForTimeout(200);
        await pagina.mouse.click(379, 251);
        await pagina.waitForTimeout(200);
        await scatta('zaino');
        await clicca('chiudi');
        await pagina.waitForTimeout(200);
      }
      await cliccaEControlla(`oggetto-${oggetto}`, stato);
      oggettiUmano++;
    } else if (attivo?.tipo === 'umano' && stato.fase.tipo === 'sceltaAggiusto') {
      await pagina.waitForTimeout(250);
      if (aggiustiUmano === 0) {
        await scatta('aggiusto');
        await cliccaEControlla('aggiusto+1', stato);
        aggiustiUmano++;
      } else {
        await pagina.keyboard.press('Enter');
        await pagina.waitForTimeout(100);
      }
    } else if (attivo?.tipo === 'umano' && stato.fase.tipo === 'sceltaCreatura') {
      await pagina.waitForTimeout(300);
      if (!foto.has('creatura')) await scatta('creatura');
      // Bottone "Combatti" nella finestra della creatura.
      await cliccaEControlla('Combatti', stato);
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
      await cliccaEControlla('prendi-0', stato);
      reliquieUmano++;
    } else if (attivo?.tipo === 'umano' && stato.fase.tipo === 'sceltaStatistica') {
      await cliccaEControlla('Fortuna +1', stato);
    } else if (attivo?.tipo === 'umano' && stato.fase.tipo === 'negozio') {
      await pagina.waitForTimeout(300);
      if (!foto.has('negozio')) await scatta('negozio');
      const prezzi = Object.fromEntries(stato.contenuti.usabili.map((u: any) => [u.id, u.prezzo]));
      const i = stato.fase.offerte.findIndex(
        (id: string) => !stato.fase.comprati.includes(id) && prezzi[id] <= attivo.monete && id !== 'fulmine',
      );
      if (i >= 0 && stato.fase.comprati.length === 0 && attivo.usabili.length < 3) {
        await cliccaEControlla(`compra-${i}`, stato);
        acquistiUmano++;
      } else {
        await cliccaEControlla('esci', stato);
      }
    } else if (attivo?.tipo === 'umano' && stato.fase.tipo === 'attesaTiro') {
      if (tiriUmano === 0) {
        // Scheda del giocatore: clic sulla sua scheda a sinistra, foto, pagina Zaino, foto, chiusura con la ×.
        await pagina.mouse.click(150, 50);
        await pagina.waitForTimeout(200);
        await pagina.screenshot({ path: join(cartella, '2c-scheda.png') });
        await clicca('Zaino');
        await pagina.waitForTimeout(200);
        await pagina.screenshot({ path: join(cartella, '2d-zaino-vuoto.png') });
        await clicca('chiudi');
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
      await cliccaEControlla('Strada B', stato);
      biviUmano++;
    } else if (attivo?.tipo === 'umano' && stato.fase.tipo === 'sceltaEvento') {
      await pagina.waitForTimeout(300);
      if (!foto.has('evento')) await scatta('evento');
      // Bottone della scelta rischiosa nella finestra dell'evento.
      await cliccaEControlla('rischiosa', stato);
      eventiUmano++;
    } else if (attivo?.tipo === 'umano' && stato.fase.tipo === 'sceltaPortale') {
      await pagina.waitForTimeout(300);
      if (!foto.has('portale')) await scatta('portale');
      await cliccaEControlla('portaleUsa', stato);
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

  // Nuova partita: torna alla schermata iniziale.
  await clicca('Nuova partita');
  await pagina.waitForFunction(() => (window as any).__myldroll?.scenaAttiva() === 'Inizio', null, { timeout: 10000 });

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
