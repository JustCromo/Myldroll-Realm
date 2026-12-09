# Asset pixel di Myldroll Realms

Palette: Pergamena calda. Stile: pixel art, avatar 32×32, caselle, icone e terreni 16×16.
Tutto è generato dagli script in `tools/pixel/`: nulla è disegnato a mano fuori dal codice.

## Cartelle
| Cartella | Contenuto |
|---|---|
| `src/assets/avatars/` | 8 spritesheet (`draghetto`, `slime`, `fungotto`, `gufetto`, `sassolino`, `goccia`, `micio`, `lucciolina`) + `avatars.json` |
| `src/assets/tiles/` | caselle: normale, fortuna, sfortuna, evento, negozio, creatura, santuario, leva, portale, bivio, via |
| `src/assets/items/` | usabili e dadi: d4, d6, dado_doppio, d8, d20, d100, scudo, trappola, scambio, portale_tascabile, fulmine, gloria |
| `src/assets/ui/` | moneta, d12 |
| `src/assets/map/terreni/` | terreno di ogni area in 3 varianti: `<area>_0..2.png` (bosco, paludi, gole, cascate, rovine) |
| `src/assets/map/decorazioni/` | albero, cespuglio, funghetto, canne, pozza, ninfea, roccia, parete, cristallo, acqua, colonna, runa |
| `src/assets/map/strutture/` | montagna, montagnola, pino, casetta, casetta_blu, torre, mulino, tempio, arco, statua, nido, nido_acceso, cascata |
| `anteprime/` | immagini di controllo e due mappe d'esempio con i loro dati (non vanno nel gioco) |
| `tools/pixel/` | gli script che generano e controllano tutto |

Colori di rarità dei dadi: pergamena = comune, azzurro = non comune, viola = raro, oro = leggendario.

## Spritesheet degli avatar
Griglia di fotogrammi 32×32, una riga per stato:

| Riga | Stato | Fotogrammi | FPS | Ciclo |
|---|---|---|---|---|
| 0 | fermo (respira) | 2 | 2 | sì |
| 1 | cammina | 4 | 6 | sì |
| 2 | felice | 2 | 4 | no |
| 3 | triste | 2 | 2 | no |

`avatars.json` contiene gli stessi dati, così Phaser crea le animazioni leggendo il file.
In Phaser: `this.load.spritesheet(nome, file, { frameWidth: 32, frameHeight: 32 })`, `pixelArt: true` nella configurazione, ingrandimenti solo interi.

## La mappa: prima il mondo, poi i sentieri
`tools/pixel/mapgen.py` è il generatore di riferimento (prototipo in Python, da portare in TypeScript nel motore con il generatore casuale con seme). Stesso seme = stessa mappa.

1. **Regioni**: 5 aree organiche, in ordine attorno alla mappa (Bosco in basso col Via, poi Paludi, Gole, Cascate, Rovine), di grandezza diversa (Voronoi deformato dal rumore).
2. **Geografia**: altezza con rumore e spinta per area (Gole alte, Paludi basse) → 5 livelli a terrazze, più chiari in alto e con un bordo scuro sul lato sud di ogni gradino. Lago nelle Cascate, due fiumi che scendono dalle Gole (verso il lago e verso le Paludi), stagni nelle Paludi.
3. **Sentieri** tracciati con A* su una griglia di costi da 8 px: i laghi non si attraversano, le vette costano molto, fiumi e stagni si attraversano su ponti e passerelle.
   - anello principale attraverso 10 punti di passaggio
   - 2 scorciatoie a Leva tra aree lontane, passando vicino al centro
   - 2 bivi per area (uno corto e uno lungo) che passano da un punto spostato di lato
   - ogni sentiero nuovo viene accettato solo se non incrocia gli altri e non ha caselle a meno di 17 px da quelle esistenti, altrimenti si prova un'altra variante
   - i tratti in cui il sentiero torna sui suoi passi vengono tagliati
4. **Caselle**: una ogni 21 px in linea retta. Il tipo si sceglie a caso con pesi, più caselle fisse per area: 2 negozi, 1 Santuario, Portali, Via, e Bivio/Leva agli incroci.
5. **Disegno**: terreno → rilievo → acqua (sponda, acqua bassa, acqua profonda) → sentieri, ponti e passerelle → decorazioni e strutture ordinate dall'alto in basso → caselle. Il Nido del drago al centro è decorativo.

Dimensioni attuali: mappa 1520×980, giro principale di 120-155 caselle, 320-385 caselle in tutto, 9-11 bivi.

Formato dei dati (`tools/pixel/esempi/mappa_7.json`):
```json
{ "seme": 7, "larghezza": 1520, "altezza": 980, "giro_principale": 155,
  "caselle": [ { "id": 0, "x": 794, "y": 787, "area": "bosco", "tipo": "via", "next": [1] } ] }
```
`next` elenca le caselle successive: due valori vogliono dire bivio. Le caselle da 0 a `giro_principale - 1` formano l'anello principale.

## Rigenerare e controllare
Serve Python 3 con Pillow e NumPy.

```
cd tools/pixel
python3 build.py /tmp/asset-nuovi                      # rigenera asset e anteprime
python3 check_center.py                       # numeri e simboli centrati al pixel
python3 mapgen.py /tmp/mappe 42               # genera la mappa con il seme 42
python3 check_map.py /tmp/mappe/mappa_42.json # controlla la mappa
```

`check_map.py` verifica: nessun incrocio tra sentieri senza casella in comune, nessuna casella sovrapposta, collegamenti validi, ogni casella raggiungibile dal Via e da ogni casella si torna al Via. Provato con 8 semi: tutti OK.

| File | Contenuto |
|---|---|
| `sprites.py` | palette, caselle base, moneta, d12 |
| `avatars.py` | avatar (corpo e faccia separati) e pose |
| `items.py` | usabili e dadi |
| `maptiles.py` | terreni, decorazioni, caselle speciali |
| `structures.py` | montagne, pini, case, torre, mulino, tempio, archi, statue, nido, cascata |
| `mapgen.py` | generatore della mappa |
| `check_center.py`, `check_map.py` | controlli |

Regola per i simboli nuovi: si centrano su un pixel (forme centrate su 7,5 dentro 16×16 e larghe in modo dispari), poi si verifica con `check_center.py`.
