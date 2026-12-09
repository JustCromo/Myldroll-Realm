/**
 * Screenshot rapidi delle schermate (inizio, avatar, partita) per controllare l'interfaccia.
 * Uso: node tools/anteprima-ui.ts cartella [seme]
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
  pagina.on('pageerror', (e) => console.error(`pageerror: ${e.message}`));
  pagina.on('console', (m) => m.type() === 'error' && console.error(`console: ${m.text()}`));
  await pagina.goto(server.resolvedUrls!.local[0]!);
  await pagina.waitForFunction(() => (window as any).__myldroll?.scenaAttiva() === 'Inizio');
  await pagina.waitForTimeout(500);
  await pagina.fill('input[name="nome-1"]', 'Ivan');
  await pagina.fill('input[name="seme"]', seme);
  await pagina.screenshot({ path: join(cartella, '1-inizio.png') });
  await pagina.keyboard.press('Enter');
  await pagina.waitForTimeout(800);
  await pagina.screenshot({ path: join(cartella, '1b-dopo-invio.png') });
  console.log('scena:', await pagina.evaluate(() => (window as any).__myldroll?.scenaAttiva()));
  await pagina.waitForFunction(() => (window as any).__myldroll?.scenaAttiva() === 'SceltaAvatar');
  await pagina.waitForTimeout(500);
  await pagina.screenshot({ path: join(cartella, '2-avatar.png') });
  const carta = (i: number) => ({ x: 640 - 1.5 * 250 + (i % 4) * 250, y: 250 + Math.floor(i / 4) * 214 });
  await pagina.mouse.click(carta(0).x, carta(0).y);
  await pagina.waitForFunction(() => (window as any).__myldroll?.scenaAttiva() === 'Partita', null, { timeout: 15000 });
  await pagina.waitForTimeout(800);
  await pagina.screenshot({ path: join(cartella, '3-come-si-gioca.png') });
  await pagina.keyboard.press('Enter');
  await pagina.waitForTimeout(800);
  await pagina.screenshot({ path: join(cartella, '4-partita.png') });
  for (const tipo of ['negozio', 'creatura', 'reliquie', 'statistica', 'battaglia']) {
    await pagina.evaluate((t) => (window as any).__myldroll.provaFinestra(t), tipo);
    await pagina.waitForTimeout(tipo === 'battaglia' ? 1500 : 400);
    await pagina.screenshot({ path: join(cartella, `f-${tipo}.png`) });
  }
  await pagina.waitForTimeout(4000);
  for (let i = 0; i < 0; i++) {
    if (await pagina.evaluate(() => (window as any).__myldroll.prontaPerUmano())) {
      const fase = await pagina.evaluate(() => (window as any).__myldroll.stato().fase.tipo);
      if (fase !== 'attesaTiro') break;
      await pagina.keyboard.press('Space');
    }
    await pagina.waitForTimeout(500);
  }
  await pagina.screenshot({ path: join(cartella, '5-dopo.png') });
} finally {
  await browser.close();
  await server.close();
}
