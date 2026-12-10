import { catalogueCards, expect, test } from './fixtures/app'

test('US-008: un utilisateur crée un deck de 10 cartes distinctes depuis tout le catalogue', async ({ authenticatedPage }) => {
  expect(catalogueCards.length, 'Configure PLAYWRIGHT_CATALOG_JSON avec au moins 10 cartes').toBeGreaterThanOrEqual(10)

  await authenticatedPage.goto('/')
  await authenticatedPage.getByTestId('open-collection-home').click()
  await authenticatedPage.getByTestId('create-deck').click()
  await authenticatedPage.getByTestId('deck-name').fill('Deck de test')
  await expect(authenticatedPage.getByTestId('deck-card')).toHaveCount(catalogueCards.length)

  const availableIds = await authenticatedPage.getByTestId('deck-card').evaluateAll((cards) =>
    cards.map((card) => (card as HTMLElement).dataset.cardId ?? ''),
  )
  expect(new Set(availableIds)).toEqual(new Set(catalogueCards.map((card) => card.id)))

  for (const cardId of catalogueCards.slice(0, 9).map((card) => card.id)) {
    await authenticatedPage.getByTestId(`select-card-${cardId}`).click()
  }
  await expect(authenticatedPage.getByTestId('save-deck')).toBeDisabled()

  await authenticatedPage.getByTestId(`select-card-${catalogueCards[9].id}`).click()
  await expect(authenticatedPage.getByTestId('selected-card-count')).toHaveText('10')
  await expect(authenticatedPage.getByTestId('save-deck')).toBeEnabled()
  await authenticatedPage.getByTestId('save-deck').click()

  await expect(authenticatedPage.getByTestId('saved-deck')).toBeVisible()
})