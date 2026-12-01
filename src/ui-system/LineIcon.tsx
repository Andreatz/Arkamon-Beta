import type { CSSProperties } from 'react'
import './lineIcon.css'
/**
 * Icone a tratto dei comandi e delle categorie (29 novembre 2026). Sostituiscono i simboli di
 * testo (⌂ ♟ 🎒 📖 ▦ ✚ ✧…), che ogni sistema disegnava con caratteri diversi e a volte come emoji
 * colorate. Griglia 24×24: prendono colore e misura dal contenitore.
 */
const PATHS: Record<string, readonly string[]> = {
  'icon-home': ['M3.5 11.5 12 4.5l8.5 7', 'M6 10v9.5h12V10', 'M10 19.5v-5h4v5'],
  'icon-team': ['M12 11.2a3.4 3.4 0 1 0 0-6.8 3.4 3.4 0 0 0 0 6.8z', 'M5.5 19.5c.8-3.7 3.3-5.6 6.5-5.6s5.7 1.9 6.5 5.6'],
  'icon-bag': ['M9 7V5.8a3 3 0 0 1 6 0V7', 'M5.5 9.5A2.5 2.5 0 0 1 8 7h8a2.5 2.5 0 0 1 2.5 2.5v10h-13z', 'M9 13.5h6v3.5H9z'],
  'icon-arkadex': ['M12 6.6c-2.1-1.5-4.7-2.1-8-2.1v13c3.3 0 5.9.6 8 2.1 2.1-1.5 4.7-2.1 8-2.1v-13c-3.3 0-5.9.6-8 2.1z', 'M12 6.6v13'],
  'icon-book': ['M6.5 4H18v15.5H6.5A1.5 1.5 0 0 1 5 18V5.5A1.5 1.5 0 0 1 6.5 4z', 'M5 16.5h13', 'M9 8h5.5'],
  'icon-deposit': ['M4 10.5h16v9H4z', 'M4 10.5V8.5A3.5 3.5 0 0 1 7.5 5h9A3.5 3.5 0 0 1 20 8.5v2', 'M10.5 10.5v3h3v-3'],
  'icon-box': ['M4 10.5h16v9H4z', 'M4 10.5V8.5A3.5 3.5 0 0 1 7.5 5h9A3.5 3.5 0 0 1 20 8.5v2', 'M10.5 10.5v3h3v-3'],
  'icon-map': ['M3.5 6.5 9 4.5l6 2 5.5-2v13l-5.5 2-6-2-5.5 2z', 'M9 4.5v13', 'M15 6.5v13'],
  'icon-analysis': ['M10.5 16a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11z', 'M14.6 14.6 20 20'],
  'icon-options': ['M4 7h9', 'M17 7h3', 'M4 17h3', 'M11 17h9', 'M15 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', 'M9 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'],
  'icon-activity': ['M12 3.5l1.9 5.6 5.6 1.9-5.6 1.9-1.9 5.6-1.9-5.6-5.6-1.9 5.6-1.9z'],
  'icon-journal': ['M19.5 4.5C13 5 8.6 9.6 7 16.5l-2 3', 'M7 16.5c5-.6 9-4.6 12.5-12', 'M10.5 12.5h3.5'],
  'icon-chronicles': ['M8 4.5h10a2 2 0 0 1 0 4h-1.5v9a2 2 0 0 1-2 2H6a2 2 0 0 1 0-4h1.5v-9a2 2 0 0 1 .5-2z', 'M10.5 9h3.5', 'M10.5 12.5h3.5'],
  'icon-backup': ['M12 3.5 19 10l-7 10.5L5 10z', 'M5 10h14', 'M9 10l3 10.5L15 10', 'M8.6 6.7 12 10l3.4-3.3'],
  'icon-challenges': ['M14.5 17.5 3 6V3h3l11.5 11.5', 'M13 19l6-6', 'M16 16l4 4', 'M19 21l2-2', 'M14.5 6.5 18 3h3v3l-3.5 3.5', 'M5 14l4 4', 'M7 17l-3 3', 'M3 19l2 2'],
  'icon-shop': ['M4 9.5h16l-1.6-4.5H5.6z', 'M5.5 9.5v10h13v-10', 'M10 19.5v-5h4v5'],
  'category-all': ['M5 5h5.5v5.5H5z', 'M13.5 5H19v5.5h-5.5z', 'M5 13.5h5.5V19H5z', 'M13.5 13.5H19V19h-5.5z'],
  'category-heal': ['M9.5 4.5h5v5h5v5h-5v5h-5v-5h-5v-5h5z'],
  'category-status': ['M11 3.5l1.7 5 5 1.7-5 1.7-1.7 5-1.7-5-5-1.7 5-1.7z', 'M18.5 15v4.5', 'M16.25 17.25h4.5'],
  'category-capture': ['M8.5 7.5h7', 'M9.5 7.5 8 4.5h8l-1.5 3', 'M9 7.5C5.6 10 5 13.8 6 16.8c.8 2.3 3 3.7 6 3.7s5.2-1.4 6-3.7c1-3-.4-6.8-3.8-9.3', 'M12 12.5v3'],
  'category-tools': ['M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.4-3.4a5.5 5.5 0 0 1-7.3 7.3l-6.3 6.3a2 2 0 0 1-2.8-2.8l6.3-6.3a5.5 5.5 0 0 1 7.3-7.3z'],
}

export function hasLineIcon(id: string): boolean {
  return id in PATHS
}

/**
 * Il disegno è una maschera (immagine SVG in data URI) colorata con `currentColor`: niente elementi
 * `<svg>` nel DOM, come per il resto dell'interfaccia dopo la rimozione della modalità SVG.
 */
const MASKS = new Map<string, string>()
function iconMask(id: string): string | undefined {
  const paths = PATHS[id]
  if (!paths) return undefined
  let mask = MASKS.get(id)
  if (!mask) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${paths.map(d => `<path d="${d}"/>`).join('')}</svg>`
    mask = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
    MASKS.set(id, mask)
  }
  return mask
}

export function LineIcon({ id, className = '' }: { id: string; className?: string }) {
  const mask = iconMask(id)
  if (!mask) return null
  return <span className={`line-icon ${className}`} aria-hidden="true" data-line-icon={id} style={{ '--line-icon-mask': mask } as CSSProperties} />
}
