import { useCallback, useEffect, useState } from 'react'
import { ArkaButton, ArkaPanel } from '@/ui-system/primitives'
import { useConfirmDialog } from '@/components/ui/ConfirmDialog'
import './saveSlots.css'
import { listSlots, loadFromSlot, SAVE_SLOT_COUNT, saveToSlot, indexedDbSlots, type SaveSlotRecord } from './saveSlots'

const when = (iso: string) => new Date(iso).toLocaleString('it-IT', { dateStyle: 'medium', timeStyle: 'short' })

/**
 * Slot di salvataggio (5 dicembre 2026). `manage`: salva, carica ed elimina (menu Partita → Salvataggio);
 * `load`: solo caricamento (titolo). `onLoaded` riceve il controllo dopo un caricamento riuscito.
 */
export function SaveSlotsPanel({ mode = 'manage', onLoaded }: { mode?: 'manage' | 'load'; onLoaded?: () => void }) {
  const [slots, setSlots] = useState<SaveSlotRecord[] | null>(null)
  const [names, setNames] = useState<Record<number, string>>({})
  const [busy, setBusy] = useState<number | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirm, confirmDialog] = useConfirmDialog()
  const refresh = useCallback(() => listSlots().then(setSlots, (cause: unknown) => { setSlots([]); setError(cause instanceof Error ? cause.message : 'Non riesco a leggere gli slot.') }), [])
  useEffect(() => { void refresh() }, [refresh])

  const save = async (slot: number, existing?: SaveSlotRecord) => {
    if (existing && !await confirm({ title: `Salva nello slot ${slot}`, message: `«${existing.name}» del ${when(existing.savedAt)} verrà sostituito dalla partita attuale.`, confirmLabel: 'Sostituisci', danger: true })) return
    setBusy(slot); setError(null); setMessage(null)
    try {
      const record = await saveToSlot(slot, names[slot] ?? existing?.name ?? '')
      setMessage(`Partita salvata nello slot ${slot}: «${record.name}».`)
      await refresh()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Salvataggio non riuscito. Riprova.') }
    finally { setBusy(null) }
  }
  const load = async (record: SaveSlotRecord) => {
    if (!await confirm({ title: `Carica «${record.name}»`, message: 'La partita attuale verrà sostituita. Ne resta una copia nel «salvataggio precedente», scaricabile da Partita → Salvataggio.', confirmLabel: 'Carica' })) return
    setBusy(record.slot); setError(null); setMessage(null)
    const result = await loadFromSlot(record.slot).catch((cause: unknown) => ({ ok: false as const, error: cause instanceof Error ? cause.message : 'Caricamento non riuscito.' }))
    setBusy(null)
    if (!result.ok) { setError(result.error); return }
    setMessage(`Caricato «${record.name}».`)
    onLoaded?.()
  }
  const remove = async (record: SaveSlotRecord) => {
    if (!await confirm({ title: `Elimina «${record.name}»`, message: 'Lo slot verrà svuotato. La partita in corso non cambia.', confirmLabel: 'Elimina', danger: true })) return
    try { await indexedDbSlots().remove(record.slot); await refresh() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Non riesco a eliminare lo slot.') }
  }

  const bySlot = new Map((slots ?? []).map((record) => [record.slot, record]))
  const numbers = Array.from({ length: SAVE_SLOT_COUNT }, (_, index) => index + 1).filter((slot) => mode === 'manage' || bySlot.has(slot))
  return <section aria-label="Slot di salvataggio" className="save-slots grid gap-3">
    {mode === 'manage' && <header className="grid gap-1">
      <h3 className="arka-ds-card-title">Slot di salvataggio</h3>
      <p className="arka-ds-note">Il gioco salva da solo ad ogni azione. Negli slot conservi delle copie con un nome, da ricaricare quando vuoi, anche dal titolo. Restano su questo computer.</p>
    </header>}
    {slots === null && <p className="arka-ds-note" role="status">Lettura degli slot…</p>}
    {slots !== null && mode === 'load' && !numbers.length && <p className="arka-ds-note">Nessuno slot salvato. Salva dal menu Partita → Salvataggio durante il gioco.</p>}
    {slots !== null && <ol className="grid gap-2 md:grid-cols-2" role="list">
      {numbers.map((slot) => {
        const record = bySlot.get(slot)
        return <li key={slot}><ArkaPanel as="article" density="compact" className="grid gap-2" data-save-slot={slot} data-filled={!!record || undefined}>
          <p className="arka-ds-kicker">Slot {slot}</p>
          {record ? <>
            <h4 className="arka-ds-card-title">{record.name}</h4>
            <p className="arka-ds-note">{when(record.savedAt)}{record.summary.battle ? ' · in battaglia' : ''}</p>
            <ul className="arka-ds-text" role="list">{record.summary.players.map((player, index) => <li key={index}>
              <strong>{player.name}</strong>{index + 1 === record.summary.activePlayer ? ' (di turno)' : ''}: {player.location}, {player.medals} medaglie, {player.team} in squadra{player.level ? `, livello massimo ${player.level}` : ''}
            </li>)}</ul>
          </> : <p className="arka-ds-note">Vuoto</p>}
          {mode === 'manage' && <label className="arka-ds-text grid gap-1">Nome
            <input className="save-slot-name" maxLength={40} placeholder={record?.name ?? `Salvataggio ${slot}`} value={names[slot] ?? ''}
              onChange={(event) => setNames((current) => ({ ...current, [slot]: event.target.value }))} />
          </label>}
          <div className="flex flex-wrap gap-2">
            {mode === 'manage' && <ArkaButton tone="primary" disabled={busy !== null} onClick={() => void save(slot, record)}>{busy === slot ? 'Salvataggio…' : record ? 'Sovrascrivi' : 'Salva qui'}</ArkaButton>}
            {record && <ArkaButton tone={mode === 'load' ? 'primary' : undefined} disabled={busy !== null} onClick={() => void load(record)}>Carica</ArkaButton>}
            {record && mode === 'manage' && <ArkaButton tone="ghost" disabled={busy !== null} onClick={() => void remove(record)}>Elimina</ArkaButton>}
          </div>
        </ArkaPanel></li>
      })}
    </ol>}
    {error && <p role="alert" className="arka-ds-text">{error}</p>}
    {message && <p role="status" className="arka-ds-text">{message}</p>}
    {confirmDialog}
  </section>
}
