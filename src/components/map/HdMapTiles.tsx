import { useState } from 'react'
import tiles from '@/data/mapTiles.json'
import { assetUrl } from '@/utils/assetUrl'

/** Livelli serviti a tasselli (ingrandimento rispetto alla pittura base) e lato del tassello in pixel del livello. */
// 10 dicembre 2026: dalle pitture 8K si serve solo il ×2 (5440 px), per il limite di GitHub Pages.
const LEVELS = [2] as const
const TILE = 512
/** Oltre questo rapporto fra pixel sullo schermo e pixel della pittura, la base si vedrebbe sgranata. */
const SHARP_LIMIT = 1.15

const manifest: Readonly<Record<string, { width: number; height: number }>> = tiles

/** Nome della pittura nel manifest: il file senza cartella né estensione («/maps/Napoli.webp» → «Napoli»). */
export function hdMapName(image: string) {
  return image.replace(/^.*\//, '').replace(/\.[a-z0-9]+$/i, '')
}

/** Livello da usare per una pittura larga `planeWidth` pixel CSS su uno schermo con densità `pixelRatio`. */
export function hdMapLevel(baseWidth: number, planeWidth: number, pixelRatio: number) {
  const needed = planeWidth * pixelRatio / baseWidth
  if (needed <= SHARP_LIMIT) return undefined
  return LEVELS.find((level) => level >= needed * 0.9) ?? LEVELS[LEVELS.length - 1]
}

/** Tasselli che toccano la parte visibile (con un tassello di margine), in coordinate del livello. */
export function visibleHdTiles(level: number, base: { width: number; height: number }, plane: { width: number; height: number },
  view: { x: number; y: number; width: number; height: number }) {
  const width = base.width * level, height = base.height * level
  const scale = width / plane.width
  const columns = Math.ceil(width / TILE), rows = Math.ceil(height / TILE)
  const first = (value: number) => Math.max(0, Math.floor(value * scale / TILE) - 1)
  const last = (value: number, count: number) => Math.min(count - 1, Math.floor(value * scale / TILE) + 1)
  const result: { column: number; row: number; left: number; top: number; width: number; height: number }[] = []
  for (let row = first(view.y); row <= last(view.y + view.height, rows); row++) {
    for (let column = first(view.x); column <= last(view.x + view.width, columns); column++) {
      const tileWidth = Math.min(TILE, width - column * TILE), tileHeight = Math.min(TILE, height - row * TILE)
      result.push({ column, row, left: column * TILE / width * 100, top: row * TILE / height * 100, width: tileWidth / width * 100, height: tileHeight / height * 100 })
    }
  }
  return result
}

interface HdMapTilesProps {
  image: string
  /** Dimensioni della pittura sullo schermo, in pixel CSS. */
  plane: { width: number; height: number }
  /** Parte della pittura in vista, in pixel CSS rispetto al suo angolo in alto a sinistra. */
  view: { x: number; y: number; width: number; height: number }
}

/**
 * Mappe nitide anche ingrandite (4 dicembre 2026, richiesta dell'utente). Sopra la pittura base compaiono i tasselli
 * della versione ×2 (dalle pitture 8K, `scripts/maps/build-map-images.py`), solo dove si guarda e solo quando lo zoom
 * lo richiede. Finché un tassello non è arrivato si vede la pittura base: nessun buco.
 */
export function HdMapTiles({ image, plane, view }: HdMapTilesProps) {
  const [loaded, setLoaded] = useState<ReadonlySet<string>>(() => new Set())
  const name = hdMapName(image)
  const base = manifest[name]
  const pixelRatio = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1
  const level = base && plane.width ? hdMapLevel(base.width, plane.width, pixelRatio) : undefined
  if (!base || !level) return null
  return <div className="local-map-hd" data-level={level} aria-hidden="true">
    {visibleHdTiles(level, base, plane, view).map((tile) => {
      const src = assetUrl(`/maps/hd/${name}/${level}/${tile.column}_${tile.row}.webp`)
      return <img key={src} src={src} alt="" draggable={false} decoding="async" data-loaded={loaded.has(src) || undefined}
        onLoad={() => setLoaded((current) => current.has(src) ? current : new Set(current).add(src))}
        style={{ left: `${tile.left}%`, top: `${tile.top}%`, width: `calc(${tile.width}% + 1px)`, height: `calc(${tile.height}% + 1px)` }} />
    })}
  </div>
}
