# Sicurezza

## Versioni supportate

Viene corretta solo l'ultima versione pubblicata.

## Segnalare una vulnerabilità

Non aprire una issue pubblica. Usa la funzione **"Report a vulnerability"** (Security Advisories) di questo repository su GitHub, con una descrizione e, se puoi, i passi per riprodurla.

## Cosa fa il gioco per proteggersi

- **Azioni mai fidate**: ogni azione passata al motore viene controllata (formato, turno, fase, scelte possibili, oggetti posseduti, Monete, offerte del negozio, reliquie offerte e possedute, sfide dei Santuari accesi, ritiri disponibili). Le azioni non valide vengono rifiutate con un codice di errore generico, senza dettagli interni.
- **File dati controllati**: regole, tabelle, eventi, usabili, negozi, creature, reliquie, draghi, Presagi e titoli vengono verificati al caricamento (valori entro limiti, tabelle senza buchi, riferimenti esistenti). Le mappe vengono verificate al caricamento (campi ammessi, id con caratteri sicuri, limiti di dimensione, collegamenti coerenti). Gli id non possono essere chiavi come `__proto__`.
- **Stato immutabile**: il motore non modifica lo stato ricevuto, ne restituisce uno nuovo.
- **Modulo iniziale controllato**: nomi, turni e seme vengono verificati e i nomi sono mostrati sempre come testo, mai come HTML.
- **Strumenti di prova solo in sviluppo**: l'accesso in lettura allo stato usato dalla prova nel browser esiste solo con `npm run dev` e non finisce nella versione finale.
- **Nessun segreto nel codice** e nessuna connessione di rete: per ora il gioco funziona solo in locale.
