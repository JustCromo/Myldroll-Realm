# Sicurezza

## Versioni supportate

Viene corretta solo l'ultima versione pubblicata.

## Segnalare una vulnerabilità

Non aprire una issue pubblica. Usa la funzione **"Report a vulnerability"** (Security Advisories) di questo repository su GitHub, con una descrizione e, se puoi, i passi per riprodurla.

## Cosa fa il gioco per proteggersi

- **Azioni mai fidate**: ogni azione passata al motore viene controllata (formato, turno, fase, scelte possibili, oggetti posseduti, Monete, offerte del negozio, reliquie offerte e possedute, statistica a scelta del drago, ritiri disponibili); le sfide dei draghi non hanno azioni da inviare, le gestisce solo il motore. Le azioni non valide vengono rifiutate con un codice di errore generico, senza dettagli interni.
- **File dati controllati**: regole, tabelle, eventi, usabili, negozi, creature, reliquie, draghi, Presagi e titoli vengono verificati al caricamento (valori entro limiti, tabelle senza buchi, riferimenti esistenti). Le mappe vengono verificate al caricamento (campi ammessi, id con caratteri sicuri, limiti di dimensione, collegamenti coerenti). Gli id non possono essere chiavi come `__proto__`.
- **Mappa generata controllata come le altre**: la mappa nata dal seme passa sia dai controlli di `check_map.py` (incroci, caselle sovrapposte, raggiungibilità) sia da `caricaMappa`, come un file esterno. Il generatore ha un numero massimo di tentativi e lavora su griglie di dimensione fissa, quindi un seme qualsiasi non lo fa girare all'infinito.
- **Grafica controllata**: i JSON dei fogli animati (avatar, creature, draghi, effetti) vengono verificati come gli altri file dati (campi ammessi, misure e fotogrammi entro limiti, nomi con caratteri sicuri, un foglio per ogni creatura e drago del gioco).
- **Stato immutabile**: il motore non modifica lo stato ricevuto, ne restituisce uno nuovo.
- **Schermata iniziale controllata**: i campi (nomi, turni, seme) sono input HTML con lunghezza massima; i valori si leggono come testo, si verificano con `leggiImpostazioni` e i nomi sono mostrati sempre come testo nel canvas, mai come HTML. Nella scelta degli avatar una scelta fuori turno, di un avatar già preso o sconosciuto viene ignorata.
- **Preferenze locali**: il gioco salva nel browser solo se i suoni sono accesi (`myldroll-suoni`); un valore strano o un archivio non disponibile riportano ai suoni accesi.
- **Strumenti di prova solo in sviluppo**: l'accesso in lettura allo stato usato dalla prova nel browser esiste solo con `npm run dev` e non finisce nella versione finale.
- **Nessun segreto nel codice** e nessuna connessione di rete: per ora il gioco funziona solo in locale.
