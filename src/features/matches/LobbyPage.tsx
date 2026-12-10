import type { FormEvent } from 'react'
import { useEffect, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import type { TFunction } from 'i18next'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import AppLayout from '../../components/AppLayout'
import { supabase } from '../../lib/supabase'
import { loadSavedDecks } from '../decks/decks'
import type { SavedDeck } from '../decks/decks'
import { confirmMatchJoin, createMatch, prepareMatchJoin } from './matches'

type DecksState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'loaded'; decks: SavedDeck[] }

type ActiveMatch = {
  id: string
  code: string
}

const serverErrorKeys: Record<string, string> = {
  'La partie est complète': 'lobby.fullError',
  'Table introuvable ou déjà commencée': 'lobby.unavailableError',
  'Le créateur ne peut pas rejoindre sa propre table': 'lobby.ownTableError',
  'Deck introuvable': 'lobby.deckNotFound',
}

function requireAuthenticatedClient(t: TFunction) {
  const client = supabase
  if (!client) throw new Error(t('auth.supabaseMissing'))
  return client.auth.getSession().then(({ data, error }) => {
    if (error) throw error
    if (!data.session || data.session.user.is_anonymous) throw new Error(t('lobby.authRequired'))
    return client
  })
}

export default function LobbyPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [decksState, setDecksState] = useState<DecksState>({ status: 'loading' })
  const [selectedDeckId, setSelectedDeckId] = useState<string | null>(null)
  const [activeMatch, setActiveMatch] = useState<ActiveMatch | null>(null)
  const [roomCode, setRoomCode] = useState('')
  const [feedback, setFeedback] = useState('')
  const [isFeedbackError, setIsFeedbackError] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [matchStatus, setMatchStatus] = useState(() => t('lobby.statusWaiting'))
  const [liveState, setLiveState] = useState(() => t('lobby.realtimeConnecting'))

  useEffect(() => {
    let active = true

    void loadSavedDecks()
      .then((decks) => {
        if (!active) return
        if (decks.length === 0) {
          navigate('/decks/new?next=%2Flobby', { replace: true })
          return
        }
        setDecksState({ status: 'loaded', decks })
      })
      .catch(() => {
        if (active) setDecksState({ status: 'error' })
      })

    return () => {
      active = false
    }
  }, [navigate])

  useEffect(() => {
    const client = supabase
    if (!client || !activeMatch) return

    const channel: RealtimeChannel = client
      .channel(`match-${activeMatch.id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'matches', filter: `id=eq.${activeMatch.id}` }, (payload) => {
        const updatedMatch = payload.new as { status: string }
        if (updatedMatch.status === 'in_progress') {
          navigate(`/matches/${activeMatch.id}`)
          return
        }
        setMatchStatus(t('lobby.statusWaiting'))
      })
      .subscribe((status) => {
        setLiveState(status === 'SUBSCRIBED' ? t('lobby.realtimeConnected') : t('lobby.realtimeConnecting'))
      })

    return () => {
      void client.removeChannel(channel)
    }
  }, [activeMatch, navigate, t])

  async function handleCreateMatch() {
    if (!selectedDeckId || isSubmitting) return

    setIsSubmitting(true)
    setFeedback('')
    try {
      await requireAuthenticatedClient(t)
      const createdMatch = await createMatch(selectedDeckId)
      setActiveMatch(createdMatch)
      setMatchStatus(t('lobby.statusWaiting'))
      setFeedback(t('lobby.created'))
      setIsFeedbackError(false)
    } catch {
      setFeedback(t('lobby.createError'))
      setIsFeedbackError(true)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleJoinMatch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedDeckId || isSubmitting) return

    setIsSubmitting(true)
    setFeedback('')
    try {
      await requireAuthenticatedClient(t)
      const code = roomCode.trim().toUpperCase()
      const matchId = await prepareMatchJoin(code)
      await confirmMatchJoin(matchId, selectedDeckId)
      navigate(`/matches/${matchId}`)
    } catch (error) {
      const errorKey = error instanceof Error ? serverErrorKeys[error.message] : undefined
      setFeedback(t(errorKey ?? 'lobby.joinError'))
      setIsFeedbackError(true)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AppLayout>
      <main className="lobby-page" data-testid="multiplayer-access" aria-busy={decksState.status === 'loading' || isSubmitting}>
        {decksState.status === 'loading' && <p className="feedback" role="status">{t('lobby.loadingDecks')}</p>}
        {decksState.status === 'error' && <p className="feedback is-error" role="status">{t('lobby.decksError')}</p>}
        {decksState.status === 'loaded' && (
          <section className="lobby" aria-labelledby="lobby-title" data-testid="lobby">
            <div className="lobby-heading">
              <div><p className="eyebrow">{t('lobby.lobbyEyebrow')}</p><h1 id="lobby-title">{t('lobby.title')}</h1></div>
              <span className="step-number">{t('lobby.steps')}</span>
            </div>

            <fieldset className="play-deck-picker">
              <legend>{t('lobby.chooseDeck')}</legend>
              <div className="deck-options">
                {decksState.decks.map((deck) => (
                  <button
                    className="deck-option"
                    key={deck.id}
                    type="button"
                    data-testid={`deck-option-${deck.id}`}
                    aria-pressed={selectedDeckId === deck.id}
                    disabled={isSubmitting}
                    onClick={() => setSelectedDeckId(deck.id)}
                  >
                    {deck.name}
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="lobby-actions">
              <div className="create-panel">
                <div className="panel-symbol symbol-create" aria-hidden="true">+</div>
                <div className="panel-copy"><h2>{t('lobby.createTitle')}</h2><p>{t('lobby.createDescription')}</p></div>
                <button className="button button-dark" type="button" data-testid="create-match" disabled={!selectedDeckId || isSubmitting || !supabase} onClick={handleCreateMatch}>
                  {t('lobby.createButton')} <span aria-hidden="true">↗</span>
                </button>
              </div>
              <form id="join-form" className="join-panel" onSubmit={handleJoinMatch}>
                <label htmlFor="room-code">{t('lobby.joinLabel')}</label>
                <div className="join-controls">
                  <input id="room-code" name="code" type="text" data-testid="join-code" inputMode="text" autoComplete="off" autoCapitalize="characters" maxLength={6} placeholder={t('lobby.codePlaceholder')} required value={roomCode} onChange={(event) => setRoomCode(event.target.value)} />
                  <button className="button button-red" type="submit" data-testid="join-match" disabled={!selectedDeckId || isSubmitting || !supabase}>{t('lobby.joinButton')} <span aria-hidden="true">→</span></button>
                </div>
              </form>
            </div>

            <p className={`feedback${isFeedbackError ? ' is-error' : ''}`} id="feedback" data-testid={isFeedbackError ? 'join-error' : undefined} role="status" aria-live="polite">{feedback}</p>
            {activeMatch && (
              <div className="active-match" data-testid="active-match">
                <div><p className="eyebrow">{t('lobby.yourTable')}</p><strong className="match-code" id="match-code" data-testid="match-code">{activeMatch.code}</strong></div>
                <p id="match-status">{matchStatus}</p>
                <span className="live-state">{liveState}</span>
              </div>
            )}
          </section>
        )}
      </main>
    </AppLayout>
  )
}
