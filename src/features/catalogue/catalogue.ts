import type { CatalogueCard } from './types'
import { supabase } from '../../lib/supabase'

function parseCatalogueCard(value: unknown): CatalogueCard {
  if (typeof value !== 'object' || value === null) {
    throw new Error('Données de carte invalides.')
  }

  const row = value as Record<string, unknown>
  if (
    typeof row.id !== 'string' ||
    typeof row.name !== 'string' ||
    typeof row.image_url !== 'string' ||
    typeof row.description !== 'string'
  ) {
    throw new Error('Données de carte invalides.')
  }

  return {
    id: row.id,
    name: row.name,
    imageUrl: row.image_url,
    description: row.description,
  }
}

export async function loadCatalogue(): Promise<CatalogueCard[]> {
  if (!supabase) throw new Error('Supabase n’est pas configuré.')

  const { data, error } = await supabase
    .from('cards')
    .select('id,name,image_url,description')
    .order('id')

  if (error) throw error
  if (!Array.isArray(data)) throw new Error('Réponse de catalogue invalide.')

  return data.map(parseCatalogueCard)
}