import { expect, test, type Page } from '@playwright/test'

// 7 dicembre 2026 (notte, richieste dell'utente): l'EXP va agli ultimi due Arkamon che hanno attaccato l'avversario, anche
// a chi è andato KO prima del colpo finale; con la cattura sale di un livello l'Arkamon in campo.
async function battle(page: Page, kind: 'NPC' | 'Selvatico') {
  await page.addInitScript((kind) => {
    if (localStorage.getItem('shared-exp-fixture')) return
    const fallen = { istanzaId: 'ko-first', specieId: 1, nome: 'Vyrath', livello: 10, hp: 0, xp: 0 }
    const active = { istanzaId: 'active', specieId: 5, nome: 'Darklaw', livello: 10, hp: 27, xp: 0 }
    const enemy = { istanzaId: 'enemy', specieId: 13, nome: 'Wormaren', livello: 5, hp: kind === 'NPC' ? 1 : 12, xp: 0 }
    const player = (id: 1 | 2) => ({ id, nome: `Giocatore ${id}`, squadra: id === 1 ? [fallen, active] : [{ ...active, istanzaId: 'other' }],
      deposito: {}, cespugliVisitati: [], allenatoriSconfitti: [], monete: 0, inventario: { masterball: 1 } })
    const position = { mappaId: 'mappa-principale', x: 0, y: 0, direzione: 'S', luogo: 'Percorso_1' }
    localStorage.setItem('arkamon-save', JSON.stringify({ version: 0, state: { dataVersion: 3,
      giocatore1: player(1), giocatore2: player(2), giocatoreAttivo: 1, rivaleStarterId: 9,
      posizione1: position, posizione2: position, turnoOverworld: { giocatoreAttivo: 1, azioniRimaste: 1 },
      posizioniLocali1: {}, posizioniLocali2: {}, audioMuted: true,
      scenaCorrente: { scena: 'battaglia' }, scenaPrecedente: { scena: 'mappa-principale' },
      interactionProgress: { completed1: [], completed2: [], completedShared: [], log1: [], log2: [], pendingBattle: null },
      battaglia: { tipo: kind, ...(kind === 'NPC' ? { allenatoreId: 202 } : {}), pokemonA: active, pokemonB: enemy,
        squadraA: [fallen, active], squadraB: [enemy], hpMaxA: 27, hpMaxB: 12, turnoCorrente: 'A', luogoRitorno: 'Percorso_1', log: [],
        evoluzioneInAttesa: null, attaccanti: { enemy: ['ko-first'] },
        checkpoint: { version: 1, initialPriority: 'A', actedThisRound: [], phase: 'player', openingComplete: true, outcome: null, evolutions: [], rivalMessages: [] } },
    } }))
    localStorage.setItem('arkamon-preferences-v1', JSON.stringify({ version: 1, state: { musicVolume: 0, effectsVolume: 0, reducedMotion: 'on', animationSpeed: 'fast' } }))
    localStorage.setItem('shared-exp-fixture', 'ready')
  }, kind)
  await page.goto('/')
  await expect(page.locator('[data-presented-scene="battaglia"]')).toHaveAttribute('aria-busy', 'false')
}
const snapshot = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('arkamon-save')!).state)
const levels = (team: { istanzaId: string; livello: number; hp: number }[]) => Object.fromEntries(team.map((p) => [p.istanzaId, [p.livello, p.hp > 0]]))

test('the KO companion that attacked before the final blow gets the shared EXP too', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (error) => errors.push(error.message))
  await battle(page, 'NPC')
  await page.getByRole('button', { name: /Zampata/ }).first().click()
  await expect.poll(async () => (await snapshot(page)).battaglia?.checkpoint?.outcome).toBe('vittoria')
  const ended = await snapshot(page)
  // Darklaw ha dato il colpo, Vyrath era KO ma aveva attaccato: salgono entrambi, Vyrath resta KO.
  expect(levels(ended.battaglia.squadraA)).toEqual({ 'ko-first': [11, false], active: [11, true] })
  expect(errors).toEqual([])
})

test('capturing levels up the Arkamon on the field', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (error) => errors.push(error.message))
  await battle(page, 'Selvatico')
  await page.getByRole('button', { name: /Sacchettino Supremo ×1/ }).click()
  await page.getByRole('button', { name: 'Prosegui', exact: true }).click()
  await expect.poll(async () => (await snapshot(page)).battaglia).toBeNull()
  const final = await snapshot(page)
  expect(final.giocatore1.squadra.find((p: { istanzaId: string }) => p.istanzaId === 'active').livello).toBe(11)
  expect(final.giocatore1.squadra.find((p: { istanzaId: string }) => p.istanzaId === 'ko-first').livello).toBe(10)
  expect(errors).toEqual([])
})
