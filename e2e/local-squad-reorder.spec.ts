import { expect, test } from '@playwright/test'

// 7 dicembre 2026 (richiesta dell'utente): nella mappa locale i compagni si riordinano trascinandone l'immagine.
test('the local map squad panel reorders companions by dragging their image', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.addInitScript(() => {
    if (localStorage.getItem('arkamon-save')) return
    const pokemon = (id: string, speciesId: number, name: string) => ({ istanzaId: id, specieId: speciesId, nome: name, livello: 5, xp: 0, hp: 12 })
    const player = (id: 1 | 2) => ({
      id, nome: id === 1 ? 'Allenatore Uno' : 'Allenatore Due',
      squadra: id === 1 ? [pokemon('first', 1, 'Vyrath'), pokemon('second', 13, 'Wormaren'), pokemon('third', 21, 'Terzo')] : [pokemon('other', 5, 'Darklaw')],
      deposito: {}, cespugliVisitati: [], allenatoriSconfitti: [], monete: 0, inventario: {},
    })
    const position = { mappaId: 'mappa-principale', x: 0, y: 0, direzione: 'S', luogo: 'Venezia' }
    localStorage.setItem('arkamon-save', JSON.stringify({ version: 0, state: { dataVersion: 3,
      giocatore1: player(1), giocatore2: player(2), giocatoreAttivo: 1, battaglia: null, rivaleStarterId: 9,
      posizione1: position, posizione2: position, turnoOverworld: { giocatoreAttivo: 1, azioniRimaste: 2 },
      posizioniLocali1: { Venezia: 'n56' }, posizioniLocali2: { Venezia: 'n56' },
      scenaCorrente: { scena: 'citta', payload: { luogo: 'Venezia' } }, scenaPrecedente: { scena: 'mappa-principale' },
      audioMuted: true, interactionProgress: { completed1: [], completed2: [], completedShared: [], log1: [], log2: [], pendingBattle: null },
    } }))
    localStorage.setItem('arkamon-preferences-v1', JSON.stringify({ version: 1, state: { musicVolume: 0, effectsVolume: 0, animationSpeed: 'fast', reducedMotion: 'on' } }))
  })
  await page.goto('/')
  await expect(page.locator('[data-presented-scene]')).toHaveAttribute('aria-busy', 'false')
  const squad = page.getByLabel('Squadra di Allenatore Uno', { exact: true })
  await expect(squad.locator('[data-squad-index]')).toHaveCount(3)
  await expect(squad.locator('[data-squad-index="0"]')).toHaveAttribute('data-reorderable', 'true')
  // Trascinamento con il puntatore: il trascinamento nativo non arriva alla pagina nella versione desktop.
  const from = (await squad.locator('[data-squad-index="0"]').boundingBox())!
  const to = (await squad.locator('[data-squad-index="2"]').boundingBox())!
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(from.x + from.width / 2 + 20, from.y + from.height / 2, { steps: 4 })
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 })
  await expect(squad.locator('[data-squad-index="2"]')).toHaveAttribute('data-drop-target', 'true')
  await page.mouse.up()
  await expect.poll(async () => page.evaluate(() => JSON.parse(localStorage.getItem('arkamon-save')!).state.giocatore1.squadra.map((p: { istanzaId: string }) => p.istanzaId)))
    .toEqual(['third', 'second', 'first'])
  await expect(squad.locator('[data-squad-index="0"] strong')).toHaveText('Terzo')
  // Il trascinamento non apre la scheda della squadra; un clic semplice sì.
  await expect(page.locator('.pu-team-screen')).toHaveCount(0)
  const turn = await page.evaluate(() => JSON.parse(localStorage.getItem('arkamon-save')!).state.turnoOverworld)
  expect(turn).toEqual({ giocatoreAttivo: 1, azioniRimaste: 2 })
})
