import type { ReactNode } from 'react'
import './panelCollapse.css'

/**
 * Pannelli delle mappe riducibili a icona (5 dicembre 2026, come la squadra della mappa locale): il tondo «–»
 * nell'angolo del pannello lo riduce, l'icona lo riapre. La preferenza sta in `settings/localMapView.ts`.
 */
export function MinimizeButton({ label, onClick }: { label: string; onClick: () => void }) {
  return <button type="button" className="arka-panel-minimize" aria-expanded="true" aria-label={`Riduci a icona: ${label}`} title="Riduci a icona" onClick={onClick}>
    <span aria-hidden="true">–</span>
  </button>
}

export function PanelIcon({ label, onClick, children, className = '' }: { label: string; onClick: () => void; children?: ReactNode; className?: string }) {
  return <button type="button" className={`arka-panel-icon ${className}`} aria-expanded="false" aria-label={`Mostra: ${label}`} title={`Mostra: ${label}`} onClick={onClick}>
    {children ?? <strong>{label}</strong>}
  </button>
}
