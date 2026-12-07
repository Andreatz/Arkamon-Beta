import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const importedSpecies = [39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 56, 57, 58, 59, 60]
type Animation = 'idle' | 'attack' | 'hit' | 'victory' | 'ko'
interface Event { kind: string; animation: Animation; frame: number; time: number }
interface Harness {
  events: Event[]
  play: (animation: Animation) => void
  stats: () => { peakDecodedBytes: number; peakDecodes: number }
  close: () => void
}
declare global { interface Window { importedNative: Harness } }

for (const species of importedSpecies) test(`import ${species}: five native actions, source cues and held final KO`, async ({ page, isMobile }) => {
  // Desktop covers every clip; mobile exercises all three short-clip forms and the water flash.
  test.skip(isMobile && ![41, 47, 52, 57].includes(species), 'Representative mobile coverage; every form is covered on desktop.')
  const errors: string[] = [], requests: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('requestfailed', request => {
    if (request.url().includes('/arkamon-paged/')) errors.push(`${request.url()}: ${request.failure()?.errorText}`)
  })
  page.on('response', response => {
    if (response.url().includes('/arkamon-paged/') && response.status() >= 400) errors.push(`${response.url()}: HTTP ${response.status()}`)
  })
  page.on('request', request => requests.push(request.url()))
  await page.goto('/')
  await page.evaluate(async id => {
    const harness = await import('/e2e/native-pages-harness.tsx')
    window.importedNative = harness.mountNativePages(id, 'idle', 'low', false, 'fast') as Harness
  }, species)
  const sprite = page.locator('[data-sprite-renderer="paged-canvas"]')
  await expect(sprite).toBeVisible()
  await expect(sprite).toHaveAttribute('data-sprite-fps', '48')
  await expect.poll(() => sprite.getAttribute('data-sprite-frame').then(Number)).toBeGreaterThan(1)
  expect(await sprite.locator('canvas').evaluate(element => {
    const canvas = element as HTMLCanvasElement
    const rgba = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data
    let count = 0
    for (let i = 3; i < rgba.length; i += 4) if (rgba[i] > 16) count++
    return count
  })).toBeGreaterThan(1000)

  for (const action of ['attack', 'hit', 'victory', 'ko'] as const) {
    await page.evaluate(next => window.importedNative.play(next), action)
    await expect.poll(() => page.evaluate(next => window.importedNative.events.filter(event => event.kind === 'complete' && event.animation === next).length, action)).toBe(1)
    const events = await page.evaluate(() => window.importedNative.events)
    expect(events.filter(event => event.kind === 'error')).toEqual([])
    const start = events.find(event => event.kind === 'start' && event.animation === action)!
    const complete = events.find(event => event.kind === 'complete' && event.animation === action)!
    const conversion = JSON.parse(readFileSync(resolve(`public/sprites/arkamon/${species}/front/${action}.metadata.json`), 'utf8'))
    const frameCount: number = conversion.sheet.frameCount
    expect(start).toBeDefined()
    expect(complete.time - start.time).toBeGreaterThanOrEqual((frameCount - 2) / 48 * 1000)
    if (action === 'attack' || action === 'hit') {
      const cue = action === 'attack' ? 'release' : 'reaction'
      const marker: number = action === 'attack' ? conversion.timing.releaseFrame : conversion.timing.reactionFrame
      const emitted = events.filter(event => event.kind === cue && event.animation === action)
      expect(emitted).toHaveLength(1)
      expect(emitted[0].frame).toBeGreaterThanOrEqual(marker)
      expect(emitted[0].time - start.time).toBeGreaterThanOrEqual((marker - 1) / 48 * 1000)
    }
    if (action === 'ko') {
      await expect(sprite).toHaveAttribute('data-sprite-frame', String(frameCount - 1))
      await page.waitForTimeout(250)
      await expect(sprite).toHaveAttribute('data-sprite-frame', String(frameCount - 1))
    }
    expect(requests.some(url => url.includes(`/arkamon-paged/${species}/front/${action}/page-`))).toBe(true)
  }
  const stats = await page.evaluate(() => window.importedNative.stats())
  expect(stats.peakDecodedBytes).toBeLessThanOrEqual(32 * 1024 * 1024)
  expect(stats.peakDecodes).toBeLessThanOrEqual(2)
  expect(requests.some(url => new RegExp(`/sprites/arkamon/${species}/front/(idle|attack|hit|victory|ko)\\.webp(?:\\?|$)`).test(url))).toBe(false)
  await expect(page.locator('[data-arkamon-first-frame-fallback]')).toHaveCount(0)
  expect(errors).toEqual([])
  await page.evaluate(() => window.importedNative.close())
})

