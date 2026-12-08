import { expect, test, type Page } from '@playwright/test'

// 7 dicembre 2026 (richieste dell'utente): teletrasporto cliccando un luogo già visitato sulla mappa principale e
// monete dei due giocatori sulla mappa locale.
async function seed(page: Page, scene: { scena: string; payload?: { luogo: string } }) {
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.addInitScript((currentScene) => {
    if (localStorage.getItem('arkamon-save')) return
    const pokemon = (id: string, speciesId: number) => ({ istanzaId: id, specieId: speciesId, nome: 'Arkamon', livello: 10, xp: 0, hp: 25 })
    const player = (id: 1 | 2) => ({
      id, nome: id === 1 ? 'Maggi' : 'Melia', squadra: [pokemon(`p${id}`, id === 1 ? 1 : 5)], deposito: {}, cespugliVisitati: [],
      allenatoriSconfitti: [], monete: id === 1 ? 1234 : 50, inventario: id === 1 ? { 'abbonamento-spostamenti': 1 } : {},
    })
    const position = { mappaId: 'mappa-principale', x: 0, y: 0, direzione: 'S', luogo: 'Milano' }
    localStorage.setItem('arkamon-save', JSON.stringify({ version: 0, state: { dataVersion: 4,
      giocatore1: player(1), giocatore2: player(2), giocatoreAttivo: 1, battaglia: null, rivaleStarterId: 9,
      posizione1: position, posizione2: position, turnoOverworld: { giocatoreAttivo: 1, azioniRimaste: 2 },
      posizioniLocali1: { Venezia: 'n1', Piacenza: 'n1', Milano: 'n1' }, posizioniLocali2: { Milano: 'n1' },
      scenaCorrente: currentScene, scenaPrecedente: { scena: 'mappa-principale' },
      audioMuted: true, interactionProgress: { completed1: [], completed2: [], completedShared: [], log1: [], log2: [], pendingBattle: null },
    } }))
    localStorage.setItem('arkamon-preferences-v1', JSON.stringify({ version: 1, state: { musicVolume: 0, effectsVolume: 0, animationSpeed: 'fast', reducedMotion: 'on' } }))
  }, scene)
  await page.goto('/')
  await expect(page.locator('[data-presented-scene]')).toHaveAttribute('aria-busy', 'false')
}
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('arkamon-save')!).state)

test('a visited place on the main map is a teleport destination with a confirmation', async ({ page }) => {
  await seed(page, { scena: 'mappa-principale' })
  const venezia = page.getByRole('button', { name: 'Venezia, teletrasporto · 1 movimento' })
  await expect(venezia).toBeEnabled()
  await venezia.click()
  const confirm = page.locator('[data-teleport-confirm="Venezia"]')
  await expect(confirm).toBeVisible()
  await confirm.getByRole('button', { name: 'Conferma teletrasporto' }).click()
  await expect.poll(async () => (await saved(page)).posizione1.luogo).toBe('Venezia')
  expect((await saved(page)).turnoOverworld).toMatchObject({ giocatoreAttivo: 1, azioniRimaste: 1 })
})

test('the local map shows both players’ coins', async ({ page }) => {
  await seed(page, { scena: 'citta', payload: { luogo: 'Milano' } })
  await expect(page.locator('[data-player-coins="1"]')).toContainText('1234')
  await expect(page.locator('[data-player-coins="2"]')).toContainText('50')
})
