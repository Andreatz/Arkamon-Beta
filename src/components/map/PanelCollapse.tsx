import type { ReactNode } from 'react'
import './panelCollapse.css'

/**
 * Pannelli delle mappe riducibili a icona (5 dicembre 2026, come la squadra della mappa locale): la linguetta
 * con la freccia, appesa al bordo del pannello rivolto verso il centro dello schermo (`edge`: sotto per i
 * pannelli in alto, sopra per quelli in basso), lo riduce; l'icona lo riapre. Ridisegnata il
 * 5 dicembre 2026 (richiesta dell'utente: il tondo «–» sporgente non piaceva). La preferenza sta in
 * `settings/localMapView.ts`.
 */
export function MinimizeButton({ label, onClick, edge = 'bottom' }: { label: string; onClick: () => void; edge?: 'top' | 'bottom' }) {
  return <button type="button" className="arka-panel-minimize" data-edge={edge} aria-expanded="true" aria-label={`Riduci a icona: ${label}`} title="Riduci a icona" onClick={onClick}>
    <svg viewBox="0 0 12 8" aria-hidden="true" focusable="false"><path d="M1.5 6.5 6 2l4.5 4.5" /></svg>
  </button>
}

export function PanelIcon({ label, onClick, children, className = '' }: { label: string; onClick: () => void; children?: ReactNode; className?: string }) {
  return <button type="button" className={`arka-panel-icon ${className}`} aria-expanded="false" aria-label={`Mostra: ${label}`} title={`Mostra: ${label}`} onClick={onClick}>
    {children ?? <strong>{label}</strong>}
  </button>
}
