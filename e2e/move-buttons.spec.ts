import { expect, test } from '@playwright/test'

// 8 dicembre 2026 (richieste dell'utente): i nomi delle mosse si leggono tutti; il danno fisso mostra il suo valore.
for (const [width, height] of [[1920, 1080], [1366, 768]] as const) test(`move names are never truncated and fixed damage shows its value, ${width}×${height}`, async ({ page }) => {
  await page.setViewportSize({ width, height })
  await page.addInitScript(() => {
    if (localStorage.getItem('move-buttons-fixture')) return
    const active = { istanzaId: 'active', specieId: 40, nome: 'RS-219', livello: 50, hp: 80, xp: 0 }
    const enemy = { istanzaId: 'enemy', specieId: 8, nome: 'Darklaw', livello: 50, hp: 80, xp: 0 }
    const player = (id: 1 | 2) => ({ id, nome: `Giocatore ${id}`, squadra: [{ ...active, istanzaId: `p${id}` }], deposito: {}, cespugliVisitati: [], allenatoriSconfitti: [], monete: 0, inventario: {} })
    const position = { mappaId: 'mappa-principale', x: 0, y: 0, direzione: 'S', luogo: 'Percorso_1' }
    localStorage.setItem('arkamon-save', JSON.stringify({ version: 0, state: { dataVersion: 3,
      giocatore1: { ...player(1), squadra: [active] }, giocatore2: player(2), giocatoreAttivo: 1, rivaleStarterId: 9,
      posizione1: position, posizione2: position, turnoOverworld: { giocatoreAttivo: 1, azioniRimaste: 1 },
      posizioniLocali1: {}, posizioniLocali2: {}, audioMuted: true,
      scenaCorrente: { scena: 'battaglia' }, scenaPrecedente: { scena: 'mappa-principale' },
      interactionProgress: { completed1: [], completed2: [], completedShared: [], log1: [], log2: [], pendingBattle: null },
      battaglia: { tipo: 'Selvatico', pokemonA: active, pokemonB: enemy, squadraA: [active], squadraB: [enemy], hpMaxA: 80, hpMaxB: 80,
        turnoCorrente: 'A', luogoRitorno: 'Percorso_1', log: [], evoluzioneInAttesa: null,
        checkpoint: { version: 1, initialPriority: 'A', actedThisRound: [], phase: 'player', openingComplete: true, outcome: null, evolutions: [], rivalMessages: [] } },
    } }))
    localStorage.setItem('arkamon-preferences-v1', JSON.stringify({ version: 1, state: { musicVolume: 0, effectsVolume: 0, reducedMotion: 'on', animationSpeed: 'fast' } }))
    localStorage.setItem('move-buttons-fixture', 'ready')
  })
  await page.goto('/')
  await expect(page.locator('[data-presented-scene="battaglia"]')).toHaveAttribute('aria-busy', 'false')
  const names = page.locator('.battle-move-name > span')
  await expect(names.first()).toBeVisible()
  const clipped = await names.evaluateAll((elements) => elements.filter((element) => element.scrollHeight > element.clientHeight + 1 || element.scrollWidth > element.clientWidth + 1).map((element) => element.textContent))
  expect(clipped).toEqual([])
  const fixed = page.locator('.battle-move-button').filter({ hasText: 'Dono del Tempo' })
  // 11 dicembre 2026: un sesto degli HP massimi dell'avversario (Darklaw Lv. 50).
  await expect(fixed).toContainText(/\d+ danni/)
  await expect(fixed.getByLabel('dadi D6')).toHaveCount(0)
  // Le vecchie posizioni del tema spostavano solo alcuni nomi: ora stanno tutti alla stessa altezza.
  const tops = await names.evaluateAll((elements) => elements.map((element) => Math.round(element.parentElement!.getBoundingClientRect().top)))
  expect(new Set(tops).size).toBe(1)
  await page.screenshot({ path: test.info().outputPath(`moves-${width}.png`) })
})
