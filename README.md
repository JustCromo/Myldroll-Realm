# Myldroll Realms

Gioco da tavolo digitale in stile party game, costruito sul gioco dell'oca con dinamiche roguelike: percorso ad anello in 5 aree, d12, draghi, reliquie, eventi. Si gioca in 2-4 sullo stesso schermo; vince chi ha più Gloria dopo 30 turni.

> Stato: **tappa 1 di 10** — c'è il motore di gioco (turni, d12, movimento, bivi) con i test. La grafica arriva nella tappa 2.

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

## Tecnologie

- **TypeScript**: tutto il gioco.
- **Vite**: server di sviluppo e build.
- **Vitest**: test.
- **Zod**: controllo dei file dati e delle azioni.
- **Phaser** (dalla tappa 2): grafica 2D.

## Struttura

```
src/
  engine/   regole pure, senza grafica: stato, azioni, dadi, generatore con seme
  data/     contenuti in JSON (per ora la mappa di prova) e schemi di controllo
  i18n/     testi per l'interfaccia (it.json)
  bots/     strategie dei bot
  game/     scene Phaser (dalla tappa 2)
tests/      test del motore e dei dati
tools/sim/  demo e, più avanti, simulatore per il bilanciamento
```

## Come funziona il motore

- `nuovaPartita(config, seme)` crea lo stato iniziale.
- `applicaAzione(stato, azione)` restituisce `{ ok: true, stato, eventi }` oppure `{ ok: false, errore }`. Lo stato ricevuto non viene mai modificato.
- Azioni disponibili: `tira` (d12) e `scegliBivio`.
- Tutto il caso passa da un generatore con seme salvato nello stato: con lo stesso seme la partita si ripete identica.
- Le mappe si caricano con `caricaMappa(json)`, che controlla formato, collegamenti, bivi e che ogni casella sia raggiungibile e riporti al Via.

## Licenza

MIT, vedi [LICENSE](LICENSE).
