# Asset pixel di Myldroll Realms

Palette: Pergamena calda. Stile: pixel art, avatar 32×32, caselle e icone 16×16.

## Cartelle
- `src/assets/avatars/` — uno spritesheet per avatar (`draghetto`, `slime`, `fungotto`, `gufetto`, `sassolino`, `goccia`, `micio`, `lucciolina`) più `avatars.json`
- `src/assets/tiles/` — caselle: normale, fortuna, sfortuna, evento, negozio, creatura, santuario
- `src/assets/ui/` — icone: moneta, d12
- `anteprime/` — immagini di controllo (non vanno nel gioco)
- `tools/pixel/` — gli script che generano tutto

## Spritesheet degli avatar
Ogni foglio è una griglia di fotogrammi 32×32. Ogni riga è uno stato:

| Riga | Stato | Fotogrammi | FPS | Ciclo |
|---|---|---|---|---|
| 0 | fermo (respira) | 2 | 2 | sì |
| 1 | cammina | 4 | 6 | sì |
| 2 | felice | 2 | 4 | no |
| 3 | triste | 2 | 2 | no |

I fotogrammi vuoti della riga sono trasparenti. `avatars.json` contiene gli stessi dati, così Phaser crea le animazioni leggendo il file invece di avere i numeri scritti nel codice.

In Phaser: caricare con `this.load.spritesheet(nome, file, { frameWidth: 32, frameHeight: 32 })`, disattivare lo smussamento (`pixelArt: true` nella configurazione del gioco) e ingrandire con numeri interi (×4, ×5, ×6) per tenere i pixel nitidi.

## Rigenerare
Serve Python 3 con Pillow.

```
cd tools/pixel
python3 build.py /tmp/asset-nuovi   # poi copiare assets/ dentro src/assets/
```

`sprites.py` contiene palette, caselle e icone. `avatars.py` contiene gli avatar (corpo e faccia separati) e le pose delle animazioni.
