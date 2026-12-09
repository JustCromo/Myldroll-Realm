/**
 * Anteprima delle zone del Drago del Reame: apre il gioco, per ogni drago trasforma 3 zone della mappa
 * e salva uno screenshot. Solo in sviluppo (usa l'aggancio __myldroll.provaZoneReame).
 *
 * Uso: node tools/anteprima-reame.ts cartella [seme]
 */
import { join } from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const cartella = process.argv[2] ?? '.';
const seme = process.argv[3] ?? '42';
const server = await createServer({ server: { port: 0 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
try {
  const pagina = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await pagina.goto(server.resolvedUrls!.local[0]!);
  await pagina.fill('input[name="seme"]', seme);
  await pagina.click('button[type="submit"]');
  await pagina.waitForFunction(() => (window as any).__myldroll?.scenaAttiva() === 'SceltaAvatar');
  await pagina.waitForTimeout(300);
  for (let i = 0; i < 4; i++) {
    await pagina.mouse.click(265 + i * 250, 250);
    await pagina.waitForTimeout(150);
  }
  await pagina.waitForFunction(() => (window as any).__myldroll?.scenaAttiva() === 'Partita', null, { timeout: 15000 });
  await pagina.waitForTimeout(500);
  await pagina.keyboard.press('Enter'); // chiude la finestra d'inizio
  for (const drago of ['fuoco', 'marea', 'tempesta', 'pietra', 'gelo', 'bosco', 'oro', 'ombra']) {
    await pagina.evaluate((d) => (window as any).__myldroll.provaZoneReame(d), drago);
    await pagina.waitForTimeout(300);
    await pagina.screenshot({ path: join(cartella, `reame-${drago}.png`), clip: { x: 0, y: 0, width: 900, height: 720 } });
  }
} finally {
  await browser.close();
  await server.close();
}
