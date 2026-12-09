import { describe, expect, it } from 'vitest'
import { installNativeDragGuard } from './nativeDragGuard'

/** Elemento finto: `closest` restituisce l'antenato trascinabile, come nel DOM vero. */
const fakeElement = (ancestor: { getAttribute: (name: string) => string | null } | null) => ({ closest: () => ancestor })

const fire = (type: string, target: EventTarget) => {
  const event = new Event(type, { cancelable: true })
  target.dispatchEvent(event)
  return event.defaultPrevented
}

describe('trascinamenti nativi (9 dicembre 2026)', () => {
  it('un\'immagine non si trascina e nulla lasciato sulla pagina la fa navigare', () => {
    const page = new EventTarget()
    const uninstall = installNativeDragGuard(page as unknown as Window)
    const image = fakeElement({ getAttribute: () => null })
    const event = new Event('dragstart', { cancelable: true })
    Object.defineProperty(event, 'target', { value: image })
    page.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    expect(fire('dragover', page)).toBe(true)
    expect(fire('drop', page)).toBe(true)
    uninstall()
    expect(fire('drop', page)).toBe(false)
  })

  it('un elemento dichiarato trascinabile e il testo restano trascinabili', () => {
    const page = new EventTarget()
    const uninstall = installNativeDragGuard(page as unknown as Window)
    for (const target of [fakeElement({ getAttribute: () => 'true' }), fakeElement(null)]) {
      const event = new Event('dragstart', { cancelable: true })
      Object.defineProperty(event, 'target', { value: target })
      page.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(false)
    }
    uninstall()
  })
})
