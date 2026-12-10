import { describe, expect, it } from 'vitest'
import { readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { LOCAL_MAPS, getLocalMap, type LocalMapPoint } from '../localMaps'
import { PENDING_LOCAL_MAP_ARTWORK } from '../localMaps/artworkInventory'

// Dal 10 dicembre 2026 le pitture originali sono le 8K dell'utente (JPG, fra le sorgenti); il gioco usa le copie WebP
// e i tasselli. Le pitture 8K non hanno pallini dipinti: li disegna sempre il gioco.
const imageDirectory = fileURLToPath(new URL('../../../data-source/maps-8k/', import.meta.url))
const sourceName = (image: string) => image.replace('/maps/', '').replace(/\.webp$/, '.jpg')
const mapDefinitions = Object.values(LOCAL_MAPS)

/** Dimensioni del disegno, per confrontare distanze in pixel senza distorcere gli assi. */
function distanceToSegment(point: LocalMapPoint, from: LocalMapPoint, to: LocalMapPoint): number {
  const dx = (to.x - from.x) * 16.19
  const dy = (to.y - from.y) * 9.71
  const px = (point.x - from.x) * 16.19
  const py = (point.y - from.y) * 9.71
  const lengthSquared = dx * dx + dy * dy
  const fraction = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, (px * dx + py * dy) / lengthSquared))
  return Math.hypot(px - fraction * dx, py - fraction * dy)
}

describe('mappe locali disegnate', () => {
  it('accounts for every painting as reviewed geometry or pending source artwork', async () => {
    // Reggio Calabria ha anche la pittura dopo il terremoto (`localMapImages.ts`).
    const images = (await readdir(imageDirectory)).filter((name) => name.endsWith('.jpg') && name !== 'Reggio_Calabria_terremoto.jpg').sort()
    const reviewed = mapDefinitions.map(map => sourceName(map.image))
    const pending = PENDING_LOCAL_MAP_ARTWORK.map(map => sourceName(map.image))
    expect([...reviewed, ...pending].sort()).toEqual(images)
    expect(new Set([...reviewed, ...pending]).size).toBe(images.length)
    for (const artwork of PENDING_LOCAL_MAP_ARTWORK) expect(getLocalMap(artwork.id)).toBeUndefined()
    // 8 dicembre 2026: la pittura Lega-1 è la mappa della Lega di Roma.
    expect(mapDefinitions).toHaveLength(36)
    expect(PENDING_LOCAL_MAP_ARTWORK).toEqual([])
    expect(getLocalMap('Lega_Roma')?.image).toBe('/maps/Lega-1.webp')
    expect(getLocalMap('Via_Vittoria_3')?.image).toBe('/maps/Percorso_15-2.webp')
    expect(getLocalMap('ReggioCalabria')?.image).toBe('/maps/Reggio_Calabria.webp')
    // 1° dicembre 2026: ogni pittura torna al suo percorso; la Parte 1 del Percorso 15 è «Percorso_15-1».
    expect(getLocalMap('Via_Vittoria_2')).toBeUndefined()
    expect(getLocalMap('Percorso_15')?.image).toBe('/maps/Percorso_15-1.webp')
    expect(getLocalMap('Percorso_14')?.image).toBe('/maps/Percorso_14.webp')
    expect(getLocalMap('Percorso_13')?.image).toBe('/maps/Percorso_13.webp')
    expect(getLocalMap('Lega_Roma')?.image).toBe('/maps/Lega-1.webp')
    expect(getLocalMap('Nascondiglio_Team_Towers')?.image).toBe('/maps/Nascondiglio.webp')
    expect(getLocalMap('Pordenone')?.image).toBe('/maps/Pordenone.webp')
    expect(getLocalMap('Lega_2')?.image).toBe('/maps/Lega-2.webp')
    expect(getLocalMap('toString')).toBeUndefined()
  })

  it('conserva tutti i pallini contati e verificati visivamente sulle trentuno immagini', () => {
    expect(Object.fromEntries(mapDefinitions.map((map) => [map.id, map.nodes.length]))).toEqual({
      Cagliari: 41, Foggia: 59, Milano: 56, Napoli: 40, Palermo: 55,
      Percorso_1: 50, Percorso_13: 36, Percorso_14: 48, Percorso_15: 36,
      Percorso_2: 43, Percorso_4: 47, Piacenza: 56, ReggioCalabria: 46,
      Roma: 50, Torino: 51, Venezia: 57,
      // Foto «Interazioni» del 23 novembre 2026.
      Civitavecchia: 45, Grosseto: 94, Leggendario_Percorso_3: 37, Leggendario_Percorso_11: 64,
      Leggendario_Percorso_12: 45, Nascondiglio_Team_Towers: 124, Percorso_5: 44, Percorso_6: 37,
      Percorso_7: 45, Percorso_8: 48,
      // Foto del 24 novembre 2026.
      Percorso_9: 127, Percorso_10: 120, Percorso_12: 120, Pescara: 54, Via_Vittoria_3: 55,
      // Foto del 28 novembre 2026.
      Percorso_3: 12, Percorso_11: 9, Pordenone: 12, Lega_2: 10,
      // 8 dicembre 2026: arena della Lega di Roma (ingresso disegnato dal gioco e pallino dipinto).
      Lega_Roma: 2,
    })
  })

  it('ogni mappa numera i pallini una sola volta, anche dove la foto ripeteva un numero', () => {
    for (const map of mapDefinitions) {
      const labels = map.nodes.map((node) => node.label)
      expect(new Set(labels).size, map.id).toBe(labels.length)
    }
    // Grosseto salta il 39 come la foto; i doppioni del Leggendario 11 e del Nascondiglio sono rinumerati.
    expect(getLocalMap('Grosseto')!.nodes.some((node) => node.label === 'Punto 39')).toBe(false)
    expect(getLocalMap('Percorso_9')!.nodes.some((node) => node.label === 'Punto 39')).toBe(false)
    expect(getLocalMap('Leggendario_Percorso_11')!.nodes.find((node) => node.label === 'Punto 60')).toBeDefined()
    expect(getLocalMap('Nascondiglio_Team_Towers')!.nodes.find((node) => node.label === 'Punto 124')).toBeDefined()
  })

  it.each(mapDefinitions)('$id: la pittura 8K è in 16:9, come la rete stirata sulla pittura', async (map) => {
    // 10 dicembre 2026: le pitture nuove ripetono strade e luoghi delle vecchie, allargate da 5:3 a 16:9; le coordinate
    // percentuali dei pallini restano valide (controllo a occhio con la rete sovrapposta).
    const { width, height } = await sharp(`${imageDirectory}/${sourceName(map.image)}`).metadata()
    expect(width! / height!).toBeCloseTo(16 / 9, 2)
  })

  it.each(mapDefinitions)('$id: posizioni e strade sono coerenti, senza saltare altri pallini', (map) => {
    expect(LOCAL_MAPS[map.id]).toBe(map)
    const nodes = new Map(map.nodes.map((node) => [node.id, node]))
    expect(nodes.size).toBe(map.nodes.length)
    expect(nodes.has(map.startNode)).toBe(true)
    expect(map.roads.some((road) => road.from === map.startNode || road.to === map.startNode)).toBe(true)
    const roadIds = new Set<string>()
    const points = [...map.nodes, ...map.roads.flatMap((road) => road.points ?? [])]
    for (const point of points) {
      expect(Number.isFinite(point.x) && Number.isFinite(point.y)).toBe(true)
      expect(point.x).toBeGreaterThanOrEqual(0)
      expect(point.x).toBeLessThanOrEqual(100)
      expect(point.y).toBeGreaterThanOrEqual(0)
      expect(point.y).toBeLessThanOrEqual(100)
    }
    for (const road of map.roads) {
      expect(nodes.has(road.from)).toBe(true)
      expect(nodes.has(road.to)).toBe(true)
      expect(road.from).not.toBe(road.to)
      const id = [road.from, road.to].sort().join(':')
      expect(roadIds.has(id), `${map.id}: strada duplicata ${id}`).toBe(false)
      roadIds.add(id)
      const path = [nodes.get(road.from)!, ...(road.points ?? []), nodes.get(road.to)!]
      for (const node of map.nodes) {
        if (node.id === road.from || node.id === road.to) continue
        const distance = Math.min(...path.slice(1).map((point, i) => distanceToSegment(node, path[i], point)))
        expect(distance, `${map.id}: ${road.from}–${road.to} passa per ${node.id}`).toBeGreaterThan(9)
      }
    }
  })

  it('raggiunge tutti i pallini, compresi gli accessi precisati dalle foto di Cagliari e Foggia', () => {
    const isolated = mapDefinitions.flatMap((map) => map.nodes
      .filter((node) => !map.roads.some((road) => road.from === node.id || road.to === node.id))
      .map((node) => `${map.id}/${node.id}`))
    expect(isolated).toEqual([])
    const inaccessible: string[] = []
    for (const map of mapDefinitions) {
      const reached = new Set([map.startNode])
      const queue = [map.startNode]
      while (queue.length > 0) {
        const current = queue.shift()!
        for (const road of map.roads) {
          const adjacent = road.from === current ? road.to : road.to === current ? road.from : undefined
          if (adjacent !== undefined && !reached.has(adjacent)) {
            reached.add(adjacent)
            queue.push(adjacent)
          }
        }
      }
      inaccessible.push(...map.nodes.filter((node) => !reached.has(node.id)).map((node) => `${map.id}/${node.id}`))
    }
    expect(inaccessible.sort()).toEqual(isolated)
  })
})
