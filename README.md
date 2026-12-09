# Myldroll Realms

Gioco da tavolo digitale in stile party game, costruito sul gioco dell'oca con dinamiche roguelike: percorso ad anello in 5 aree, d12, draghi, reliquie, eventi. Si gioca in 2-4 sullo stesso schermo; vince chi ha più Gloria dopo 30 turni.

> Stato: **tappa 7 di 10**: partita giocabile nel browser, 1-4 giocatori umani a turno sullo stesso schermo e bot negli altri posti. Funzionano Via, Fortuna/Sfortuna, Eventi, Leve, Portali, l'economia (Negozi, 11 usabili, aggiusti di Astuzia), creature (25, con scontro animato) e reliquie (38), i draghi (8, 3 per partita, sfide sui Santuari e Drago del Reame) e ora i **Presagi** (8, uno per partita), i **titoli bonus** (2 su 8 in palio) e la **rimonta** per chi è indietro. Ogni giocatore ha **scheda** e **zaino**. Mancano la mappa generata e la grafica definitiva.
>
> Grafica: pixel art con la palette **Pergamena calda**. Avatar animati (fermo, cammina, felice, triste), tutte le caselle e le icone degli usabili disegnate. La mappa è ancora quella di prova: terreni, decorazioni e strutture del pacchetto pixel arrivano con la mappa generata (tappa 8).

## Requisiti

- Node.js 22.18 o più recente (la demo usa i file `.ts` direttamente con Node)

## Comandi

| Comando | Cosa fa |
|---|---|
| `npm install` | Installa le dipendenze |
| `npm run dev` | Avvia il gioco nel browser in modalità sviluppo |
| `npm test` | Esegue i test automatici (Vitest) |
| `npm run typecheck` | Controlla i tipi TypeScript |
| `npm run build` | Prepara la versione finale in `dist/` |
| `npm run demo -- [seme] [turni]` | Fa giocare una partita ai bot nel terminale |
| `npm run prova:browser` | Gioca una partita breve nel browser (Chromium senza finestra) e salva degli screenshot |

Per `prova:browser` serve una volta `npx playwright install chromium-headless-shell`.

## Come si gioca (per ora)

1. Nel modulo scegli per ogni posto **Giocatore** o **Bot**, il nome e l'**avatar** (sempre diversi tra i posti), poi i turni, se vuoi il seme e la **velocità delle animazioni** (lenta, normale, veloce).
2. Prima di tirare puoi usare **un oggetto** dai bottoni sotto il dado: un dado speciale si tira al posto del d12; Trappola, Scambio, Portale tascabile e Fulmine hanno effetto subito; lo Scudo si attiva da solo sulla prossima Sfortuna.
3. Premi **Tira il dado** (o Spazio/Invio). Se hai **aggiusti di Astuzia** scegli se correggere il tiro di ±1 (o ±2): sulla mappa vedi dove arriveresti. Spazio/Invio parte senza aggiusti. Gli aggiusti si ricaricano passando dal Via.
4. Passando su un **Negozio** ti fermi (se hai Monete e posto per un oggetto): compri quello che vuoi tra 3 offerte e poi riparti con i passi rimasti.
5. Ai bivi clicca sulla casella evidenziata o sul bottone **Strada A / B**.
6. Sulle **Creature** vedi quanto serve (d12 + Forza e reliquie), la probabilità di vincere, il premio e la penalità: combatti o paga per scappare. Lo scontro si vede in una piccola arena (tiro, colpo, bottino). Battendole a volte trovi una **reliquia**: ne scegli 1 fra 3 (con 5 reliquie scegli quale lasciare).
7. Ai turni 6, 14 e 22 compare un **drago** e accende alcuni Santuari. Fermati esattamente su uno acceso per iniziare la sfida: contano i prossimi 3 tiri di movimento col d12. Se riesci: +5 Gloria, +1 a una statistica e una reliquia del drago. Il terzo drago è il **Drago del Reame** e cambia la mappa fino alla fine (brace, maree, vento, frane, ghiaccio, bosco, oro o ombra).
8. **Scheda** e **Zaino** (bottoni accanto al dado, o clic su un giocatore): statistiche spiegate, imprese, titoli in palio; nello zaino i posti di oggetti e reliquie con cosa fanno, e "Usa" quando tocca a te.
9. A inizio partita vedi il **Presagio** (una regola speciale, es. Luna piena: creature più forti ma premi doppi) e i 2 **titoli** in palio: a fine partita danno +5 Gloria a chi ne ha di più (a pari merito, a tutti).
10. **Rimonta**: chi è ultimo in Gloria prende 1 Moneta in più sulle Fortune e ha +1 sui tiri di Sfortuna. Mai Gloria, così perdere apposta non conviene.
11. Sugli **Eventi** scegli tra la strada sicura e quella rischiosa (tiro di d12, a volte più una statistica).
12. Sui **Portali** decidi se pagare e usarli; sulle **Leve** apri una scorciatoia per tutti.
13. A fine partita vedi la classifica e il seme, per rigiocare la stessa partita.

## Tecnologie

- **TypeScript**: tutto il gioco.
- **Vite**: server di sviluppo e build.
- **Vitest**: test.
- **Zod**: controllo dei file dati e delle azioni.
- **Phaser**: grafica 2D (scene, animazioni, input).
- **Playwright**: prova automatica nel browser.

## Struttura

```
src/
  engine/   regole pure, senza grafica: stato, azioni, dadi, generatore con seme
  data/     contenuti in JSON (mappa di prova, regole, tabelle, eventi, usabili, negozi, creature, reliquie, draghi, presagi, titoli) e schemi di controllo
  i18n/     testi per l'interfaccia (it.json)
  assets/   immagini pixel: avatar (spritesheet + avatars.json), caselle, usabili, icone, terreni e strutture della mappa
  bots/     strategie dei bot
  game/     modulo iniziale, scene Phaser (partita, fine), layout e regia
tests/      test del motore e dei dati
tools/sim/  demo e, più avanti, simulatore per il bilanciamento
tools/mappe/ generatore della mappa di prova
tools/pixel/ script Python che generano gli asset pixel (vedi il README della cartella)
```

## Come funziona il motore

- `nuovaPartita(config, seme)` crea lo stato iniziale.
- `applicaAzione(stato, azione)` restituisce `{ ok: true, stato, eventi }` oppure `{ ok: false, errore }`. Lo stato ricevuto non viene mai modificato.
- Azioni disponibili: `tira` (col d12 o con un dado speciale), `muovi` (aggiusto), `usaUsabile`, `compra`, `esciNegozio`, `affrontaCreatura`, `scegliReliquia`, `scegliBivio`, `scegliEvento`, `scegliPortale`. Un solo usabile per turno.
- I numeri da bilanciare (bonus del Via, Monete della Leva, massimo usabili…) stanno in `src/data/regole.json`; tabelle Fortuna/Sfortuna, eventi, usabili, assortimento dei negozi (`negozi.json`, pesi per area), creature, reliquie, draghi (`draghi.json`: sfida e trasformazione del Reame), Presagi (`presagi.json`: modificatori) e titoli (`titoli.json`: cosa misurano) nei rispettivi JSON. Rimonta e Gloria dei titoli stanno in `regole.json`. Si controllano tutti al caricamento con `caricaContenuti`.
- Le caselle raggiunte con un movimento "di effetto" (avanti/indietro, portale) non si attivano: niente reazioni a catena.
- `classifica(stato)` ordina per Gloria; a pari merito si condivide il posto.
- Tutto il caso passa da un generatore con seme salvato nello stato: con lo stesso seme la partita si ripete identica.
- Le mappe si caricano con `caricaMappa(json)`, che controlla formato, collegamenti, bivi e che ogni casella sia raggiungibile e riporti al Via.

## Licenza

MIT, vedi [LICENSE](LICENSE).
