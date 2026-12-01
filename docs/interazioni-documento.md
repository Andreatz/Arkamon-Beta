# Contenuti del documento INTERAZIONI (1° dicembre 2026)

Il documento INTERAZIONI.pdf dell'utente, con il Database del 1° dicembre, è ora contenuto del gioco: 429 interazioni su 33 mappe, più 2 strade bloccate e la postazione del codice dell'Etna aggiornata.

| Tipo | Quante |
| --- | ---: |
| Battaglie (allenatori, capipalestra, luogotenenti, capi del Team Towers) | 129 |
| Dialoghi, luoghi, oggetti a terra, edicole, venditori, eventi | 189 |
| Cespugli e Safari | 82 |
| Fermi (volantini, carcere, concerto) | 16 |
| Arkamarket | 12 |
| Viaggio (traghetto di Civitavecchia) | 1 |

## Da dove vengono

- **Schedatura**: `scripts/data/interazioni-documento/spec.py`, mappa per mappa, con i numeri dei pallini delle foto «Interazioni». Dove il documento dà lettere (Venezia, Piacenza, Milano, Torino) i numeri vengono dalla schedatura precedente (`claude/arkamon-interazioni-per-mappa.md` del progetto).
- **Generazione**: `python3 scripts/data/interazioni-documento/build.py` scrive `src/interactions/documentInteractions.json` (`--check` verifica). Non modificare il JSON a mano.
- **Caricamento**: `src/interactions/documentCatalog.ts` è un pezzo separato (circa 215 KB), caricato dopo il catalogo salvato. Il budget di avvio resta rispettato (entry 492 KB su 500).
- **Revisione 2 dei contenuti**: lo store ricorda `builtInRevision`. Un catalogo alla revisione 1 riceve una volta le voci con id mancante; dopo, le eliminazioni della regia restano. La postazione del codice (pallino 111) riceve le quattro coppie di luogotenenti solo se la regia non l'ha modificata. Backup e pacchetti della campagna scrivono ancora la revisione 1: ripristinandoli, le voci del documento eliminate dalla regia tornano.

## Regole di costruzione

- **Allenatori** con l'informazione del documento nell'**esito**, mostrato solo a chi li sfida (campo nuovo `outcome` delle interazioni, modificabile dall'editor Admin). La scheda del pallino mostra solo la battuta.
- **Oggetti a terra**: una volta per la partita, a chi arriva per primo.
- **Edicole**: 200 monete; l'articolo è nell'esito. Il cestino di Venezia dà gratis il giornale di ieri.
- **Safari**: cespugli della città nel Database, solo con la medaglia della città (Pescara: dopo l'Arena).
- **Venditori** di Retino o Profumo: vendono il Profumo speciale a 300 monete (prezzo provvisorio: il documento dice «a scelta del Master»). Il Retino non esiste come oggetto.
- **Missione dei volantini**: due oggetti nuovi, *Volantino* e *Ricevuta del volantino*. Eleonora (Piacenza 30) dà 5 volantini; ogni cittadino interessato ne prende uno dopo 2 turni di fermo e lascia una ricevuta; con 5 ricevute un negozio di bici e monopattini regala Bicicletta o Monopattino.
- **Storia dell'Etna**: Ettore e Marco Cugia a Reggio (una battaglia ciascuno, una volta per la partita) → Beniamino confessa (riapre l'uscita 22 di Reggio e il passaggio Percorso 9 → Nascondiglio) → luogotenenti (N, I, P, O) → postazione 111 → Luca e Matteo (72) → *Il risveglio dei Draghi*. Dopo il risveglio si aprono i cespugli del Percorso 8 e i guardiani di Gildbird (Piacenza 43), Redkorg (Civitavecchia 21) e Bluewing (Reggio 26).
- **Torino**: casa di Asso → Eddy e Paz al Mercato Nero (38) → arrivo di Asso → palestra.
- **Roma**: i tre puzzle aprono la casa di Qualche_D_Uno (1).
- **Indovinelli e puzzle**: la risposta la controlla il Master; l'interazione si completa quando il giocatore preme «Interagisci». Le soluzioni sono nell'elenco consegnato all'utente, non nel gioco.

## Pitture riallineate (decisione dell'utente del 1° dicembre)

Il documento usa per i Percorsi 13, 14 e 15 i numeri delle pitture che la rinomina del 18 novembre aveva spostato di un percorso. Ora:

| Luogo | Pittura | Prima |
| --- | --- | --- |
| Percorso 13 | `Percorso_13.png` | senza pittura |
| Percorso 14 | `Percorso_14.png` | `Percorso_13.png` |
| Percorso 15 · Parte 1 | `Percorso_15-1.png`, ingresso al Punto 1 | `Percorso_14.png` |
| Percorso 15 · Parte 2 (`Via_Vittoria_3`) | `Percorso_15-2.png`, luogo nascosto raggiunto dal Percorso 15 | non collegata |

Salvataggi e cataloghi passano alla versione dei dati 4 (`PAINTING_REALIGN_VERSION`): le interazioni e i nomi dei pallini seguono la loro pittura; le posizioni sui Percorsi 14 e 15 ripartono dall'ingresso. Allenatori e cespugli della Parte 2 sono quelli del Database «Percorso 15» (`src/data/contentPlace.ts`), come quelli del Nascondiglio sono del luogo «Nascondiglio».

## Database del 1° dicembre

Nomi di allenatori, capipalestra e Superquattro, e alcune squadre aggiornate. L'importatore:
- riconosce «Nome (capopalestra)» e «Nome (rivale)» e toglie il suffisso dal nome;
- tratta come Superquattro gli allenatori della Lega che non sono il rivale; la Lega li accoppia per id (332–333, 334–335, …);
- il foglio non ha più la colonna Tasso_Cattura: restano i tassi già in gioco.

## Non inseriti o adattati

Le note complete, mappa per mappa, sono in `NOTES` di `spec.py`. Le principali:
- Comizio della Fontana di Civitavecchia e sfida Melia–Maggi (nessun pallino indicato, nessuna battaglia fra i giocatori nel gioco). Trono e Veronica restano fuori.
- Effetti sul denaro dopo una battaglia: Salvatore che ruba il doppio, Matteo il politico che toglie 80 monete, Mauro e Sofia che non pagano.
- Furto del mezzo a Foggia e recupero da Asciugamano (manca un evento «all'uscita dalla battaglia»): resta la questura con l'indizio.
- Gara del Prof sulle Fusioni (1.500 monete), Teletrasporto dopo l'Etna, Cornetto del Capobranco, Maglia della Lazio.
- Pordenone dopo il laboratorio (mamme, casa di Poggio), Percorso 3, Percorso 11, leggendari, Lega con lato sinistro/destro.
- Sinistri 6 senza battuta (tutti tranne Zeccarossa): una battuta neutra.
