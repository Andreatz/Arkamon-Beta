# Installer Mac (5 dicembre 2026)

L'installer si costruisce su GitHub con `.github/workflows/mac-installer.yml` (macOS, Tauri 2):

- a ogni push sul ramo `claude/installer-mac`;
- dopo il merge su `main`, da **Actions → Installer Mac → Run workflow**.

Il file `Arkamon_<versione>_universal.dmg` si scarica dagli artefatti della corsa (`Arkamon-installer-mac`, uno zip con il .dmg). L'app è universale: funziona sui Mac con Apple Silicon e su quelli Intel, da macOS 11.

## Cosa contiene

La stessa build desktop dell'[installer Windows](installer-windows.md) (`npm run build:desktop` impacchettata da Tauri), con le stesse risorse incluse e scaricate durante il gioco. Icone: `src-tauri/icons/icon.icns` (bundle) e `icon.png` (finestra, richiesta da Tauri su macOS), ricavate da `icon.ico`.

## Installazione

- Aprire il .dmg e trascinare **Arkamon** su **Applicazioni**.
- L'app è firmata solo «ad hoc» (`signingIdentity: "-"`), senza certificato Apple né notarizzazione. Al primo avvio macOS la blocca: aprire **Impostazioni di Sistema → Privacy e sicurezza** e scegliere **Apri comunque** (su macOS 14 e precedenti basta anche clic destro sull'app → **Apri**).
- Se macOS dice che l'app «è danneggiata», da Terminale: `xattr -dr com.apple.quarantine /Applications/Arkamon.app`.
- Il salvataggio della versione desktop è separato da quello del sito: per portare una campagna si usa il backup (Partita → Salvataggio).
