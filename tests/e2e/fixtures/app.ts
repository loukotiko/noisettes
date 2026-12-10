import { expect, test as base } from '@playwright/test'
import type { Browser, Page, Request } from '@playwright/test'

export type CatalogueCard = {
  id: string
  name: string
  imageUrl: string
  description: string
}

export const catalogueCards = JSON.parse(process.env.PLAYWRIGHT_CATALOG_JSON ?? '[]') as CatalogueCard[]

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:4173'
let matchPlayers = new Set<string>()
let matchDeckNames = new Map<string, string>()
let matchCreated = false

function makeTestUser(userId: string) {
  return {
    id: userId,
    aud: 'authenticated',
    role: 'authenticated',
    email: `${userId}@example.test`,
    app_metadata: { provider: 'google', providers: ['google'] },
    user_metadata: { full_name: 'E2E Player' },
  }
}

function makeTestSession(userId: string) {
  return {
    access_token: `e2e-access-token-${userId}`,
    refresh_token: `e2e-refresh-token-${userId}`,
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: makeTestUser(userId),
  }
}

function userIdFromRequest(request: Request) {
  const authorization = request.headers()['authorization'] ?? ''
  return authorization.replace('Bearer e2e-access-token-', '') || 'e2e-user'
}

export function resetMatchFixture() {
  matchPlayers = new Set()
  matchDeckNames = new Map()
  matchCreated = false
}

async function installSupabaseMocks(page: Page) {
  await page.route('https://e2e-project.supabase.co/**', async (route) => {
    const requestUrl = new URL(route.request().url())

    if (requestUrl.pathname === '/auth/v1/authorize') {
      const callbackUrl = new URL(requestUrl.searchParams.get('redirect_to') ?? '/login', baseURL)
      callbackUrl.hash = new URLSearchParams({
        access_token: 'e2e-access-token-e2e-user',
        refresh_token: 'e2e-refresh-token-e2e-user',
        token_type: 'bearer',
        expires_in: '3600',
      }).toString()
      await route.fulfill({ status: 302, headers: { location: callbackUrl.toString() } })
      return
    }

    if (requestUrl.pathname === '/auth/v1/token' || requestUrl.pathname === '/auth/v1/user') {
      await route.fulfill({
        json: requestUrl.pathname.endsWith('/user') ? makeTestUser('e2e-user') : makeTestSession('e2e-user'),
      })
      return
    }

    if (requestUrl.pathname === '/rest/v1/cards') {
      await route.fulfill({
        json: catalogueCards.map(({ id, name, imageUrl, description }) => ({
          id,
          name,
          image_url: imageUrl,
          description,
        })),
        headers: { 'content-range': `0-${catalogueCards.length - 1}/${catalogueCards.length}` },
      })
      return
    }

    if (requestUrl.pathname === '/rest/v1/matches') {
      const userId = userIdFromRequest(route.request())
      const requestedMatch = requestUrl.searchParams.get('id')
      if (requestedMatch !== 'eq.e2e-match' || !matchPlayers.has(userId)) {
        await route.fulfill({ json: [] })
        return
      }

      await route.fulfill({
        json: {
          id: 'e2e-match',
          code: 'E2E123',
          status: matchPlayers.size === 2 ? 'in_progress' : 'waiting',
          match_players: [...matchPlayers].map((playerId, index) => ({
            seat: index + 1,
            deck_name: matchDeckNames.get(playerId) ?? null,
          })),
        },
      })
      return
    }

    if (requestUrl.pathname === '/rest/v1/decks') {
      await route.fulfill({
        json: [{ id: 'e2e-deck', name: 'E2E deck', deck_cards: catalogueCards.slice(0, 10).map((card) => ({ card_id: card.id })) }],
      })
      return
    }

    if (requestUrl.pathname === '/rest/v1/rpc/create_match') {
      const payload = JSON.parse(route.request().postData() ?? '{}') as { p_deck_id?: unknown }
      if (payload.p_deck_id !== 'e2e-deck') {
        await route.fulfill({ status: 400, json: { message: 'Deck introuvable' } })
        return
      }
      const userId = userIdFromRequest(route.request())
      matchPlayers = new Set([userId])
      matchDeckNames = new Map([[userId, 'E2E deck']])
      matchCreated = true
      await route.fulfill({ json: { match_id: 'e2e-match', code: 'E2E123' } })
      return
    }

    if (requestUrl.pathname === '/rest/v1/rpc/prepare_match_join') {
      const userId = userIdFromRequest(route.request())
      if (!matchCreated) {
        await route.fulfill({ status: 400, json: { message: 'Table introuvable' } })
        return
      }
      if (matchPlayers.has(userId)) {
        await route.fulfill({ status: 400, json: { message: 'Le créateur ne peut pas rejoindre sa propre table' } })
        return
      }
      if (matchPlayers.size >= 2 && !matchPlayers.has(userId)) {
        await route.fulfill({ status: 400, json: { message: 'La partie est complète' } })
        return
      }
      await route.fulfill({ json: 'e2e-match' })
      return
    }

    if (requestUrl.pathname === '/rest/v1/rpc/confirm_match_join') {
      const userId = userIdFromRequest(route.request())
      const payload = JSON.parse(route.request().postData() ?? '{}') as { p_match_id?: unknown; p_deck_id?: unknown }
      if (!matchCreated || payload.p_match_id !== 'e2e-match' || payload.p_deck_id !== 'e2e-deck' || matchPlayers.size >= 2) {
        await route.fulfill({ status: 400, json: { message: 'Impossible de confirmer la jonction' } })
        return
      }
      matchPlayers.add(userId)
      matchDeckNames.set(userId, 'E2E deck')
      await route.fulfill({ json: 'e2e-match' })
      return
    }

    if (requestUrl.pathname === '/rest/v1/rpc/save_deck') {
      const payload = JSON.parse(route.request().postData() ?? '{}') as { p_name?: unknown; p_card_ids?: unknown }
      const name = payload.p_name
      const cardIds = payload.p_card_ids
      if (typeof name !== 'string' || name.trim().length === 0 || name.trim().length > 40 || !Array.isArray(cardIds) || cardIds.length !== 10 || new Set(cardIds).size !== 10) {
        await route.fulfill({ status: 400, json: { message: 'A deck must contain 10 distinct cards' } })
        return
      }
      await route.fulfill({ json: 'e2e-saved-deck' })
      return
    }

    await route.fulfill({ json: [] })
  })
}

export const test = base.extend<{ authenticatedPage: Page }>({
  page: async ({ page }, use) => {
    await installSupabaseMocks(page)
    await use(page)
  },
  authenticatedPage: async ({ page }, use) => {
    await page.goto('/')
    await page.evaluate((session) => {
      localStorage.setItem('sb-e2e-project-auth-token', JSON.stringify(session))
    }, makeTestSession('e2e-user'))
    await page.reload()
    await use(page)
  },
})

export async function openAuthenticatedPage(browser: Browser, userId: string) {
  const context = await browser.newContext()
  const page = await context.newPage()
  await installSupabaseMocks(page)
  await page.goto(baseURL)
  await page.evaluate((session) => {
    localStorage.setItem('sb-e2e-project-auth-token', JSON.stringify(session))
  }, makeTestSession(userId))
  await page.reload()
  return { context, page }
}

export { expect }