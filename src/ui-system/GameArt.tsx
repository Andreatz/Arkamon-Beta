import type { CSSProperties, ImgHTMLAttributes } from 'react'
import catalog from '@/data/gameArt.json'
import { assetUrl } from '@/utils/assetUrl'

/**
 * Illustrazioni di gioco (audit UX/UI, fase U0): asset dipinti importati in public/ui/game-art
 * con scripts/assets/import-game-art.mjs. Un id assente non rompe nulla: `GameArt` non
 * disegna e i chiamanti tengono il segnaposto attuale.
 */
export interface GameArtAsset { id: string; file: string; width: number; height: number; source: string }

const ASSETS = new Map<string, GameArtAsset>((catalog.assets as GameArtAsset[]).map(asset => [asset.id, asset]))

export function hasGameArt(id: string): boolean {
  return ASSETS.has(id)
}

export function gameArtUrl(id: string): string | undefined {
  const asset = ASSETS.get(id)
  return asset ? assetUrl(`/ui/game-art/${asset.file}`) : undefined
}

/** Larghezza / altezza dell'illustrazione, o `undefined` se manca. */
export function gameArtAspect(id: string): number | undefined {
  const asset = ASSETS.get(id)
  return asset ? asset.width / asset.height : undefined
}

export function GameArt({ id, className = '', style, ...props }: Omit<ImgHTMLAttributes<HTMLImageElement>, 'id' | 'src' | 'alt'> & { id: string; style?: CSSProperties }) {
  const asset = ASSETS.get(id)
  if (!asset) return null
  return <img {...props} className={`game-art ${className}`} src={assetUrl(`/ui/game-art/${asset.file}`)} width={asset.width} height={asset.height}
    alt="" aria-hidden="true" draggable={false} decoding="async" data-game-art={id} style={{ ...style, objectFit: 'contain' }} />
}

/** Illustrazione per le icone del kit (oggetti e moneta); le altre icone restano quelle attuali. */
const ICON_ART: Record<string, string> = {
  'item-coin': 'coin',
  'item-potion': 'item-potion',
  'item-superpotion': 'item-superpotion',
  'item-antidote': 'item-antidote',
  'item-awakening': 'item-awakening',
  'item-revive': 'item-revive',
  'item-paralysis-heal': 'item-paralysis-heal',
  'item-sphere': 'item-sacchettino-supremo',
  // Lotto 1: compaiono appena le illustrazioni entrano nel catalogo.
  'item-hyperpotion': 'item-iperpozione', 'item-maxpotion': 'item-pozione-max', 'item-full-heal': 'item-cura-totale',
  'item-sacchettino': 'item-sacchettino', 'item-mega-sacchettino': 'item-mega-sacchettino', 'item-ultra-sacchettino': 'item-ultra-sacchettino',
  'item-boost-speed': 'item-boost-velocita', 'item-boost-damage': 'item-boost-danno', 'item-scent': 'item-profumo-speciale',
  'item-bicycle': 'item-bicicletta', 'item-scooter': 'item-monopattino',
  // 11 dicembre 2026 (lotto 5): oggetti di missione, compaiono appena le illustrazioni entrano nel catalogo.
  'item-volantino': 'item-volantino', 'item-volantino-consegnato': 'item-ricevuta-volantino',
  'item-abbonamento-spostamenti': 'item-abbonamento', 'item-verbale-bicicletta': 'item-verbale-bicicletta',
  'item-verbale-monopattino': 'item-verbale-monopattino', 'item-cornetto-capobranco': 'item-cornetto',
  'item-maglia-lazio': 'item-maglia-lazio', 'item-libro-chrollo': 'item-libro-chrollo',
  'item-biglietto-traghetto': 'item-biglietto-traghetto', 'item-sfida-poggio': 'item-appuntamento-poggio',
  // Fase U3: segno di cattura del lotto 1. Le categorie usano le icone a tratto come le altre schede (29 novembre 2026).
  'icon-captured': 'icon-captured',
}
export function gameArtForIcon(iconId: string): string | undefined {
  const art = ICON_ART[iconId]
  return art && ASSETS.has(art) ? art : undefined
}

/** Illustrazioni delle tessere del Menù principale, per icona della destinazione. */
const MENU_ART: Record<string, string> = {
  'icon-team': 'menu-team', 'icon-arkadex': 'menu-arkadex', 'icon-bag': 'menu-bag', 'icon-deposit': 'menu-deposit',
  'icon-map': 'menu-map', 'icon-journal': 'menu-diary', 'icon-book': 'menu-register', 'icon-backup': 'menu-save', 'icon-options': 'menu-settings',
}
export function gameArtForMenu(iconId: string): string | undefined {
  const art = MENU_ART[iconId]
  return art && ASSETS.has(art) ? art : undefined
}
