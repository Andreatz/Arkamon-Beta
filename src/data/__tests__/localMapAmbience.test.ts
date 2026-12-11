import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ambienceForImage, LOCAL_MAP_AMBIENCE } from '../localMapAmbience'
import { LOCAL_MAP_IMAGE_VARIANTS } from '../localMapImages'

// 11 dicembre 2026: le animazioni seguono la pittura 8K, non il luogo.
describe('animazioni delle mappe locali', () => {
  it('appartengono a pitture esistenti e stanno dentro l’immagine', () => {
    for (const [name, ambience] of Object.entries(LOCAL_MAP_AMBIENCE)) {
      expect(existsSync(`data-source/maps-8k/${name}.jpg`), name).toBe(true)
      for (const item of [...ambience.boats, ...ambience.fountains]) {
        expect(item.x, name).toBeGreaterThan(0); expect(item.x, name).toBeLessThan(100)
        expect(item.y, name).toBeGreaterThan(0); expect(item.y, name).toBeLessThan(100)
      }
    }
  })

  it('si leggono dal file della pittura; Reggio dopo il terremoto non ne ha', () => {
    expect(ambienceForImage('/maps/Venezia.webp')?.fountains.length).toBeGreaterThan(0)
    expect(ambienceForImage('/maps/Lega-2.webp')?.fountains).toHaveLength(2)
    expect(ambienceForImage(LOCAL_MAP_IMAGE_VARIANTS.ReggioCalabria.image)).toBeUndefined()
  })
})
