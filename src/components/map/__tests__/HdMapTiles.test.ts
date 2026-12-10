import { existsSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { hdMapLevel, hdMapName, visibleHdTiles } from '../HdMapTiles'
import tiles from '@/data/mapTiles.json'
import { LOCAL_MAPS } from '@/data/localMaps'
import { PENDING_LOCAL_MAP_ARTWORK } from '@/data/localMaps/artworkInventory'

const root = fileURLToPath(new URL('../../../../', import.meta.url))
const manifest: Record<string, { width: number; height: number }> = tiles

describe('tasselli HD delle mappe locali (pitture 8K del 10 dicembre 2026)', () => {
  it('sceglie il livello dalla larghezza sullo schermo', () => {
    expect(hdMapName('/maps/Percorso_15-1.webp')).toBe('Percorso_15-1')
    expect(hdMapLevel(1619, 1619, 1)).toBeUndefined()
    expect(hdMapLevel(1619, 1800, 1)).toBeUndefined()
    expect(hdMapLevel(1619, 2500, 1)).toBe(2)
    expect(hdMapLevel(1619, 1700, 2)).toBe(2)
    // Solo il ×2: anche gli ingrandimenti maggiori usano quello.
    expect(hdMapLevel(1619, 5000, 1)).toBe(2)
    expect(hdMapLevel(1619, 9000, 1)).toBe(2)
  })

  it('carica solo i tasselli visibili, con un tassello di margine', () => {
    const base = { width: 1619, height: 971 }
    const plane = { width: 6476, height: 3884 }
    const all = visibleHdTiles(4, base, plane, { x: 0, y: 0, ...plane })
    expect(all).toHaveLength(13 * 8)
    const some = visibleHdTiles(4, base, plane, { x: 1024, y: 1024, width: 1000, height: 600 })
    expect(some.map((tile) => tile.column).sort((a, b) => a - b)[0]).toBe(1)
    expect(some.length).toBeLessThan(25)
    const last = all[all.length - 1]
    expect(last.left + last.width).toBeCloseTo(100, 5)
    expect(last.top + last.height).toBeCloseTo(100, 5)
  })

  it('ogni pittura ha base WebP (un quarto dell’8K), tasselli e misure coerenti con l’originale', async () => {
    const images = [...Object.values(LOCAL_MAPS), ...PENDING_LOCAL_MAP_ARTWORK].map((map) => map.image)
    // Reggio Calabria dopo il terremoto (`localMapImages.ts`).
    for (const image of [...images, '/maps/Reggio_Calabria_terremoto.webp']) {
      const name = hdMapName(image)
      const map = { id: name, image }
      expect(map.image, map.id).toMatch(/\.webp$/)
      const entry = manifest[name]
      expect(entry, name).toBeDefined()
      const source = await sharp(`${root}data-source/maps-8k/${name}.jpg`).metadata()
      expect([entry.width, entry.height], name).toEqual([Math.round(source.width! / 4), Math.round(source.height! / 4)])
      expect(existsSync(`${root}public${map.image}`), name).toBe(true)
      for (const level of [2]) {
        const count = Math.ceil(entry.width * level / 512) * Math.ceil(entry.height * level / 512)
        expect(readdirSync(`${root}public/maps/hd/${name}/${level}`), `${name} ×${level}`).toHaveLength(count)
      }
    }
  })
})
