# Rifinitura dell'interfaccia (29 novembre 2026)

Controllo di tutte le schermate dell'anteprima UI Studio a 1920×1080, 1366×768 e 1366×657, più le segnalazioni dell'utente.

## Correzioni

| Dove | Problema | Correzione |
| --- | --- | --- |
| Barra dei comandi, intestazioni, schede delle categorie | Icone fatte di simboli di testo (⌂ ♟ 🎒 📖 ▦ ✚ ✧), diverse per sistema e a volte emoji colorate; nelle schede alcune icone erano dipinte e altre no | Set unico di icone a tratto (`src/ui-system/LineIcon.tsx`), disegnate come maschera colorata con il colore del testo (nessun elemento `<svg>` nel DOM) |
| «Riprendi il viaggio», «Acquista carrello», comandi della scheda del compagno | La cornice dipinta restava della sua proporzione (`contain`) e l'etichetta finiva sotto le gemme | Cornici a nove parti (`border-image`): gemme e angoli intatti, centro che si allunga con il testo |
| Schede delle categorie (borsa e negozio) | Testo sopra gli ornamenti, «Strumenti» fuori dalla cornice | Cornice senza stemma a nove parti più stemma sovrapposto al centro (`public/ui/frames`, generati da `scripts/ui/derive-tab-frame.py`); le schede della borsa prendono la larghezza dell'etichetta |
| Dettaglio dell'oggetto nella borsa | Nelle finestre basse l'illustrazione scendeva sopra «In borsa» e il filo attraversava la descrizione | Illustrazione legata all'altezza della sua riga; sotto 780 px il dettaglio si compatta, sotto 700 px la riga «In borsa» lascia il posto (la quantità resta sulla casella) |
| Testi con numeri | «1 disponibili», «1 oggetti», «1 articoli», «1 azioni disponibili»… | `conta()` in `src/utils/plural.ts` per borsa, negozio, gara, diario e registro |
| Interazioni del punto | Pagina piena con spazi vuoti, comando enorme e testo sparso | Finestra centrata sopra la mappa: punto e luogo nel titolo, una scheda per interazione con icona del tipo, battuta, etichette di costo/ricompensa e comando alla sua misura |
| Impostazioni | «Audio attivo» era una casella bianca | Interruttore del gioco anche dentro il menù della partita |
| Squadra e Arkadex | Nome sopra il dipinto poco leggibile; scritte in basso sopra l'illustrazione; schede «Statistiche» e «Dettagli» sovrapposte a 1366 px | Ombra più forte, fondo scuro sfumato per la fascia della squadra, schede che vanno a capo |
| Mappa locale a 1366 px | Fascia «Turno di» schiacciata a «TUR M» | Il layout medio (comando «Mappa principale» sotto, giocatori nascosti) vale fino a 1520 px |
| Mappa principale | Nome «Pordenone» coperto dall'avatar a Venezia; legenda tagliata | Nome a destra del pallino; legenda alla larghezza del testo |
| Evoluzione | Titolo e comando uscivano dal riquadro a 768 px; «✨» nel comando | Misure legate all'altezza dello schermo; comando «Evolvi!» senza emoji |
| Negozio | Battuta del negoziante a capo parola per parola | Larghezza adatta al testo |
| Lega | «🏆» nell'annuncio del vincitore | Rimosso |

## Prove

- e2e (Chrome): `player-ui-1080` (tutte le misure, compresa 1366×768 che falliva anche su main), `player-ui-integration`, `arkastore`, `player-tools`, `game-svg-controls`, `durable-save`, `rpg-map-presentation`, `audit-recovery` (test della transizione aggiornato alla clip del fumo).
- `tsc` e vitest delle cartelle toccate.
