import { expect, test, type Page } from '@playwright/test'

// 8 dicembre 2026 (richiesta dell'utente): nella sfida fra i giocatori lo sfidato sceglie chi mandare in campo e usa la sua
// borsa; entrambi guadagnano EXP.
const snapshot = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('arkamon-save')!).state)

test('the challenged player picks the replacement, uses their own bag and keeps the EXP', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(() => {
    if (localStorage.getItem('duel-fixture')) return
    const a = { istanzaId: 'a1', specieId: 6, nome: 'Darklaw', livello: 30, hp: 50, xp: 0 }
    const own = [
      { istanzaId: 'b1', specieId: 1, nome: 'Vyrath', livello: 20, hp: 45, xp: 0 },
      { istanzaId: 'b2', specieId: 13, nome: 'Wormaren', livello: 20, hp: 45, xp: 0 },
      { istanzaId: 'b3', specieId: 9, nome: 'Felyss', livello: 20, hp: 45, xp: 0 },
    ]
    const clone = (pokemon: typeof own[number], index: number, hp: number) => ({ ...pokemon, istanzaId: `interaction-duello-1-${index}`, hp })
    const squadB = [clone(own[0], 0, 1), clone(own[1], 1, 45), clone(own[2], 2, 10)]
    const position = { mappaId: 'mappa-principale', x: 0, y: 0, direzione: 'S', luogo: 'Venezia' }
    localStorage.setItem('arkamon-save', JSON.stringify({ version: 0, state: { dataVersion: 3,
      giocatore1: { id: 1, nome: 'Maggi', squadra: [a], deposito: {}, cespugliVisitati: [], allenatoriSconfitti: [], monete: 0, inventario: {} },
      giocatore2: { id: 2, nome: 'Melia', squadra: own, deposito: {}, cespugliVisitati: [], allenatoriSconfitti: [], monete: 0, inventario: { potion: 2 } },
      giocatoreAttivo: 1, rivaleStarterId: 9,
      posizione1: position, posizione2: position, turnoOverworld: { giocatoreAttivo: 1, azioniRimaste: 1 },
      posizioniLocali1: {}, posizioniLocali2: {}, audioMuted: true,
      scenaCorrente: { scena: 'battaglia' }, scenaPrecedente: { scena: 'mappa-principale' },
      interactionProgress: { completed1: [], completed2: [], completedShared: [], log1: [], log2: [], pendingBattle: null },
      battaglia: { tipo: 'PVP', duello: { sfidante: 1, avversario: 2, origini: ['b1', 'b2', 'b3'] }, pokemonA: a, pokemonB: squadB[0],
        squadraA: [a], squadraB: squadB, hpMaxA: 49, hpMaxB: 45, turnoCorrente: 'A', luogoRitorno: 'Venezia', log: [], evoluzioneInAttesa: null,
        checkpoint: { version: 1, initialPriority: 'A', actedThisRound: [], phase: 'player', openingComplete: true, outcome: null, evolutions: [], rivalMessages: [] } },
    } }))
    localStorage.setItem('arkamon-preferences-v1', JSON.stringify({ version: 1, state: { musicVolume: 0, effectsVolume: 0, reducedMotion: 'on', animationSpeed: 'fast' } }))
    localStorage.setItem('duel-fixture', 'ready')
  })
  await page.goto('/')
  await expect(page.locator('[data-presented-scene="battaglia"]')).toHaveAttribute('aria-busy', 'false')
  await page.getByRole('button', { name: /Colpo felpato/ }).first().click()

  // Lo sfidato sceglie il rimpiazzo: Felyss, non il primo della fila.
  await expect(page.getByRole('heading', { name: 'Scegli un Arkamon', exact: true })).toBeVisible()
  await expect(page.getByText(/Melia, scegli il prossimo Arkamon/)).toBeVisible()
  await page.getByRole('button').filter({ hasText: 'Felyss' }).click()
  await expect(page.getByRole('heading', { name: 'Scegli un Arkamon', exact: true })).toHaveCount(0)

  // Il KO di Vyrath vale un livello a Darklaw.
  await expect.poll(async () => (await snapshot(page)).battaglia?.pokemonA?.livello).toBe(31)
  await expect.poll(async () => (await snapshot(page)).battaglia?.pokemonB?.istanzaId).toBe('interaction-duello-1-2')

  // Turno dello sfidato: la sua borsa, i suoi oggetti, sui suoi Arkamon.
  await page.getByRole('button', { name: /Passa il controllo a Melia/ }).click()
  const bag = page.getByRole('button', { name: 'Borsa di Melia', exact: true })
  await expect(bag).toBeVisible()
  await bag.click()
  const dialog = page.getByRole('dialog', { name: 'Borsa in battaglia' })
  await dialog.getByRole('button', { name: /Pozione/ }).first().click()
  await dialog.getByRole('button').filter({ hasText: 'Felyss' }).click()
  await dialog.getByRole('button', { name: /^Usa Pozione/ }).click()
  await expect(dialog).toHaveCount(0)
  await expect.poll(async () => (await snapshot(page)).giocatore2.inventario.potion).toBe(1)
  const after = await snapshot(page)
  expect(after.battaglia.pokemonB.hp).toBeGreaterThan(10)
  expect(after.giocatore1.inventario.potion ?? 0).toBe(0)
  expect(errors).toEqual([])
})
