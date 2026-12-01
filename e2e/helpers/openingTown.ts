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
