import { useRef, useState } from 'react'
import type { MouseEvent, PointerEvent } from 'react'

/**
 * Scambio di posti trascinando con il puntatore (7 dicembre 2026, sera, richiesta dell'utente).
 *
 * Il trascinamento nativo dell'HTML non arriva alla pagina nella versione desktop (Windows lo intercetta),
 * quindi lo scambio usa gli eventi del puntatore: si preme su un posto, si trascina oltre 8 px e si rilascia
 * su un altro posto (`data-swap-index`). Un clic senza trascinamento resta un clic normale.
 */
export function usePointerSwap(enabled: boolean, onSwap: (from: number, to: number) => void) {
  const [from, setFrom] = useState<number | null>(null)
  const [over, setOver] = useState<number | null>(null)
  const start = useRef<{ index: number; x: number; y: number; pointerId: number; dragging: boolean } | null>(null)
  const suppressClick = useRef(false)

  const indexAt = (x: number, y: number): number | null => {
    const element = document.elementFromPoint(x, y)?.closest('[data-swap-index]')
    const value = element?.getAttribute('data-swap-index')
    return value == null ? null : Number(value)
  }
  const reset = () => { start.current = null; setFrom(null); setOver(null) }

  const handlers = (index: number) => ({
    'data-swap-index': index,
    'data-swap-source': from === index || undefined,
    'data-drop-target': over === index || undefined,
    draggable: false,
    onDragStart: (event: { preventDefault: () => void }) => event.preventDefault(),
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (!enabled || event.button !== 0) return
      start.current = { index, x: event.clientX, y: event.clientY, pointerId: event.pointerId, dragging: false }
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const current = start.current
      if (!current || current.pointerId !== event.pointerId) return
      if (!current.dragging) {
        if (Math.hypot(event.clientX - current.x, event.clientY - current.y) < 8) return
        current.dragging = true
        try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* il puntatore è già stato rilasciato */ }
        setFrom(current.index)
      }
      const target = indexAt(event.clientX, event.clientY)
      setOver(target !== null && target !== current.index ? target : null)
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => {
      const current = start.current
      if (!current || current.pointerId !== event.pointerId) return
      const target = current.dragging ? indexAt(event.clientX, event.clientY) : null
      if (current.dragging) suppressClick.current = true
      reset()
      if (target !== null && target !== current.index) onSwap(current.index, target)
    },
    onPointerCancel: reset,
    onClickCapture: (event: MouseEvent<HTMLElement>) => {
      if (!suppressClick.current) return
      suppressClick.current = false
      event.preventDefault()
      event.stopPropagation()
    },
  })

  return { dragging: from !== null, from, over, handlers }
}
