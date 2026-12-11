import { useRef, useState } from 'react'
import { getLocalMap } from '@/data/localMaps'
import { countMovedNodes, exportNodePositions, useNodePositionStore, type NodePosition } from '@/settings/nodePositionStore'

/**
 * Barra della regia per spostare i pallini (11 dicembre 2026, richiesta dell'utente).
 * Si vede solo con l'Admin acceso (Ctrl+Shift+A). «Sposta pallini» rende trascinabili i pallini della mappa locale;
 * «Esporta posizioni» scarica il file da consegnare a Claude per farle diventare quelle del gioco.
 */
export function NodePositionEditor({ mapId }: { mapId: string }) {
  const editing = useNodePositionStore((s) => s.editing)
  const positions = useNodePositionStore((s) => s.positions)
  const setEditing = useNodePositionStore((s) => s.setEditing)
  const resetMap = useNodePositionStore((s) => s.resetMap)
  const importPositions = useNodePositionStore((s) => s.importPositions)
  const [message, setMessage] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const here = countMovedNodes(positions, getLocalMap, mapId)
  const total = countMovedNodes(positions, getLocalMap)
  const exportText = () => JSON.stringify(exportNodePositions(positions, getLocalMap), null, 2)

  const download = () => {
    const url = URL.createObjectURL(new Blob([exportText()], { type: 'application/json' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `arkamon-pallini-${new Date().toISOString().slice(0, 10)}.json`
    anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setMessage(`File scaricato: ${total} ${total === 1 ? 'pallino spostato' : 'pallini spostati'}.`)
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(exportText())
      setMessage('Posizioni copiate negli appunti.')
    } catch {
      setMessage('Copia non riuscita: usa «Esporta posizioni».')
    }
  }

  return <section className="node-position-editor" data-node-position-editor={editing ? 'editing' : 'idle'} aria-label="Posizione dei pallini">
    <button type="button" aria-pressed={editing} onClick={() => { setEditing(!editing); setMessage(null) }}>
      {editing ? 'Fine spostamento' : 'Sposta pallini'}
    </button>
    {editing && <>
      <p>Trascina i pallini sulle strade. La rotellina ingrandisce, trascinando il fondo sposti la vista.</p>
      <p data-node-position-count>{here} spostati qui · {total} in tutto</p>
      <div className="node-position-editor-actions">
        <button type="button" disabled={!total} onClick={download}>Esporta posizioni</button>
        <button type="button" disabled={!total} onClick={() => void copy()}>Copia</button>
        <button type="button" onClick={() => fileInput.current?.click()}>Importa…</button>
        <button type="button" disabled={!here} onClick={() => {
          if (window.confirm('Riportare tutti i pallini di questa mappa alla posizione del gioco?')) resetMap(mapId)
        }}>Ripristina mappa</button>
      </div>
      <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={(event) => {
        const file = event.target.files?.[0]
        event.target.value = ''
        if (!file) return
        void file.text().then((text) => {
          const parsed = JSON.parse(text) as { maps?: Record<string, Record<string, NodePosition>> }
          importPositions(parsed.maps ?? {})
          setMessage('Posizioni importate.')
        }).catch(() => setMessage('File non valido.'))
      }} />
    </>}
    {message && <p role="status">{message}</p>}
  </section>
}
