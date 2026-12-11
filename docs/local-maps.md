# Mappe locali di città e percorsi

Le immagini originali in `public/maps` restano gli sfondi delle mappe. Una rete di punti e collegamenti sovrapposta al PNG permette ai personaggi di camminare lungo le strade, comprese curve e ponti. Un pallino aggiunto nel riferimento viene disegnato dal componente solo quando manca nell'immagine originale, come il Punto 32 di Cagliari. Le coordinate sono percentuali riferite all'immagine intera, che viene mostrata senza ritagli o deformazioni.

## Movimento e turni

Ogni turno offre **due movimenti oppure un movimento e un'interazione**. Un movimento percorre il collegamento fra due pallini consecutivi e costa un'azione. Non è possibile saltare pallini o attraversare edifici, mare e altri spazi senza strada.

Il budget è unico fra mappa principale e locale: se un giocatore si sposta da Venezia a Percorso1 sulla mappa principale, gli rimane un'azione anche dopo aver aperto il disegno del percorso. Aprire una mappa, ispezionare il proprio pallino, tornare alla mappa principale o ricaricare la pagina non restituisce azioni e non costa un'azione. Anche sulla mappa principale sono consentiti due movimenti.

«Passa turno» dà il controllo all'altro giocatore e mostra il luogo in cui si trova realmente. Se i due giocatori sono nello stesso luogo, entrambi gli avatar restano visibili; se sono in luoghi diversi, la vista segue il giocatore che riceve il turno. Non viene spostato il personaggio inattivo.

## Punti e attività

I pallini sono numerati per ciascuna mappa e hanno identificatori stabili come `n1`, `n2`. Gli effetti dei punti sono ancora da definire: raggiungere un pallino non avvia automaticamente battaglie, cure o ricompense. Ispezionare il punto corrente mostra «Interazione da definire» senza consumare azioni.

### Venezia: riferimento dell'8 ottobre 2026

La numerazione e la rete di Venezia seguono la foto «Interazioni Venezia.png» fornita dall'utente: **57 punti e 62 collegamenti bidirezionali**. I numeri della foto servono come riferimento per identificare i punti nei dati e nei comandi di movimento; non sono disegnati sopra i pallini, secondo la precisazione dell'utente. La città conserva la sua immagine originale a colori.

Sono state eliminate le sei strade assenti nel riferimento: **19–23, 33–34, 34–54, 41–57, 42–51 e 44–46**. Ad esempio, dal punto 42 si raggiungono solo 41, 43 e 57; dal 44 solo 43 e 45. La numerazione di riferimento è indipendente dall'ID interno: tutti gli ID e i centri dei pallini originali restano stabili, quindi i vecchi salvataggi mantengono ciascun personaggio nello stesso punto fisico. L'ingresso resta `n56`, ora etichettato **Punto 29**.

La visita conserva le due azioni condivise con la mappa principale: due movimenti, oppure un movimento e un'interazione. I punti restano generici in attesa delle attività da associare.

Le curve dei percorsi 48–49, 46–48, 11–14, 30–32 e 16–21 sono state riallineate al tracciato della foto, eliminando i piccoli gomiti e tagli presenti nelle coordinate precedenti. Il movimento animato percorre questi vertici negli stessi due sensi.

### Cagliari e Foggia: riferimenti dell'8 ottobre 2026

Le foto «Interazioni Cagliari.png» e «Interazioni Foggia.png» definiscono numerazione e percorsi: **Cagliari ha 41 punti e 44 collegamenti**, **Foggia 59 punti e 77 collegamenti**. I numeri restano nei dati e nei comandi di movimento, senza comparire sui pallini. Tutti i 99 ID precedenti, le loro coordinate e i punti d'ingresso sono conservati per mantenere le posizioni salvate di entrambi i giocatori.

Il nuovo **Punto 32 di Cagliari**, fra 31 e 33, usa l'ID `n41` e un pallino disegnato nel componente, poiché manca nel PNG originale. Le foto collegano anche i punti prima isolati: `Cagliari/n16`, ora Punto 20, tramite 19–20–21; `Foggia/n1`, ora Punto 37, tramite 36–37. Entrambe le reti sono interamente percorribili.

A Cagliari vengono rimosse le strade 10–23 e 23–33 e aggiunte 8–9, 19–20, 20–21, 21–22, 31–32 e 32–33. A Foggia vengono rimosse 17–35 e 46–47 e aggiunte 4–24, 14–15, 16–35, 19–20, 26–28, 27–50, 36–37, 47–50, 48–49 e 51–52. Le curve di tutte le strade seguono le tracce delle foto in entrambi i sensi.

I raccordi a T privi di pallino, fra **12/21/22 a Cagliari** e **25/26/28 a Foggia**, permettono di andare da ciascun pallino agli altri due seguendo il raccordo, senza aggiungere una sosta. Ogni collegamento costa un movimento; il budget rimane due movimenti oppure un movimento e un'interazione.

I cespugli, gli allenatori e il Centro Pokémon già giocabili restano nel pannello «Attività». Avviare un'attività disponibile conclude il turno; il giocatore corrente resta in controllo per completare la battaglia o la cura, poi il passaggio attiva il prossimo giocatore già accodato. Queste attività non sono ancora associate a specifici pallini del disegno.

I pulsanti «Vai a Punto…» duplicano i collegamenti disponibili per rendere il movimento accessibile anche su schermi piccoli. I punti sono utilizzabili anche tramite Tab e Invio. Le animazioni seguono i vertici della strada in entrambe le direzioni; due movimenti rapidi vengono mostrati in sequenza. Le preferenze di movimento ridotto vengono rispettate.

### Milano, Napoli, Palermo, Piacenza, Reggio Calabria e Roma

Le altre sei foto fornite l'8 ottobre 2026 definiscono **303 punti e 358 collegamenti**:

| Città | Punti | Collegamenti bidirezionali |
| --- | ---: | ---: |
| Milano | 56 | 69 |
| Napoli | 40 | 44 |
| Palermo | 55 | 62 |
| Piacenza | 56 | 67 |
| Reggio Calabria | 46 | 59 |
| Roma | 50 | 57 |

Tutti i 300 ID precedenti, le coordinate e gli ingressi fisici rimangono invariati. Le curve seguono le tracce delle foto in entrambi i sensi; i pallini restano senza numeri visibili. I numeri servono alle etichette e ai comandi accessibili.

La foto di Napoli ripeteva il numero 11: su conferma dell'utente, il punto sul ramo alto fra 9 e 2 diventa **Punto 40** (`n8`), mentre quello davanti alla fontana resta **Punto 11** (`n15`). A Reggio Calabria il riferimento salta il 23: non viene creato un punto dove la foto non ne indica uno.

Tre punti del riferimento mancano negli sfondi originali e ricevono un pallino nel componente: **Milano/Punto 28** (`n56`, fra 25, 27 e 29), **Reggio Calabria/Punto 21** (`n45`, fra 22 e 19) e **Reggio Calabria/Punto 26** (`n46`, fra 25 e 18). Gli sfondi a colori restano intatti e le strade che saltavano questi punti vengono sostituite dai rispettivi segmenti.

I raccordi senza pallino **11/17/48 a Milano** e **4/6/8 a Reggio Calabria** collegano ciascuna coppia di terminali attraverso lo stesso vertice, senza introdurre una sosta. A Reggio Calabria il breve incontro delle linee vicino al 19 fa parte di quel pallino: andare da 20 a 21 richiede passare dal 19.

La verifica conserva due movimenti oppure un movimento e un'interazione e le posizioni indipendenti dei personaggi, anche dopo ricaricamento. Le attività dei singoli pallini rimangono da definire.

### Torino e i percorsi: riferimenti del 9 ottobre 2026

Le sette nuove foto definiscono **311 punti e 381 collegamenti**. Tutti i 309 ID precedenti, i centri e gli ingressi restano invariati. Torino aggiunge i soli nuovi pallini **13** (`n50`) e **47** (`n51`), disegnati dal componente senza cifre; tutti i PNG originali rimangono intatti.

| Mappa | Punti | Collegamenti bidirezionali |
| --- | ---: | ---: |
| Torino | 51 | 61 |
| Percorso 1 | 50 | 63 |
| Percorso 2 | 43 | 58 |
| Percorso 4 | 47 | 52 |
| Percorso 13 | 36 | 48 |
| Percorso 14 | 48 | 59 |
| Percorso 15 | 36 | 40 |

Le curve seguono la fucsia e non attraversano altri pallini. I raccordi senza punto di sosta collegano tutte le coppie incidenti attraverso lo stesso vertice: **Torino 19/28/48**, **Percorso 2 11/12/23**, e nel **Percorso 14 1/2/3, 15/16/17, 24/26/30, 30/31/33**. A Torino gli incontri delle strade presso 19, 32 e 45 appartengono ai pallini stessi: non si aggiungono scorciatoie 18–20, 33–45 o 44–47.

Nel Percorso 15, su conferma dell'utente, il collegamento **35–36** percorre la strada grigia esistente anche se la foto non la evidenzia in fucsia. Questa sola eccezione conserva i vertici precedenti della passerella; tutte le altre 39 strade sono confrontate con la traccia fucsia.

### Percorso 15: accesso segreto dopo i capipalestra

Il Percorso 15 è un luogo segreto raggiungibile da **Roma** dopo aver sconfitto **tutti gli otto capipalestra**, incluso quello di Roma. Lo sblocco è personale: le vittorie di G1 non aprono il passaggio per G2. Prima dello sblocco il pulsante non compare e lo store rifiuta entrata, apertura diretta, movimento e attività nel luogo.

«Passaggio segreto» da Roma e «Torna a Roma» dal Percorso 15 sono movimenti e consumano **un'azione** del budget condiviso. La visita conserva le posizioni locali dei due giocatori e non ripristina azioni cambiando vista o ricaricando. «Passaggio di ritorno» apre una schermata da cui riaprire la visita, passare il turno oppure tornare a Roma con un movimento, senza aggiungere un segnalino o coordinate nella mappa principale.

Nel luogo segreto non vengono inventati incontri, NPC o ricompense: le sue interazioni saranno definite dall'utente in seguito. Il salvataggio conserva gli accessi legittimi; una posizione segreta non sbloccata viene riportata a Roma senza azioni aggiuntive.

### Dieci nuove reti: riferimenti del 23 novembre 2026

Le foto «Interazioni» del 23 novembre definiscono **583 punti e 691 collegamenti** per le pitture nuove:

| Mappa | Punti | Collegamenti | Ingresso |
| --- | ---: | ---: | --- |
| Civitavecchia | 45 | 57 | Punto 1 |
| Grosseto | 94 | 108 | Punto 1 |
| Percorso 5 | 44 | 57 | Punto 3 («ingresso da percorso 4») |
| Percorso 6 | 37 | 37 | Punto 1 |
| Percorso 7 | 45 | 51 | Punto 23 (una delle «entrate 23/36») |
| Percorso 8 | 48 | 59 | Punto 1 |
| Luogo leggendario del Percorso 3 | 37 | 42 | Punto 1 |
| Luogo leggendario del Percorso 11 | 64 | 87 | Punto 1 |
| Luogo leggendario del Percorso 12 | 45 | 47 | Punto 1 |
| Nascondiglio del Team Towers | 124 | 146 | Punto 1 |

Le reti sono state ricavate dalle foto in modo semiautomatico. Le cifre blu sono state lette con un classificatore addestrato sulle otto mappe già verificate. Le strade fucsia sono state tracciate seguendone lo scheletro. I raccordi senza pallino collegano tutte le coppie incidenti, come nelle mappe precedenti.

Lo stesso procedimento, applicato alle otto foto di mappe esistenti (Cagliari, Foggia, Milano, Napoli, Palermo, Percorsi 1, 2 e 4), ritrova gli stessi pallini (scarto medio 1–2 px) e le stesse strade. Le uniche strade mancanti sono quelle coperte dalle etichette rosse delle foto. Quelle reti restano invariate.

Casi particolari, da confermare:
- Grosseto salta il numero 39: non viene inventato un punto.
- Il luogo leggendario del Percorso 11 ripete il 63 e salta il 60: il 63 vicino a 59 e 64 diventa **Punto 60**.
- Il Nascondiglio ripete il 120: quello vicino a 65 e 123 diventa **Punto 124**.
- Nel Nascondiglio le strade 58–59, 62–63, 65–124 e 114–115 sono nascoste dai numeri della foto e sono state aggiunte a mano.

I luoghi nascosti con una rete si aprono come mappe locali dopo il passaggio. La Lega di Roma attende ancora la pittura.

### Cinque reti del 24 novembre 2026

| Mappa | Punti | Collegamenti | Ingresso |
| --- | ---: | ---: | --- |
| Percorso 9 | 127 | 151 | Punto 1 («entrate 1/11»); la foto salta il 39 |
| Percorso 10 | 120 | 155 | Punto 1 («1-12 entrata») |
| Percorso 12 | 120 | 149 | Punto 39 («39-31 entrata») |
| Pescara | 54 | 82 | Punto 39 («38-39 entrata»); il Punto 54 non è dipinto e lo disegna il gioco |
| Via Vittoria, terza mappa | 55 | 68 | Punto 31 («entrata da parte 1»), non ancora collegata |

Ogni pittura ha ora la sua rete. Le foto nuove di Venezia, Piacenza, Torino, Reggio Calabria, Roma, Percorsi 14 e 15 e Via Vittoria 2 confermano le reti esistenti: pallini a 1–2 px, nessuna strada in più. Le poche strade che le foto non mostrano sono coperte dalle etichette, tranne il collegamento 35–36 di Via Vittoria 2, che l'utente aveva confermato a parte e resta.

Per il budget di avvio tutte le reti sono scritte in un formato testuale compatto (`src/data/localMaps/codec.ts`: identificatori senza «n», coordinate in millesimi). I valori sono gli stessi, verificati confrontando tutte le mappe prima e dopo la conversione.

### Ultime reti: 28 novembre 2026

Le foto «Interazioni» di Percorso 3, Percorso 11, Pordenone e Lega 2 e le pitture dell'utente definiscono **42 punti e 43 collegamenti**:

| Mappa | Punti | Collegamenti | Ingresso |
| --- | ---: | ---: | --- |
| Percorso 3 | 12 | 12 | Punto 1; il Punto 12 non è dipinto e lo disegna il gioco |
| Percorso 11 | 9 | 9 | Punto 1; il Punto 9 non è dipinto e lo disegna il gioco |
| Pordenone | 12 | 13 | Case dei giocatori ai Punti 1 e 2 (pallini azzurri); laboratorio al 5 |
| Lega, seconda mappa (`Lega_2`, pittura `Lega-2.png`) | 9 | 9 | Punto 9, disegnato dal gioco in cima alla scalinata che sale dalla prima mappa |

Le strade fucsia sono state seguite con `scripts/maps/trace-interaction-roads.py` (centro della linea, Douglas-Peucker) e verificate con `scripts/maps/check-interaction-roads.py`; le posizioni dei pallini sono in `scripts/maps/specs/`. I pallini sul bordo delle pitture dei Percorsi 3 e 11 sono le uscite e non hanno numero. La foto della Lega 2 non ha strade: il corridoio 1-2-3-4-8-7-6-5 segue la pittura e l'ingresso 9 si collega ai Punti 1 e 5. I Punti 1–4 saranno i Superquattro del giocatore 1, sfidabili solo da lui, i Punti 5–8 quelli del giocatore 2; la mappa è registrata per l'editor ma non ancora raggiungibile. La prima mappa della Lega (`Lega-1.png`, un solo pallino, nessuna foto) resta tra le pitture in attesa. Il Percorso 13 è l'unico luogo ancora senza pittura.

**Apertura a Pordenone.** La nuova partita comincia a Pordenone, prima del laboratorio e della mappa principale (`src/data/openingTown.ts`). Ogni giocatore parte da casa propria (giocatore 1 al Punto 1, giocatore 2 al Punto 2) e si muove con le solite due azioni per turno; il laboratorio si apre quando entrambi sono al Punto 5, e dopo gli starter la mappa principale riparte dal giocatore 1 con il turno intero. Durante l'apertura il pulsante «Mappa principale» è disattivato; dopo il laboratorio Pordenone non si riapre e resta il punto di partenza della mappa principale («Prosegui il viaggio»). I salvataggi precedenti senza posizioni a Pordenone riprendono dal laboratorio come prima.

### Strade bloccate: 24 novembre 2026

Una strada bloccata resta disegnata (tratteggio rosso sulla mappa principale e nelle mappe locali) ma non si percorre. I pallini chiusi mostrano una barriera: non ci si entra, ma chi si trova già lì può uscirne. Il pallino d'ingresso di una mappa non si può chiudere. I blocchi valgono per il singolo giocatore che si muove: si riaprono quando soddisfa tutte le condizioni (vittoria della Lega, medaglie indicate, interazioni completate). Un blocco senza condizioni resta chiuso finché la regia non lo disattiva.

| Blocco | Dove | Si apre con |
| --- | --- | --- |
| Percorso 1 – Percorso 15, Grosseto – Percorso 15, Civitavecchia – Roma | mappa principale (linee rosse) | vittoria della Lega |
| Pallino 15 del Percorso 1, pallino 35 di Grosseto, pallini 37 e 45 di Civitavecchia | uscite locali delle stesse strade | vittoria della Lega |
| Porte dei luoghi leggendari dei Percorsi 3, 11 e 12 | mappa principale o pittura del percorso | vittoria della Lega |
| Otto pallini del Nascondiglio (76, 116, 113, 118, 88, 68, 122, 119) | Nascondiglio del Team Towers | postazione del codice (pallino 111) |
| Strada 19–20 | Cagliari | nessuna: strada distrutta |

Prima della Lega Roma si raggiunge dal giro completo: Pescara → Percorso 15 → Roma. Percorso 2 → 4 e Percorso 5 → Grosseto restano aperti. I blocchi stanno nel catalogo delle interazioni (`roadBlocks`), si modificano nella sezione «Strade bloccate» dell'Admin e viaggiano con esportazioni, pacchetti di configurazione e backup.

## Pitture 8K e tasselli

Dal 10 dicembre 2026 le mappe locali vengono dalle pitture 8K dell'utente (10880 × 6120, 16:9). Non si ingrandisce più nulla con Real-ESRGAN.

- **Originali.** Le pitture stanno in `data-source/maps-8k/*.jpg` (fuori dal sito). Non hanno i pallini rossi: il gioco disegna sempre il segnalino di ogni pallino (o il pupazzetto dell'NPC). Le coordinate in percentuale delle reti restano quelle di prima, perché le pitture nuove ricalcano i vecchi tracciati allargati da 5:3 a 16:9.
- **Base.** `public/maps/<nome>.webp`, un quarto dell'8K (2720 × 1530): è il campo `image` di ogni mappa e si scarica per prima.
- **Tasselli.** `npm run maps:build` (`scripts/maps/build-map-images.py`, OpenCV) scrive la base e taglia il livello ×2 (5440 px) in tasselli WebP da 512 px:
  - i tasselli vanno in `public/maps/hd/<nome>/2/<colonna>_<riga>.webp`;
  - le misure di ogni base vanno in `src/data/mapTiles.json`.

  Il livello ×4 (8K pieno) non si pubblica: da solo pesava 131 MiB e superava il limite di 900 MiB di GitHub Pages.
- **In partita.** `src/components/map/HdMapTiles.tsx` usa i tasselli ×2 oltre 1,15 volte la base sullo schermo (per la densità dei pixel) e scarica solo quelli in vista, più uno di margine, sopra la base.
- **Varianti.** Reggio Calabria dopo il terremoto (`doc-reggiocalabria-terremoto`) usa `Reggio_Calabria_terremoto` (`src/data/localMapImages.ts`).
- **Pallini sulle strade (11 dicembre 2026).** Le reti sono state spostate sulle strade dipinte nell'8K con `scripts/maps/road-snap/` (vedi l'intestazione di `net.py`): aggancio automatico, controllo a occhio, correzioni in `overrides.json`, poi ritraccia delle strade. Per una pittura ridipinta si rifà lo stesso giro sulla sola mappa.
- **Spostare i pallini a mano.** Admin acceso → mappa locale → «Sposta pallini»: si trascinano i pallini, «Esporta posizioni» scarica il file e `python3 scripts/maps/road-snap/apply_positions.py <file>` lo rende di gioco.
- **Pitture nuove o ridipinte.** Si mettono in `data-source/maps-8k/` e si lancia `npm run maps:build <nome>`; senza argomenti rifà tutte le mappe e l'intero manifest.

## Dati e salvataggi

`src/data/localMaps.ts` contiene immagini, centri dei pallini, ingresso e collegamenti. Le strade includono solo i vertici intermedi: gli estremi sono i nodi. `src/engine/localMapMovement.ts` calcola adiacenze e percorsi senza dipendere dalla UI.

Lo store conserva `posizioniLocali1` e `posizioniLocali2`, indicizzate per luogo. Queste posizioni non sostituiscono il nodo dei personaggi sulla mappa principale. I vecchi salvataggi vengono accettati senza posizioni locali; un riferimento non valido torna al punto d'ingresso della mappa.

`Reggio_Calabria` corrisponde al luogo di gioco `ReggioCalabria`; `Nascondiglio` al Nascondiglio del Team Towers. `Percorso_15-1.png` usa il passaggio segreto da Roma descritto sopra, senza aggiungere un nodo visibile nella mappa principale. I luoghi senza una delle nuove immagini conservano la schermata preesistente.
