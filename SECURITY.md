# Sicurezza

## Versioni supportate

Viene corretta solo l'ultima versione pubblicata.

## Segnalare una vulnerabilità

Non aprire una issue pubblica. Usa la funzione **"Report a vulnerability"** (Security Advisories) di questo repository su GitHub, con una descrizione e, se puoi, i passi per riprodurla.

## Cosa fa il gioco per proteggersi

- **Azioni mai fidate**: ogni azione passata al motore viene controllata (formato, turno, fase, scelte possibili). Le azioni non valide vengono rifiutate con un codice di errore generico, senza dettagli interni.
- **File dati controllati**: le mappe vengono verificate al caricamento (campi ammessi, id con caratteri sicuri, limiti di dimensione, collegamenti coerenti). Gli id non possono essere chiavi come `__proto__`.
- **Stato immutabile**: il motore non modifica lo stato ricevuto, ne restituisce uno nuovo.
- **Nessun segreto nel codice** e nessuna connessione di rete: per ora il gioco funziona solo in locale.
