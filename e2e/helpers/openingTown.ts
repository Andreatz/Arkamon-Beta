import { expect, type Page } from '@playwright/test'

/**
 * Apertura a Pordenone (28 novembre 2026): la nuova partita comincia nelle case dei giocatori.
 * Ciascuno raggiunge il laboratorio (Punto 5) in un turno; il secondo arrivo apre il laboratorio.
 */
export async function walkToLaboratory(page: Page) {
  await expect(page.locator('[data-presented-scene="citta:Pordenone"]')).toHaveAttribute('aria-busy', 'false')
  await expect(page.getByRole('heading', { name: 'Pordenone', exact: true })).toBeVisible()
  // I numeri dei pallini restano interni: i pulsanti mostrano i nomi, il test usa l'identificatore.
  const step = (nodeId: string) => page.getByRole('navigation', { name: 'Punti raggiungibili' }).locator(`[data-node-id="${nodeId}"]`).click()
  await expect(page.getByRole('navigation', { name: 'Punti raggiungibili' }).getByRole('button', { name: /^Vai a Laboratorio del Professore/ })).toHaveCount(0)
  await step('n3')
  await expect(page.getByRole('navigation', { name: 'Punti raggiungibili' }).getByRole('button', { name: /^Vai a Laboratorio del Professore, .* · 1 azione$/ })).toBeVisible()
  await step('n5')
  await page.getByRole('button', { name: 'Passa turno', exact: true }).click()
  await step('n4')
  await step('n5')
  await expect(page.locator('[data-presented-scene="laboratorio"]')).toHaveAttribute('aria-busy', 'false')
}

/**
 * Laboratorio (5 dicembre 2026): il Prof. Arkamon parla prima della scelta («Salta» chiude il ripasso), poi i due
 * starter, poi Professore e Poggio prima della prima sfida.
 */
export async function chooseStarters(page: Page, first: RegExp, second: RegExp) {
  await page.getByRole('button', { name: 'Salta', exact: true }).click()
  // 8 dicembre 2026: la moneta decide chi sceglie per primo; `first` resta comunque lo starter del giocatore 1.
  await page.getByRole('button', { name: 'Lancia la moneta', exact: true }).click()
  await page.getByRole('dialog', { name: 'Chi sceglie per primo?' }).getByRole('button', { name: 'Continua', exact: true }).click()
  const opener = await page.locator('[data-lab-first]').getAttribute('data-lab-first')
  const order = opener === '2' ? [second, first] : [first, second]
  await page.getByRole('button', { name: order[0] }).click()
  await page.getByRole('button', { name: order[1] }).click()
}

/** Battute dopo la scelta fino alla prima sfida fra i giocatori, che si apre in battaglia. */
export async function startOpeningDuel(page: Page) {
  const start = page.getByRole('button', { name: 'Inizia la sfida', exact: true })
  for (let index = 0; index < 8 && !(await start.isVisible()); index++) await page.getByRole('button', { name: 'Avanti', exact: true }).click()
  await start.click()
  await expect(page.locator('[data-presented-scene="battaglia"]')).toHaveAttribute('aria-busy', 'false')
}

/** Gioca la prima sfida con la prima mossa disponibile, chiude l'avviso del Professore e resta a Pordenone. */
export async function finishOpeningDuel(page: Page) {
  const scene = page.locator('[data-presented-scene]').first()
  for (let index = 0; index < 200 && (await scene.getAttribute('data-presented-scene')) === 'battaglia'; index++) {
    // Moneta, passaggio di mano e fine: il comando sta in primo piano; altrimenti la prima mossa disponibile.
    // Clic brevi: durante un'animazione il pulsante è coperto e si riprova al giro dopo.
    const command = page.getByRole('button', { name: /^(Prosegui|Continua)$|Passa il controllo/ }).first()
    if (await command.isVisible().catch(() => false) && await command.click({ timeout: 1500 }).then(() => true, () => false)) continue
    const move = page.locator('button.battle-move-button:not([disabled])').first()
    if (await move.isVisible().catch(() => false) && await move.click({ timeout: 1500 }).then(() => true, () => false)) continue
    await page.waitForTimeout(400)
  }
  await expect(page.locator('[data-presented-scene="citta:Pordenone"]')).toHaveAttribute('aria-busy', 'false')
  const notice = page.getByRole('alertdialog', { name: 'Prof. Arkamon' })
  await expect(notice).toBeVisible()
  await notice.getByRole('button', { name: 'Continua', exact: true }).click()
}

/** Nuova partita fino alla mappa principale: Pordenone, laboratorio, prima sfida. */
export async function startCampaignToWorldMap(page: Page, names: [string, string], starters: [RegExp, RegExp] = [/Vyrath/, /Darklaw/]) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Nuova Partita', exact: true }).click()
  await walkToLaboratory(page)
  await page.getByLabel('Giocatore 1', { exact: true }).fill(names[0])
  await page.getByLabel('Giocatore 2', { exact: true }).fill(names[1])
  await page.getByRole('button', { name: 'Continua', exact: true }).click()
  await chooseStarters(page, ...starters)
  await startOpeningDuel(page)
  await finishOpeningDuel(page)
  await page.getByRole('button', { name: /Mappa principale/ }).first().click()
  await expect(page.locator('[data-presented-scene="mappa-principale"]')).toHaveAttribute('aria-busy', 'false')
}
