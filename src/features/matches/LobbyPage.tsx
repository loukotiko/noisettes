import type { FormEvent } from 'react'
import { useEffect, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import type { TFunction } from 'i18next'
import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { supabase } from '../../lib/supabase'
import { loadSavedDecks } from '../decks/decks'
import type { SavedDeck } from '../decks/decks'
import { confirmMatchJoin, createMatch, prepareMatchJoin } from './matches'
import DeckSelection from './DeckSelection'

type ActiveMatch = {
  id: string
  code: string
}

type PendingJoin = {
  id: string
  code: string
  decks: SavedDeck[]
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
  const [feedback, setFeedback] = useState(() => t('lobby.defaultFeedback'))
  const [isFeedbackError, setIsFeedbackError] = useState(false)
  const [connectionLabel, setConnectionLabel] = useState(() => t('lobby.connectionOnline'))
  const [activeMatch, setActiveMatch] = useState<ActiveMatch | null>(null)
  const [pendingCreateDecks, setPendingCreateDecks] = useState<SavedDeck[] | null>(null)
  const [pendingJoin, setPendingJoin] = useState<PendingJoin | null>(null)
  const [matchStatus, setMatchStatus] = useState(() => t('lobby.statusWaiting'))
  const [liveState, setLiveState] = useState(() => t('lobby.realtimeConnecting'))
  const [roomCode, setRoomCode] = useState('')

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
        setConnectionLabel(status === 'SUBSCRIBED' ? t('lobby.connectionOnline') : t('lobby.connectionConnecting'))
      })

    return () => {
      void client.removeChannel(channel)
    }
  }, [activeMatch, navigate, t])

  async function handleCreateMatch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    try {
      await requireAuthenticatedClient(t)
      const decks = await loadSavedDecks()
      if (decks.length === 0) {
        setFeedback(t('lobby.createNoDecks'))
        setIsFeedbackError(true)
        return
      }
      setPendingCreateDecks(decks)
      setIsFeedbackError(false)
    } catch {
      setFeedback(t('lobby.createError'))
      setIsFeedbackError(true)
    }
  }

  async function handleConfirmCreate(deckId: string) {
    await requireAuthenticatedClient(t)
    const createdMatch = await createMatch(deckId)
    setActiveMatch(createdMatch)
    setMatchStatus(t('lobby.statusWaiting'))
    setFeedback(t('lobby.created'))
    setIsFeedbackError(false)
    setPendingCreateDecks(null)
  }

  async function handleJoinMatch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    try {
      await requireAuthenticatedClient(t)
      const code = roomCode.trim().toUpperCase()
      const matchId = await prepareMatchJoin(code)
      const decks = await loadSavedDecks()
      if (decks.length === 0) {
        setFeedback(t('lobby.noDecks'))
        setIsFeedbackError(true)
        return
      }
      setPendingJoin({ id: matchId, code, decks })
      setIsFeedbackError(false)
    } catch (error) {
      const errorKey = error instanceof Error ? serverErrorKeys[error.message] : undefined
      setFeedback(t(errorKey ?? 'lobby.joinError'))
      setIsFeedbackError(true)
    }
  }

  async function handleConfirmJoin(deckId: string) {
    if (!pendingJoin) return

    await confirmMatchJoin(pendingJoin.id, deckId)
    navigate(`/matches/${pendingJoin.id}`)
  }

  return (
    <>
      <header className="topbar">
        <Link className="wordmark" to="/" aria-label={t('common.homeAria')}><span className="wordmark-mark">T</span> {t('common.brand')}</Link>
        <div className="connection"><span className="connection-dot"></span><span id="connection-label">{connectionLabel}</span></div>
      </header>
      <main className="lobby-page" data-testid="multiplayer-access">
        {pendingJoin ? (
          <DeckSelection
            decks={pendingJoin.decks}
            confirmLabel={t('deckSelection.join')}
            confirmTestId="confirm-join"
            onConfirm={handleConfirmJoin}
          />
        ) : pendingCreateDecks ? (
          <DeckSelection
            decks={pendingCreateDecks}
            confirmLabel={t('deckSelection.create')}
            confirmTestId="confirm-create"
            onConfirm={handleConfirmCreate}
          />
        ) : (
        <section className="lobby" aria-labelledby="lobby-title" data-testid="lobby">
          <div className="lobby-heading">
            <div><p className="eyebrow">{t('lobby.lobbyEyebrow')}</p><h2 id="lobby-title">{t('lobby.title')}</h2></div>
            <span className="step-number">{t('lobby.steps')}</span>
          </div>
          <div className="lobby-actions">
            <form id="create-form" className="create-panel" onSubmit={handleCreateMatch}>
              <div className="panel-symbol symbol-create" aria-hidden="true">+</div>
              <div className="panel-copy"><h3>{t('lobby.createTitle')}</h3><p>{t('lobby.createDescription')}</p></div>
              <button className="button button-dark" type="submit" data-testid="create-match" disabled={!supabase}>{t('lobby.createButton')} <span aria-hidden="true">↗</span></button>
            </form>
            <form id="join-form" className="join-panel" onSubmit={handleJoinMatch}>
              <label htmlFor="room-code">{t('lobby.joinLabel')}</label>
              <div className="join-controls">
                <input id="room-code" name="code" type="text" data-testid="join-code" inputMode="text" autoComplete="off" autoCapitalize="characters" maxLength={6} placeholder={t('lobby.codePlaceholder')} required value={roomCode} onChange={(event) => setRoomCode(event.target.value)} />
                <button className="button button-red" type="submit" data-testid="join-match" disabled={!supabase}>{t('lobby.joinButton')} <span aria-hidden="true">→</span></button>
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
      <footer><span>{t('common.footerBrand')} <span className="footer-dot">●</span> {t('lobby.footerTag')}</span></footer>
    </>
  )
}