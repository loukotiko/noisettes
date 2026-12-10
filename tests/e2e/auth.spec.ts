import { expect, test } from './fixtures/app'

test('US-002: un visiteur se connecte avec Google et accède au multijoueur', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('open-login').click()
  await page.getByTestId('sign-in-google').click()

  await expect(page.getByTestId('multiplayer-access')).toBeVisible()
  await expect(page.getByTestId('lobby')).toBeVisible()
})

test('US-006: après connexion depuis la collection, le visiteur reprend la création de deck', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('open-collection-menu').click()
  await page.getByTestId('create-deck').click()
  await page.getByTestId('sign-in-google').click()

  await expect(page.getByTestId('deck-builder')).toBeVisible()
})