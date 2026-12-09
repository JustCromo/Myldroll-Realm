# Asset pixel di Myldroll Realms

Palette: Pergamena calda. Stile: pixel art con contorni scuri (K/k).
Tutto è generato dagli script in `tools/pixel/`: nulla è disegnato a mano fuori dal codice.
Nomi dei file in snake_case (`vespeGiganti` → `vespe_giganti.png`).

## Cartelle
| Cartella | Contenuto |
|---|---|
| `assets/avatars/` | 8 spritesheet (`draghetto`, `slime`, `fungotto`, `gufetto`, `sassolino`, `goccia`, `micio`, `lucciolina`) + `avatars.json` |
| `assets/creature/` | 25 spritesheet (5 per area) + `creature.json` |
| `assets/draghi/` | 8 spritesheet (fuoco, marea, tempesta, pietra, gelo, bosco, oro, ombra) + `draghi.json` |
| `assets/tiles/` | caselle: normale, fortuna, sfortuna, evento, negozio, creatura, santuario, leva, portale, bivio, via |
| `assets/items/` | usabili e dadi: d4, d6, dado_doppio, d8, d20, d100, scudo, trappola, scambio, portale_tascabile, fulmine, gloria |
| `assets/reliquie/` | 38 icone + `reliquie.json` (rarità e drago di appartenenza) |
| `assets/ui/` | moneta, d12; icone forza, fortuna, astuzia, aggiusto, reliquia, zaino, scheda, presagio, titolo; cornici 9-slice `cornice_pannello`, `bottone_normale`, `bottone_sopra`, `bottone_spento` |
| `assets/presagi/` | luna_piena, mercato_nero, vento_favorevole, anno_di_magra, pellegrinaggio, sentieri_aperti, tesori_sepolti, borse_piene |
| `assets/titoli/` | cacciatore, viaggiatore, mercante, devoto, collezionista, tesoriere, temerario, pellegrino |
| `assets/effetti/` | 11 effetti (strisce orizzontali di fotogrammi) + `effetti.json` |
| `assets/arena/` | sfondi di combattimento 160×100: bosco, paludi, gole, cascate, rovine |
| `assets/map/terreni/` | terreno di ogni area in 3 varianti: `<area>_0..2.png` |
| `assets/map/decorazioni/` | albero, cespuglio, funghetto, canne, pozza, ninfea, roccia, parete, cristallo, acqua, colonna, runa |
| `assets/map/strutture/` | montagna, montagnola, pino, casetta, casetta_blu, torre, mulino, tempio, arco, statua, nido, nido_acceso, cascata |
| `anteprime/` | immagini di controllo per ogni gruppo (anche animate) e due mappe d'esempio con i loro dati: non vanno nel gioco |
| `tools/pixel/` | gli script che generano e controllano tutto |

In Phaser vale per tutto: `pixelArt: true` nella configurazione e ingrandimenti solo interi.
Gli spritesheet si caricano con `this.load.spritesheet(chiave, file, { frameWidth, frameHeight })`; i JSON accanto ai fogli contengono righe, fotogrammi, fps e ciclo, così le animazioni si creano leggendo il file.

## Avatar
Fotogrammi 32×32, una riga per stato (foglio 128×128):

| Riga | Stato | Fotogrammi | FPS | Ciclo |
|---|---|---|---|---|
| 0 | fermo (respira) | 2 | 2 | sì |
| 1 | cammina | 4 | 6 | sì |
| 2 | felice | 2 | 4 | no |
| 3 | triste | 2 | 2 | no |

## Creature
Fotogrammi 32×32, 3 colonne (foglio 96×128). Rivolte a **sinistra** (stanno a destra nell'arena).

| Riga | Stato | Fotogrammi | FPS | Ciclo |
|---|---|---|---|---|
| 0 | fermo | 2 | 2 | sì |
| 1 | attacco | 3 | 8 | no |
| 2 | colpita (il primo fotogramma è il lampo bianco) | 2 | 8 | no |
| 3 | sconfitta (si schiaccia, diventa grigia, svanisce) | 3 | 5 | no |

`creature.json` ha le animazioni e, per ogni creatura, `nome` (camelCase originale), `area` e `forte` (vero per l'ultima di ogni area, disegnata più grande).

| Area | Creature (la più forte per ultima) |
|---|---|
| bosco | cinghialino, vespe_giganti, lupo_grigio, folletto, **cervo_antico** |
| paludi | ranocchione, sanguisughe, fuoco_fatuo, coccodrillo, **strega_della_nebbia** |
| gole | pipistrelli, golem_di_sasso, grifone, caprone_rupestre, **viverna** |
| cascate | granchio_di_cristallo, serpe_d_acqua, ondina, anguilla_abissale, **leviatano** |
| rovine | automa_rotto, guardiano_di_pietra, spettro, sciame_di_ruggine, **colosso_addormentato** |

## Draghi
Fotogrammi 48×48, 4 colonne (foglio 192×144). Rivolti a **destra**.

| Riga | Stato | Fotogrammi | FPS | Ciclo |
|---|---|---|---|---|
| 0 | vola (ali su, a metà, giù, a metà) | 4 | 8 | sì |
| 1 | posato | 2 | 2 | sì |
| 2 | ruggito (l'ultimo fotogramma ha il soffio dell'elemento) | 3 | 6 | no |

Dettagli per tipo: fuoco con fiammelle, marea con pinne, tempesta con nuvole e fulmine, pietra con placche, gelo con cristalli, bosco con rami e foglie, oro con scaglie lucenti, ombra con occhi chiari.

## Icone 16×16
- **Usabili e dadi**: colore per rarità (pergamena comune, azzurro non comune, viola raro, oro leggendario).
- **Reliquie**: cornice quadrata. Normali: fondo pergamena. Rare: bordo oro. Dei draghi: fondo e bordo del colore del loro drago (`reliquie.json`).
- **Icone interfaccia**: simbolo senza cornice.
- **Presagi**: tondo color notte. **Titoli**: medaglia d'oro.
- Numeri e simboli hanno larghezza e altezza dispari e sono centrati su un pixel: `check_center.py` controlla 16 icone e caselle più 63 tra reliquie, interfaccia, Presagi e Titoli.

## Effetti
Strisce orizzontali: larghezza dell'immagine = `frameWidth × frames`. `effetti.json` ha misure, fotogrammi, fps e ciclo.

| Effetto | Fotogramma | Fotogrammi | Ciclo | Note |
|---|---|---|---|---|
| colpo | 32×32 | 4 | no | esplosione che si allarga |
| scintille_gloria | 16×16 | 4 | no | |
| monete | 16×16 | 4 | no | moneta che gira |
| teletrasporto | 32×32 | 5 | no | colonna di luce e anelli |
| apertura_reliquia | 32×32 | 5 | no | raggi d'oro |
| santuario_acceso | 16×16 | 2 | sì | sostituisce la casella santuario quando c'è un drago |
| portale | 16×16 | 4 | sì | vortice; sostituisce la casella portale |
| nido_acceso | 48×48 | 2 | sì | |
| vento | 32×16 | 4 | sì | si può ripetere in orizzontale |
| ghiaccio | 16×16 | 1 | – | va **sopra** una casella; trasparenza vera (alfa 230 al centro, 110 ai bordi) |
| brace | 16×16 | 1 | – | casella come le altre: Sfortuna di fuoco |

## Arene
`assets/arena/<area>.png`, 160×100, da ingrandire ×4 (640×400). Fondale dell'area in alto, terreno dell'area in basso a partire da y = 62 (linea scura dell'orizzonte): le creature vanno appoggiate sotto quella linea. Nessuna scritta.

## Cornici 9-slice
`cornice_pannello`, `bottone_normale`, `bottone_sopra`, `bottone_spento`: 16×16 con **angoli di 5 px**, bordo K, luce in alto e ombra in basso. In Phaser: `this.add.nineslice(x, y, chiave, 0, larghezza, altezza, 5, 5, 5, 5)`. Anteprima in `anteprime/cornici.png`.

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

Formato dei dati (`anteprime/mappa_7.json`):
```json
{ "seme": 7, "larghezza": 1520, "altezza": 980, "giro_principale": 155,
  "caselle": [ { "id": 0, "x": 794, "y": 787, "area": "bosco", "tipo": "via", "next": [1] } ] }
```
`next` elenca le caselle successive: due valori vogliono dire bivio. Le caselle da 0 a `giro_principale - 1` formano l'anello principale.

## Rigenerare e controllare
Serve Python 3 con Pillow e NumPy.

```
cd tools/pixel
python3 build.py ../../                       # rigenera tutti gli asset e le anteprime
python3 check_center.py                       # numeri e simboli centrati al pixel
python3 mapgen.py /tmp/mappe 42               # genera la mappa con il seme 42
python3 check_map.py /tmp/mappe/mappa_42.json # controlla la mappa
```

`check_map.py` verifica: nessun incrocio tra sentieri senza casella in comune, nessuna casella sovrapposta, collegamenti validi, ogni casella raggiungibile dal Via e da ogni casella si torna al Via.

| File | Contenuto |
|---|---|
| `sprites.py` | palette, caselle base, moneta, d12 |
| `avatars.py` | avatar (corpo e faccia separati) e pose |
| `items.py` | usabili e dadi |
| `maptiles.py` | terreni, decorazioni, caselle speciali |
| `structures.py` | montagne, pini, case, torre, mulino, tempio, archi, statue, nido, cascata |
| `mapgen.py` | generatore della mappa |
| `pxl.py` | aiuti comuni: nomi snake_case, fogli e strisce, pose (respiro, slancio, lampo, grigio, dissolvenza) |
| `creature.py` | le 25 creature e le loro pose |
| `draghi.py` | il modello dei draghi e gli 8 tipi |
| `icone.py` | reliquie, icone interfaccia, Presagi, Titoli (cornici e simboli) |
| `effetti.py` | effetti, arene, cornici 9-slice |
| `build.py`, `build_extra.py` | generano tutto e le anteprime |
| `check_center.py`, `check_map.py` | controlli |

Regola per gli asset nuovi: stessa palette `PAL` di `sprites.py`, contorni K/k, simboli di misura dispari centrati su un pixel e verificati con `check_center.py`, un'anteprima in `anteprime/`, e questo README aggiornato.
