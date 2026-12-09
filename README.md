# Myldroll Realms

Gioco da tavolo digitale in stile party game, costruito sul gioco dell'oca con dinamiche roguelike: percorso ad anello in 5 aree, d12, draghi, reliquie, eventi. Si gioca in 2-4 sullo stesso schermo; vince chi ha più Gloria dopo 30 turni.

> Stato: **tappa 9 di 10**: partita giocabile nel browser, 1-4 giocatori umani a turno sullo stesso schermo e bot negli altri posti. Funzionano Via, Fortuna/Sfortuna, Eventi, Leve, Portali, l'economia (Negozi, 11 usabili, aggiusti di Astuzia), creature (25, con scontro animato) e reliquie (38), i draghi (8, 3 per partita, sfide per tutti e Drago del Reame), i Presagi, i titoli bonus e la rimonta. Ogni giocatore ha scheda e zaino. La **mappa è generata dal seme**: 5 aree, rilievo, lago, fiumi, 320-360 caselle. Ora c'è la **grafica definitiva** del pacchetto pixel e ci sono i **suoni**. Manca il bilanciamento (tappa 10).
>
> Grafica: pixel art con la palette **Pergamena calda**, tutta dal pacchetto pixel: avatar animati, creature animate (fermo, attacco, colpita, sconfitta) in un'arena per area, draghi animati (volo, posato sul nido, ruggito), icone di reliquie, Presagi, titoli e statistiche, effetti (colpo, monete, Gloria, teletrasporto, portali e Santuari accesi, nido, vento, ghiaccio, brace), cornici e bottoni 9-slice. Suoni sintetizzati in stile chiptune (nessun file audio), con il bottone **Suoni: sì/no**.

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

1. Nella schermata iniziale scegli per ogni posto **Giocatore** o **Bot** e il nome, poi i turni, se vuoi il seme e la velocità delle **animazioni** (lente, normali, veloci); Invio per andare avanti. Poi si scelgono gli **avatar a turno**, nell'ordine dei posti: un avatar già preso non si può scegliere; i bot scelgono da soli.
2. Lo schermo è la mappa. A sinistra le **schede dei giocatori** (Gloria, Monete, statistiche, oggetti; chi gioca è dorata), in alto il **turno**, a destra il riquadro **In corso** (draghi con sfida e tacche di ognuno, Reame, Presagio, titoli, prossimo drago), in basso la **barra delle azioni** (chi gioca e cosa deve fare, il dado, gli oggetti, Zaino e Scheda) e a sinistra il **diario**. Passando col mouse su caselle, icone e bottoni compare cosa sono.
   Prima di tirare puoi usare **un oggetto** cliccando il suo posto nella barra: un dado speciale si tira al posto del d12; Trappola, Scambio, Portale tascabile e Fulmine hanno effetto subito; lo Scudo si attiva da solo sulla prossima Sfortuna.
3. La **mappa** si sposta da sola sulla pedina di turno. Puoi trascinarla col mouse, ingrandirla con la rotella o coi bottoni − e + in alto a destra; il bottone a mirino torna sulla pedina di turno, quello con l'altoparlante accende o spegne i suoni (si ricorda nel browser), **?** rivede come si gioca.
4. Clicca il **dado** dorato (o Spazio/Invio). Se hai **aggiusti di Astuzia** scegli se correggere il tiro di ±1 (o ±2): sulla mappa vedi dove arriveresti. Spazio/Invio parte senza aggiusti. Gli aggiusti si ricaricano passando dal Via.
5. Passando su un **Negozio** ti fermi (se hai Monete e posto per un oggetto): compri quello che vuoi tra 3 offerte e poi riparti con i passi rimasti.
6. Ai bivi clicca sulla casella evidenziata o sul bottone **Strada A / B** sopra la barra.
7. Sulle **Creature** vedi quanto serve (d12 + Forza e reliquie), la probabilità di vincere, il premio e la penalità: combatti o paga per scappare. Lo scontro si vede in una piccola arena (tiro, colpo, bottino). Battendole a volte trovi una **reliquia**: ne scegli 1 fra 3 (con 5 reliquie scegli quale lasciare).
8. Ai turni 6, 14 e 22 arriva un **drago**: resta **3 turni** e poi vola via. La sua sfida parte per tutti: contano i tiri di movimento di quei 3 turni, con qualsiasi dado (anche quelli speciali, per strategia). Se riesci: +5 Gloria e +1 a una statistica. Se in quei 3 turni ti fermi anche su uno dei suoi **Santuari** accesi, prendi pure una sua reliquia (1 fra 2). Il terzo drago è il **Drago del Reame** e cambia la mappa per sempre (brace, maree, vento, frane, ghiaccio, bosco, oro o ombra).
9. **Scheda** e **Zaino** (bottoni a destra nella barra, o clic sulla scheda di un giocatore): statistiche spiegate, imprese, titoli in palio; nello zaino i posti di oggetti e reliquie con cosa fanno, e "Usa" quando tocca a te.
10. A inizio partita vedi il **Presagio** (una regola speciale, es. Luna piena: creature più forti ma premi doppi) e i 2 **titoli** in palio: a fine partita danno +5 Gloria a chi ne ha di più (a pari merito, a tutti).
11. **Rimonta**: chi è ultimo in Gloria prende 1 Moneta in più sulle Fortune e ha +1 sui tiri di Sfortuna. Mai Gloria, così perdere apposta non conviene.
12. Sugli **Eventi** scegli tra la strada sicura e quella rischiosa (tiro di d12, a volte più una statistica).
13. Sui **Portali** decidi se pagare e usarli; sulle **Leve** apri una scorciatoia per tutti.
14. A fine partita vedi la classifica e il seme, per rigiocare la stessa partita.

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
  mapgen/   generatore della mappa (mondo, sentieri, caselle, controlli, disegno senza DOM)
  data/     contenuti in JSON (mappa di prova per i test, regole, tabelle, eventi, usabili, negozi, creature, reliquie, draghi, presagi, titoli) e schemi di controllo
  i18n/     testi per l'interfaccia (it.json)
  assets/   immagini pixel: avatar, creature e draghi (spritesheet + JSON), effetti (effetti.json), arene, reliquie, Presagi, titoli, caselle, usabili, icone e cornici, font pixel, terreni e strutture della mappa
  bots/     strategie dei bot
  game/     scene Phaser (inizio, scelta degli avatar, partita, fine), interfaccia (hud, riquadro In corso, suggerimenti), caricamento della grafica, testi e font, suoni, layout e regia
tests/      test del motore e dei dati
tools/sim/  demo e, più avanti, simulatore per il bilanciamento
tools/mappe/ generatore della mappa di prova
tools/pixel/ script Python che generano gli asset pixel (vedi il README della cartella)
```

## Come funziona il motore

- `nuovaPartita(config, seme)` crea lo stato iniziale.
- `applicaAzione(stato, azione)` restituisce `{ ok: true, stato, eventi }` oppure `{ ok: false, errore }`. Lo stato ricevuto non viene mai modificato.
- Azioni disponibili: `tira` (col d12 o con un dado speciale), `muovi` (aggiusto), `usaUsabile`, `compra`, `esciNegozio`, `affrontaCreatura`, `scegliReliquia`, `scegliBivio`, `scegliEvento`, `scegliPortale`, `ritira`, `scegliStatistica`. Un solo usabile per turno.
- I numeri da bilanciare (bonus del Via, Monete della Leva, massimo usabili…) stanno in `src/data/regole.json`; tabelle Fortuna/Sfortuna, eventi, usabili, assortimento dei negozi (`negozi.json`, pesi per area), creature, reliquie, draghi (`draghi.json`: sfida e trasformazione del Reame), Presagi (`presagi.json`: modificatori) e titoli (`titoli.json`: cosa misurano) nei rispettivi JSON. Rimonta e Gloria dei titoli stanno in `regole.json`. Si controllano tutti al caricamento con `caricaContenuti`.
- Le caselle raggiunte con un movimento "di effetto" (avanti/indietro, portale) non si attivano: niente reazioni a catena.
- `classifica(stato)` ordina per Gloria; a pari merito si condivide il posto.
- Tutto il caso passa da un generatore con seme salvato nello stato: con lo stesso seme la partita si ripete identica.
- Le mappe si caricano con `caricaMappa(json)`, che controlla formato, collegamenti, bivi e che ogni casella sia raggiungibile e riporti al Via.
- La mappa di gioco la crea `generaMappa(seme)` (`src/mapgen/`), porting di `tools/pixel/mapgen.py`: aree organiche, altezza a terrazze, lago, stagni e fiumi; sentieri con A* (anello, scorciatoia a Leva, 2 bivi per area); caselle una ogni 21 px. `controllaMappa` fa i controlli di `check_map.py` (niente incroci né caselle sovrapposte, tutto raggiungibile, si torna sempre al Via); se un seme non li passa si prova il successivo. Stesso seme, stessa mappa.

## Licenza

MIT, vedi [LICENSE](LICENSE).

I font in `src/assets/font/` (Jersey 10 e Silkscreen) sono sotto SIL Open Font License 1.1: il testo della licenza è accanto ai file (`OFL-*.txt`).
