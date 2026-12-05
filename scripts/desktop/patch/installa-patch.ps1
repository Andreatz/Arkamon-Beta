# Patch di Arkamon per Windows: sostituisce il programma installato con la versione nuova
# e copia le risorse cambiate. Salvataggi e slot restano dove sono (dati dell'utente di WebView2).
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$newExe = Join-Path $here 'Arkamon.exe'

function Fine($testo, $codice) { Write-Host ''; Write-Host $testo; Write-Host ''; Read-Host 'Premi Invio per chiudere'; exit $codice }

Write-Host 'Patch di Arkamon'
Get-Content (Join-Path $here 'versione.txt') -ErrorAction SilentlyContinue | ForEach-Object { Write-Host "  $_" }
Write-Host ''
if (-not (Test-Path $newExe)) { Fine 'Manca Arkamon.exe accanto a questo file: estrai tutto lo zip in una cartella e riprova.' 1 }

# Cartella d'installazione: dal registro di Windows, poi la cartella predefinita, poi a mano.
$cartella = $null
foreach ($radice in 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall', 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall', 'HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall') {
  if ($cartella) { break }
  Get-ChildItem $radice -ErrorAction SilentlyContinue | ForEach-Object {
    $voce = Get-ItemProperty $_.PSPath -ErrorAction SilentlyContinue
    if (-not $cartella -and $voce.DisplayName -eq 'Arkamon') {
      if ($voce.InstallLocation) { $cartella = $voce.InstallLocation.Trim('"') }
      elseif ($voce.UninstallString) { $cartella = Split-Path -Parent ($voce.UninstallString.Trim('"')) }
    }
  }
}
if (-not $cartella -or -not (Test-Path $cartella)) { $cartella = Join-Path $env:LOCALAPPDATA 'Arkamon' }
if (-not (Test-Path $cartella)) {
  Add-Type -AssemblyName System.Windows.Forms
  $dialogo = New-Object System.Windows.Forms.FolderBrowserDialog
  $dialogo.Description = 'Scegli la cartella dove è installato Arkamon'
  if ($dialogo.ShowDialog() -ne 'OK') { Fine 'Nessuna cartella scelta: la patch non è stata applicata.' 1 }
  $cartella = $dialogo.SelectedPath
}

# Il programma installato: l'unico .exe che non sia il disinstallatore.
$vecchio = Get-ChildItem $cartella -Filter *.exe | Where-Object { $_.Name -notmatch '^(uninstall|unins)' } | Select-Object -First 1
if (-not $vecchio) { Fine "In $cartella non trovo Arkamon installato. Installa prima il gioco con l'installer completo." 1 }
Write-Host "Arkamon installato in: $cartella"

$nome = [System.IO.Path]::GetFileNameWithoutExtension($vecchio.Name)
while (Get-Process -Name $nome -ErrorAction SilentlyContinue) {
  Read-Host 'Arkamon è aperto: chiudilo e premi Invio per continuare'
}

try {
  Copy-Item $vecchio.FullName ($vecchio.FullName + '.prima-della-patch') -Force
  Copy-Item $newExe $vecchio.FullName -Force
  $risorse = Join-Path $here 'assets'
  $copiate = 0
  if (Test-Path $risorse) {
    Get-ChildItem $risorse -Recurse -File | ForEach-Object {
      $relativo = $_.FullName.Substring($risorse.Length).TrimStart('\')
      $destinazione = Join-Path (Join-Path $cartella 'assets') $relativo
      New-Item -ItemType Directory -Force -Path (Split-Path -Parent $destinazione) | Out-Null
      Copy-Item $_.FullName $destinazione -Force
      $copiate++
    }
  }
} catch {
  Fine "La patch non è riuscita: $($_.Exception.Message)`nSe Windows nega l'accesso, fai clic destro su Installa-patch.cmd e scegli «Esegui come amministratore»." 1
}

Write-Host "Programma aggiornato. Risorse copiate: $copiate."
Write-Host "La versione precedente resta in $($vecchio.Name).prima-della-patch: per tornare indietro rinominala in $($vecchio.Name)."
Fine 'Patch applicata. Avvia Arkamon come al solito: partita e slot di salvataggio sono quelli di prima.' 0
