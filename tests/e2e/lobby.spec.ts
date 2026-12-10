import { expect, openAuthenticatedPage, resetMatchFixture, test } from './fixtures/app'

test.beforeEach(() => {
  resetMatchFixture()
})

test('US-001: un visiteur ouvre la page d’accueil sans connexion', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByTestId('home-page')).toBeVisible()
  await expect(page.getByTestId('multiplayer-access')).toHaveCount(0)
  await expect(page.getByTestId('open-collection-menu')).toHaveAttribute('href', '/collection')
  await expect(page.getByTestId('open-collection-home')).toHaveAttribute('href', '/collection')
})

test('US-003: un utilisateur connecté crée une partie et reçoit un code', async ({ authenticatedPage }) => {
  await authenticatedPage.goto('/lobby')
  await authenticatedPage.getByTestId('create-match').click()
  await expect(authenticatedPage.getByTestId('deck-selection')).toBeVisible()
  await authenticatedPage.getByTestId('deck-option-e2e-deck').click()
  await authenticatedPage.getByTestId('confirm-create').click()

  await expect(authenticatedPage.getByTestId('match-code')).toHaveText('E2E123')
})

test('US-004: un utilisateur rejoint avec un code puis choisit un deck', async ({ browser }) => {
  const creator = await openAuthenticatedPage(browser, 'e2e-creator')
  const joiner = await openAuthenticatedPage(browser, 'e2e-joiner')
  try {
    await creator.page.goto('/lobby')
    await joiner.page.goto('/lobby')
    await creator.page.getByTestId('create-match').click()
    await expect(creator.page.getByTestId('deck-selection')).toBeVisible()
    await creator.page.getByTestId('deck-option-e2e-deck').click()
    await creator.page.getByTestId('confirm-create').click()
    await expect(creator.page.getByTestId('match-code')).toHaveText('E2E123')

    await joiner.page.getByTestId('join-code').fill('E2E123')
    await joiner.page.getByTestId('join-match').click()
    await expect(joiner.page.getByTestId('deck-selection')).toBeVisible()
    await joiner.page.getByTestId('deck-option-e2e-deck').click()
    await joiner.page.getByTestId('confirm-join').click()

    await expect(joiner.page.getByTestId('match-room')).toBeVisible()
    await expect(joiner.page.getByTestId('match-code')).toHaveText('E2E123')
    await expect(joiner.page.getByTestId('player-seat-1')).toContainText('E2E deck')
    await expect(joiner.page.getByTestId('player-seat-2')).toContainText('E2E deck')
  } finally {
    await creator.context.close()
    await joiner.context.close()
  }
})

test('US-009: une partie accueille deux joueurs et refuse le troisième', async ({ browser }) => {
  const creator = await openAuthenticatedPage(browser, 'e2e-creator')
  const joiner = await openAuthenticatedPage(browser, 'e2e-joiner')
  const thirdPlayer = await openAuthenticatedPage(browser, 'e2e-third-player')
  try {
    await creator.page.goto('/lobby')
    await joiner.page.goto('/lobby')
    await thirdPlayer.page.goto('/lobby')
    await creator.page.getByTestId('create-match').click()
    await expect(creator.page.getByTestId('deck-selection')).toBeVisible()
    await creator.page.getByTestId('deck-option-e2e-deck').click()
    await creator.page.getByTestId('confirm-create').click()
    await expect(creator.page.getByTestId('match-code')).toHaveText('E2E123')

    await joiner.page.getByTestId('join-code').fill('E2E123')
    await joiner.page.getByTestId('join-match').click()
    await expect(joiner.page.getByTestId('deck-selection')).toBeVisible()
    await joiner.page.getByTestId('deck-option-e2e-deck').click()
    await joiner.page.getByTestId('confirm-join').click()
    await expect(joiner.page.getByTestId('match-room')).toBeVisible()

    await thirdPlayer.page.getByTestId('join-code').fill('E2E123')
    await thirdPlayer.page.getByTestId('join-match').click()

    await expect(thirdPlayer.page.getByTestId('join-error')).toBeVisible()
    await expect(thirdPlayer.page.getByTestId('match-room')).toHaveCount(0)
  } finally {
    await creator.context.close()
    await joiner.context.close()
    await thirdPlayer.context.close()
  }
})