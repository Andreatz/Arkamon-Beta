# Interazioni speciali, Lega dal Database e banco di bilanciamento (29 novembre 2026)

Tre strumenti per la regia. Nessun contenuto è stato aggiunto al catalogo del gioco: le nuove attività si
configurano dall'editor Admin delle interazioni, la Lega si precompila con un pulsante e il bilanciamento è
un rapporto.

## Nuove attività delle interazioni

Logica pura in `src/interactions/runtime.ts`, regole in `src/interactions/schema.ts`, tipi in
`src/interactions/types.ts`. Come ogni interazione, l'attività consuma l'azione del turno.

| Attività | Effetto | Esempi dal documento «Interazioni» |
| --- | --- | --- |
| Fermo (`hold`) | Il giocatore salta i prossimi 1–5 turni; l'altro giocatore gioca intanto i suoi. | Carcere di Torino (pallino 29) |
| Viaggio (`travel`) | Porta il giocatore su un pallino di un altro luogo dipinto della mappa principale (non nascosto, non Pordenone). Il costo si paga come sempre. | Traghetto di Civitavecchia (pallino 6) |
| Furto o multa (`penalty`) | Toglie monete fisse, una percentuale delle monete e oggetti: solo ciò che il giocatore possiede. | Furto nella palestra di Foggia |
| Prova col dado (`check`) | d6 o d20, riuscita con un tiro ≥ soglia. Alla riuscita la ricompensa; al fallimento perdita e fermo facoltativi. | Prove della regia, salvataggi |

Dialogo, cura, negozio, viaggio, fermo, furto e prova possono essere ripetibili.

### Eventi all'arrivo

«Quando parte → All'arrivo sul pallino» trasforma l'interazione in un evento automatico, senza costo e senza
consumare azioni (il fermo chiude comunque il turno). Valgono solo dialogo, cura, fermo, furto e prova: niente
battaglie, negozi o viaggi a sorpresa. L'opzione «Solo quando anche l'altro giocatore è in questo luogo»
fa partire l'evento per chi arriva sul pallino quando l'altro giocatore è già nello stesso luogo (per esempio
la telefonata del Professore sul Percorso 10). Un evento non ripetibile parte una volta per giocatore (una volta
in tutto se l'ambito è condiviso), uno ripetibile a ogni arrivo. Parte anche al primo ingresso in una mappa
locale e si salva nella stessa transazione del movimento.

L'avviso compare in una finestra («Avanti»/«Continua», `InteractionNoticeDialog.tsx`); anche il turno saltato
per un fermo ha il suo avviso. Il pannello del pallino non elenca gli eventi all'arrivo.

## Lega precompilata dal Database

`leagueFromDatabase` (`src/league/leagueModel.ts`) legge gli allenatori della Lega del Database: ogni
Superquattro ha due squadre con lo stesso nome (id 332–339). **L'id più basso va al giocatore 1**, l'altro al
giocatore 2; il Rivale 340 è il Campione, con lo starter scartato nello slot 1. Nel pannello Admin della Lega:

- «Precompila dal Database» riempie le squadre (il Campione solo se lo starter del rivale è già noto);
- «Superquattro separati per i due giocatori (seconda mappa della Lega)» attiva `opponents2`, i quattro
  avversari del giocatore 2. Senza la spunta entrambi affrontano gli stessi quattro.

La mappa `Lega_2` resta non raggiungibile: i suoi pallini non avviano ancora le battaglie.

## Banco di prova del bilanciamento

`npm run balance:report` rigenera [bilanciamento.md](bilanciamento.md) (circa un minuto). Il simulatore
(`src/balance/battleSimulator.ts`) gioca lotte intere con il motore reale: iniziativa, ordine dei round,
stati, usi delle mosse, cure, priorità dell'IA, KO e livelli guadagnati. Il modello
(`src/balance/balanceReport.ts`) fa viaggiare un giocatore tipo in due scenari (tutti gli allenatori oppure
solo cespugli, palestre e Lega) e, per ogni allenatore, stima la vittoria della squadra di quel momento e il
livello uniforme che porta al 70% di vittorie. `BALANCE_RUNS` cambia il numero di lotte per stima,
`BALANCE_JSON=<file>` salva anche i numeri grezzi. Il rapporto non modifica dati né regole.
