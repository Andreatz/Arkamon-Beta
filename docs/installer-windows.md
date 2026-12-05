# Installer Windows (29 novembre 2026)

L'installer si costruisce su GitHub con `.github/workflows/windows-installer.yml` (Windows, Tauri 2, NSIS):

- a ogni push sul ramo `claude/installer-windows`;
- dopo il merge su `main`, da **Actions → Installer Windows → Run workflow**.

Il file `Arkamon_<versione>_x64-setup.exe` si scarica dagli artefatti della corsa (`Arkamon-installer-windows`, uno zip con l'.exe). La prima build del 29 novembre pesa 871 MiB e ha richiesto circa 30 minuti, 17 dei quali per scaricare il repository.

## Cosa contiene

La build è `npm run build:desktop` impacchettata da Tauri:

- **Nell'installer:** interfaccia, mappe, sfondi, audio, sprite di spalle e tutti i ritratti frontali delle 206 specie, anche quelli che il sito carica dalla rete (`allFrontLocal`). Il tetto di 900 MiB vale solo per GitHub Pages: la build desktop ha un tetto separato di 4 GiB (`MAX_DESKTOP_BYTES` in `scripts/package-web-assets.mjs`).
- **Scaricati durante il gioco:** animazioni delle creature ed effetti delle mosse, presi dalla revisione fissata in `src/data/media-release.json`. Senza connessione, al posto delle animazioni compare il ritratto statico e le mosse non hanno effetti visivi.

## Installazione

- L'installer è in italiano e installa per l'utente corrente, senza permessi di amministratore.
- Su Windows 10/11 WebView2 è già presente; se manca, l'installer lo scarica.
- L'installer non è firmato. SmartScreen può mostrare «Windows ha protetto il PC»: scegliere «Ulteriori informazioni» e poi «Esegui comunque».
- Il salvataggio della versione desktop è separato da quello del sito: per portare una campagna si usa il backup (Partita → Salvataggio).

## Patch (5 dicembre 2026)

Per aggiornare un gioco già installato senza riscaricare l'installer completo: `.github/workflows/windows-patch.yml` (push sul ramo `claude/patch-windows` oppure **Actions → Patch Windows → Run workflow** con il commit dell'installer già distribuito). L'artefatto `Arkamon-patch-windows` contiene:

- `Arkamon.exe`: il programma nuovo (interfaccia, regole e dati di gioco sono dentro l'eseguibile);
- `assets/`: solo i file di `public/` cambiati dal commit di partenza;
- `Installa-patch.cmd` e `installa-patch.ps1`: trovano la cartella d'installazione (registro di Windows, poi `%LOCALAPPDATA%\Arkamon`, poi a mano), aspettano che il gioco sia chiuso, conservano il programma precedente come `*.exe.prima-della-patch` e copiano i file;
- `LEGGIMI.txt` e `versione.txt`.

Salvataggi e slot stanno nei dati di WebView2 dell'utente e non cambiano. Una patch vale per chi ha installato il commit indicato come partenza (o una patch successiva a quel commit): se sono cambiate risorse in `public/` dopo, vanno incluse ripartendo dal commit giusto.
