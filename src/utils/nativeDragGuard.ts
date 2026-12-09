/**
 * Trascinamenti nativi del browser (9 dicembre 2026, segnalazione dell'utente: nell'app desktop la borsa
 * a volte non risponde e il gioco «si ricarica»).
 *
 * Un clic con un minimo spostamento su un'immagine (per esempio il ritratto di un compagno nella borsa) avvia
 * il trascinamento nativo dell'immagine: il clic non arriva al pulsante e, se l'immagine viene lasciata sulla
 * pagina, la finestra naviga verso il file dell'immagine e il gioco sparisce. Nell'app desktop il trascinamento
 * nativo è spento a livello di finestra (`dragDropEnabled: false`), quindi la navigazione la decide la pagina.
 *
 * Il gioco non usa il trascinamento nativo (i compagni si riordinano con il puntatore, `usePointerSwap`):
 * immagini e collegamenti non si trascinano, e nessun oggetto lasciato sulla pagina la fa navigare.
 */
export function installNativeDragGuard(target: Pick<Window, 'addEventListener' | 'removeEventListener'> = window): () => void {
  const onDragStart = (event: DragEvent) => {
    const element = event.target as Partial<Pick<Element, 'closest'>> | null
    if (typeof element?.closest !== 'function') return
    const source = element.closest('img, a, svg')
    if (source && source.getAttribute('draggable') !== 'true') event.preventDefault()
  }
  const onDragOver = (event: DragEvent) => { event.preventDefault() }
  const onDrop = (event: DragEvent) => { event.preventDefault() }
  target.addEventListener('dragstart', onDragStart, true)
  target.addEventListener('dragover', onDragOver)
  target.addEventListener('drop', onDrop)
  return () => {
    target.removeEventListener('dragstart', onDragStart, true)
    target.removeEventListener('dragover', onDragOver)
    target.removeEventListener('drop', onDrop)
  }
}
