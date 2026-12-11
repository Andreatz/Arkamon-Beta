import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ambienceForImage, ambienceLayersForImage, LOCAL_MAP_AMBIENCE } from '../localMapAmbience'
import LAYERS from '../mapAmbienceLayers.json'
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

  it('si leggono dal file della pittura; Reggio dopo il terremoto non ha più fontana né barche', () => {
    expect(ambienceForImage('/maps/Venezia.webp')?.fountains.length).toBeGreaterThan(0)
    expect(ambienceForImage('/maps/Lega-2.webp')?.fountains).toHaveLength(2)
    expect(ambienceForImage(LOCAL_MAP_IMAGE_VARIANTS.ReggioCalabria.image)).toMatchObject({ boats: [], fountains: [], clouds: true })
  })

  // 11 dicembre 2026 (richiesta dell'utente): nuvole, gabbiani, fumo, lava, cascate e luci; niente stendardi.
  it('nuvole solo all’aperto di giorno, livelli di lava, cascate e luci presenti su disco', () => {
    expect(ambienceForImage('/maps/Percorso_1.webp')?.clouds).toBe(true)
    for (const night of ['Milano', 'Lega-1', 'Nascondiglio', 'Percorso_15-1', 'Leggendario_Percorso_12']) expect(ambienceForImage(`/maps/${night}.webp`)?.clouds, night).toBeUndefined()
    expect(ambienceLayersForImage('/maps/Nascondiglio.webp')?.lava).toBe('/maps/ambience/Nascondiglio-lava.webp')
    expect(ambienceLayersForImage('/maps/Percorso_1.webp')?.falls).toBeDefined()
    expect(ambienceLayersForImage('/maps/Milano.webp')?.lights).toHaveLength(2)
    expect(ambienceForImage('/maps/Venezia.webp')?.gulls?.length).toBeGreaterThan(0)
    expect(ambienceForImage('/maps/Percorso_9.webp')?.smoke?.length).toBeGreaterThan(0)
    for (const layers of Object.values(LAYERS.maps)) for (const path of Object.values(layers).flat()) expect(existsSync(`public${path}`), path).toBe(true)
  })
})
