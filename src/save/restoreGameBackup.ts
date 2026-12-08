import { useGameStore } from '@/store/gameStore'
import { stateFromValidatedBackup, serializeGameBackup, validateGameBackup, type GameBackupPreview } from './gameBackup'
import { GAME_SAVE_STORAGE_KEY, PREVIOUS_BACKUP_STORAGE_KEY, serializeGameState } from './gamePersistence'
import { INTERACTION_STORAGE_KEY, useInteractionStore } from '@/interactions/interactionStore'
import { BUILT_IN_REVISION, withBuiltInContent, withRequiredBuiltIns } from '@/interactions/builtInCatalog'
import type { InteractionCatalog, InteractionDefinition, RoadBlockDefinition } from '@/interactions/types'
import { GAME_DATA_VERSION } from '@/data/trainerMigration'
import { BATTLE_ARCHIVE_STORAGE_KEY, useBattleArchiveStore } from '@/components/battle/battleArchiveStore'
import { isCampaignWritable, sessionOwnershipMessage } from '@/session/sessionOwnership'
import { BACKUP_RESTORE_JOURNAL_KEY, backupRestoreStorage, prepareBackupRestore, finishBackupRestore, rollbackBackupRestore, useBackupRestoreRecoveryStatus, type RestoreEntry } from './restoreJournal'
import { cancelPendingRecoveryCopy } from './durableWrites'
import { isUiStudioPreview } from '@/ui-studio/previewMode'
import { interactionRecoveryMessage, useInteractionRecoveryStatus } from '@/interactions/interactionRecovery'

type BackupStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
export type GameBackupRestoreResult = { ok: true; previousBackup: string } | { ok: false; error: string }

/**
 * Il catalogo del backup nella forma dello store: un backup senza strade bloccate conserva quelle attuali,
 * e uno precedente ai contenuti del gioco li riceve come un catalogo importato.
 */
function storedBackupCatalog(catalog: InteractionCatalog | undefined): { interactions: InteractionDefinition[]; roadBlocks: RoadBlockDefinition[] } | undefined {
  if (!catalog) return undefined
  const roadBlocks = catalog.roadBlocks ?? useInteractionStore.getState().roadBlocks
  const interactions = catalog.roadBlocks ? catalog.interactions : withRequiredBuiltIns(catalog.interactions, roadBlocks)
  return withBuiltInContent({ interactions, roadBlocks }, catalog.builtInRevision ?? 0)
}

/** Write durable data first, then publish one in-memory state update. Failed writes leave the game untouched. */
export function restoreGameBackup(preview: GameBackupPreview, storage?: BackupStorage): GameBackupRestoreResult {
  if (isUiStudioPreview()) return { ok: false, error: 'Il ripristino dei backup è disponibile nella partita. Questa anteprima non modifica i salvataggi.' }
  if (useInteractionRecoveryStatus.getState().recovery) return { ok: false, error: interactionRecoveryMessage }
  if (!isCampaignWritable()) return { ok: false, error: sessionOwnershipMessage() }
  if (useGameStore.getState().challengeContext) return { ok: false, error: 'Torna alla campagna prima di ripristinare un backup.' }
  const restored = stateFromValidatedBackup(preview)
  if (!restored) return { ok: false, error: 'Il backup non è più valido. Riapri il file e controlla l’anteprima.' }
  const revalidated = validateGameBackup(preview.source)
  if (!revalidated.ok) return { ok: false, error: revalidated.error }
  const catalog = storedBackupCatalog(revalidated.preview.interactionCatalog)
  const archive = revalidated.preview.battleArchive
  const state = useGameStore.getState()
  restored.audioMuted = state.audioMuted
  const target = backupRestoreStorage(storage)
  cancelPendingRecoveryCopy()
  // 8 dicembre 2026 (segnalazione dell'utente: «Spazio di salvataggio non disponibile» caricando uno slot). Il ripristino scrive
  // in localStorage la partita sostituita, il catalogo, l'archivio delle battaglie e il journal con i valori di prima e di dopo:
  // con un archivio lungo si supera il limite del browser. Se lo spazio manca si riprova più leggeri: prima la partita
  // sostituita senza archivio delle battaglie, poi anche senza sostituire l'archivio (restano le battaglie della partita attuale).
  const attempts = [{ previousArchive: true, restoreArchive: true }, { previousArchive: false, restoreArchive: true }, ...(archive ? [{ previousArchive: false, restoreArchive: false }] : [])]
  let previousBackup = ''
  let entries: RestoreEntry[] | null = null
  let written = false
  let restoredArchive = false
  for (const attempt of attempts) {
    try {
      previousBackup = serializeGameBackup(state, new Date(), useInteractionStore.getState().interactions,
        attempt.previousArchive ? useBattleArchiveStore.getState() : undefined, useInteractionStore.getState().roadBlocks)
    } catch (cause) { return { ok: false, error: cause instanceof Error ? `Impossibile conservare la partita precedente: ${cause.message}` : 'Impossibile conservare la partita precedente. Nessun dato è stato sostituito.' } }
    const withArchive = !!archive && attempt.restoreArchive
    entries = null
    try {
      entries = prepareBackupRestore(target, [
        { key: PREVIOUS_BACKUP_STORAGE_KEY, after: previousBackup },
        ...(catalog ? [{ key: INTERACTION_STORAGE_KEY, after: JSON.stringify({ state: { ...catalog, dataVersion: GAME_DATA_VERSION, builtInRevision: BUILT_IN_REVISION }, version: 0 }) }] : []),
        ...(withArchive ? [{ key: BATTLE_ARCHIVE_STORAGE_KEY, after: JSON.stringify({ state: archive, version: 1 }) }] : []),
        { key: GAME_SAVE_STORAGE_KEY, after: JSON.stringify({ state: serializeGameState(restored), version: 0 }) },
      ])
      for (const entry of entries) target.setItem(entry.key, entry.after)
      written = true
      restoredArchive = withArchive
      break
    } catch {
      // Senza voci il journal non è stato scritto: se ne esiste già uno da recuperare non si riprova, altrimenti mancava lo spazio.
      if (!entries) {
        if (target.getItem(BACKUP_RESTORE_JOURNAL_KEY)) return { ok: false, error: 'Un caricamento precedente è rimasto a metà: riapri il gioco per completarlo, poi riprova. La partita attuale non è stata sostituita.' }
        continue
      }
      try { rollbackBackupRestore(target, entries) } catch {
        useBackupRestoreRecoveryStatus.setState({ error: 'Ripristino interrotto: rileggi la sessione per recuperare il journal prima di proseguire.' })
        return { ok: false, error: 'Spazio di salvataggio non disponibile. La partita attuale non è stata sostituita; libera spazio o scarica prima un backup.' }
      }
    }
  }
  if (!written || !entries) {
    return { ok: false, error: 'Spazio di salvataggio non disponibile. La partita attuale non è stata sostituita; libera spazio o scarica prima un backup.' }
  }
  try { finishBackupRestore(target, entries) } catch {
    // The restored campaign is complete, but no later action may make the
    // still-pending journal ambiguous before recovery clears it.
    useBackupRestoreRecoveryStatus.setState({ error: 'La partita è stata ripristinata. Rileggi la sessione per completare la pulizia del journal prima di proseguire.' })
  }
  const options = useGameStore.persist.getOptions()
  const persistence = options.storage
  const interactionPersistence = useInteractionStore.persist.getOptions().storage
  const archivePersistence = useBattleArchiveStore.persist.getOptions().storage
  if (persistence) {
    // Zustand normally writes after notifying subscribers. The durable write above is already complete.
    useGameStore.persist.setOptions({ storage: { ...persistence, setItem: () => undefined } })
  }
  if (catalog && interactionPersistence) useInteractionStore.persist.setOptions({ storage: { ...interactionPersistence, setItem: () => undefined } })
  if (restoredArchive && archivePersistence) useBattleArchiveStore.persist.setOptions({ storage: { ...archivePersistence, setItem: () => undefined } })
  try {
    if (catalog) useInteractionStore.setState({ interactions: catalog.interactions, roadBlocks: catalog.roadBlocks })
    if (restoredArchive) useBattleArchiveStore.setState({ ...archive!, storageWarning: null })
    useGameStore.setState({ ...restored, campaignRevision: state.campaignRevision + 1, saveRecoveryWarnings: [...preview.warnings] })
  } finally {
    if (persistence) useGameStore.persist.setOptions({ storage: persistence })
    if (catalog && interactionPersistence) useInteractionStore.persist.setOptions({ storage: interactionPersistence })
    if (restoredArchive && archivePersistence) useBattleArchiveStore.persist.setOptions({ storage: archivePersistence })
  }
  return { ok: true, previousBackup }
}

export function readPreviousGameBackup(storage?: BackupStorage): string | null {
  if (isUiStudioPreview()) return null
  try { return (storage ?? localStorage).getItem(PREVIOUS_BACKUP_STORAGE_KEY) } catch { return null }
}

export function downloadGameBackup(text: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
