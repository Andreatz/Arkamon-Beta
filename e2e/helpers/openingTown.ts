import { expect, type Page } from '@playwright/test'

/**
 * Apertura a Pordenone (28 novembre 2026): la nuova partita comincia nelle case dei giocatori.
 * Ciascuno raggiunge il laboratorio (Punto 5) in un turno; il secondo arrivo apre il laboratorio.
 */
export async function walkToLaboratory(page: Page) {
  await expect(page.locator('[data-presented-scene="citta:Pordenone"]')).toHaveAttribute('aria-busy', 'false')
  await expect(page.getByRole('heading', { name: 'Pordenone', exact: true })).toBeVisible()
  const step = (name: string) => page.getByRole('navigation', { name: 'Punti raggiungibili' }).getByRole('button', { name: `Vai a ${name} · 1 azione`, exact: true }).click()
  await step('Punto 3')
  await step('Punto 5')
  await page.getByRole('button', { name: 'Passa turno', exact: true }).click()
  await step('Punto 4')
  await step('Punto 5')
  await expect(page.locator('[data-presented-scene="laboratorio"]')).toHaveAttribute('aria-busy', 'false')
}
