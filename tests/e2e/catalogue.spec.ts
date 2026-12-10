import { catalogueCards, expect, test } from './fixtures/app'

async function expectCurrentCatalogue(page: import('@playwright/test').Page) {
  expect(catalogueCards.length, 'Configure PLAYWRIGHT_CATALOG_JSON avec le catalogue du test').toBeGreaterThan(0)
  await expect(page.getByTestId('catalogue')).toBeVisible()

  const visibleIds = await page.getByTestId('catalogue-card').evaluateAll((cards) =>
    cards.map((card) => (card as HTMLElement).dataset.cardId ?? ''),
  )
  expect(new Set(visibleIds)).toEqual(new Set(catalogueCards.map((card) => card.id)))

  for (const card of catalogueCards) {
    const cardElement = page.getByTestId(`catalogue-card-${card.id}`)
    await expect(cardElement).toContainText(card.name)
    await expect(cardElement.getByRole('img')).toHaveAttribute('src', card.imageUrl)
    await expect(cardElement.getByTestId('card-description')).toHaveText(card.description)
    await expect(cardElement.getByRole('button')).toHaveCount(0)
    await expect(cardElement.getByRole('link')).toHaveCount(0)
  }
}

test('US-005: un visiteur consulte le catalogue général sans connexion', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('open-collection-menu').click()

  await expectCurrentCatalogue(page)
})

test('US-007: un utilisateur connecté consulte le catalogue complet dans sa collection', async ({ authenticatedPage }) => {
  await authenticatedPage.goto('/collection')

  await expectCurrentCatalogue(authenticatedPage)
})