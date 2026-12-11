import type { CatalogueCard } from './types'
import { CARD_CATALOG } from '../../game/cards'

export async function loadCatalogue(): Promise<CatalogueCard[]> {
  return CARD_CATALOG.map(({ id, name, category, basePower, description }) => ({
    id,
    name,
    category,
    basePower,
    description,
    imageUrl: `/cards/${id}.svg`,
  }))
}
