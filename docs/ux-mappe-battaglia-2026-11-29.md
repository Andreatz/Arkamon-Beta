# Interfaccia: mappe e battaglia (29 novembre 2026)

Sette miglioramenti dell'interfaccia scelti dall'utente fra quelli proposti il 29 novembre. Nessuna regola di gioco cambia.

## Mappa locale

**Nomi al posto dei numeri.** Il giocatore non vede più «Punto 46»: i numeri restano interni (dati, editor, test). Il nome di un pallino segue questo ordine:

1. il nome scelto dalla regia;
2. il titolo dell'interazione;
3. l'uscita («Uscita verso Milano»);
4. le case e il laboratorio di Pordenone;
5. il tipo del pallino («Erba alta»);
6. «Ingresso» per il punto d'arrivo;
7. altrimenti «Sentiero» sui percorsi e «Strada» in città.

I pulsanti dei vicini mostrano la direzione («↘ Sentiero · 1 azione»), e anche il nome accessibile la dice («Vai a Sentiero, a sud-est · 1 azione»). Il codice è in `src/components/map/pointNames.ts`.

**Editor Admin.** Nella sezione «Interazioni», il pallino scelto ha due campi:

- **Nome visibile**;
- **Uscita verso**, con tre scelte: «Come nel gioco», «Nessuna uscita» oppure un luogo.

I valori stanno in `src/interactions/pointNameStore.ts` (`arkamon-point-names-v1`). Restano nel browser della regia e non entrano nel pacchetto della campagna.

**Uscite.** `src/data/localMapExits.ts` raccoglie solo le uscite con la destinazione scritta nel documento «Interazioni» o nei blocchi delle strade:

- Percorsi 1, 2, 5, 7 e 12;
- terza mappa di Via Vittoria;
- Grosseto, Civitavecchia, Foggia e Roma.

Sulla pittura l'uscita ha l'anello ciano e un cartiglio con la freccia verso il bordo e il nome del luogo. Le altre uscite si aggiungono dall'editor.

Dal 4 dicembre 2026 le uscite si percorrono (`src/interactions/localExit.ts`). Sul pallino d'uscita la scheda offre «Verso *luogo* · 1 movimento»:

- il comando costa un movimento e porta direttamente nel luogo indicato;
- valgono le strade bloccate della mappa principale fra i due luoghi; da un luogo nascosto si controlla la strada dal suo luogo d'origine;
- nella mappa d'arrivo il giocatore compare sul pallino la cui uscita riporta da dove viene, altrimenti all'ingresso della mappa;
- gli eventi all'arrivo di quel pallino partono subito.

La mappa principale resta raggiungibile con «← Mappa principale».

**Pallini già usati** (`src/components/map/consumedPoints.ts`). Un pallino conta come già usato quando tutte le sue interazioni da comando sono non ripetibili e concluse dal giocatore di turno:

- un cespuglio esplorato riceve un sigillo verde;
- un allenatore sconfitto riceve un sigillo rosso;
- le altre interazioni concluse ricevono un sigillo verde.

Il segnalino del pallino si spegne. Un negozio o un dialogo ripetibile tengono il pallino aperto. La scheda del punto dice «Già esplorato», «Già sconfitto» o «Già fatto».

**Anteprima della strada.** Puntando un pallino lontano (o toccandolo sul telefono), compare la strada più breve tratteggiata in ciano. Un fumetto dice quanti movimenti servono e quando si arriva: «questo turno» oppure «3 turni». Il calcolo tiene conto di:

- le azioni rimaste;
- Bicicletta e Monopattino;
- le strade chiuse.

Il motore è in `src/engine/localMapMovement.ts`: `getLocalShortestRoute`, `getLocalRoutePath` e `routeEffort`.

## Mappa principale

- **Strada verso l'obiettivo del diario:** il percorso più breve, senza strade bloccate, è tratteggiato in oro e una bandierina «Obiettivo» segna la meta. `nextJournalObjective` ora restituisce anche `route`.
- **Corsa fra i giocatori** (`src/components/overworld/RaceBar.tsx`): il riquadro a sinistra, sopra la legenda, mostra a confronto medaglie, Arkadex catturati e livello medio della squadra. Ogni barra è divisa fra G1 e G2 in proporzione ai valori. Il titolo dice chi è in testa: vince chi ha la maggioranza delle tre misure, e a parità decidono le medaglie. Il riquadro si nasconde sotto i 760 px di larghezza.

## Battaglia

- **Messaggi più leggeri** (`src/components/battle/battleMessageWeight.ts`):
  - mosse, danni, efficacia e stati scorrono in un nastro trasparente sotto la targa dell'avversario;
  - il riquadro grande resta per KO, cambi, catture, livelli, esito, Suprema ed errori di salvataggio;
  - nell'editor del layout il riquadro resta sempre visibile.
- **Descrizione della mossa:** puntando una mossa, o dandole il fuoco con tastiera o gamepad, il nastro dice cosa fa, per esempio «Soffio: attacco di tipo Normale, 4d6 + 4 danni.». Per le mosse di stato e di cura usa il testo delle regole. Una mossa che a quel livello non fa danni lo dice. L'efficacia contro l'avversario non è mostrata, come chiesto.
