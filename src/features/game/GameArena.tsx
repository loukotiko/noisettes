import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getCardDefinition } from '../../game'
import type { CardInstance } from '../../game'
import { supabase } from '../../lib/supabase'
import type { GameSeat, PublicGameView } from './game-view'

type GameArenaProps = { matchId: string; code: string; seats: GameSeat[] }

async function functionErrorMessage(error: { message: string; context?: unknown }) {
  if (error.context instanceof Response) {
    const body = await error.context.clone().json().catch(() => null) as { error?: unknown } | null
    if (typeof body?.error === 'string') return body.error
  }
  return error.message
}

function colorClass(color: CardInstance['color']) {
  return color === 'neutral' ? 'is-neutral' : `is-${color}`
}

function RiverCard({ card, selected, disabled, onClick }: {
  card: CardInstance
  selected: boolean
  disabled: boolean
  onClick: () => void
}) {
  const definition = getCardDefinition(card.definitionId)
  return (
    <button className={`game-card${selected ? ' is-selected' : ''}`} type="button" disabled={disabled} onClick={onClick} title={definition.description} aria-pressed={selected}>
      <span className="game-card-art"><img src={`/cards/${card.definitionId}.svg`} alt="" /><span className={`game-card-power ${colorClass(card.color)}`}>{card.currentPower}</span></span>
      <span className="game-card-name">{definition.name}</span>
      <span className="game-card-description">{definition.description}</span>
    </button>
  )
}

export default function GameArena({ matchId, code, seats }: GameArenaProps) {
  const { t } = useTranslation()
  const [game, setGame] = useState<PublicGameView | null>(null)
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [showOpening, setShowOpening] = useState(false)
  const openingShown = useRef(false)

  const refreshGame = useCallback(async () => {
    if (!supabase) throw new Error(t('auth.supabaseMissing'))
    const { data, error: invokeError } = await supabase.functions.invoke<{ game: PublicGameView }>('game', {
      body: { action: 'state', matchId },
    })
    if (invokeError) throw new Error(await functionErrorMessage(invokeError))
    if (!data?.game || !Array.isArray(data.game.board) || !Array.isArray(data.game.river)) throw new Error(t('game.invalidState'))
    setGame(data.game)
    setSelectedCardId(null)
    setError('')
  }, [matchId, t])

  useEffect(() => {
    let active = true
    async function load() {
      if (!supabase) {
        setError(t('auth.supabaseMissing'))
        setIsLoading(false)
        return
      }
      const { data, error: authError } = await supabase.auth.getUser()
      if (authError || !data.user || data.user.is_anonymous) {
        setError(t('game.connectionRequired'))
        setIsLoading(false)
        return
      }
      setCurrentUserId(data.user.id)
      try {
        await refreshGame()
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : t('game.loadError'))
      } finally {
        if (active) setIsLoading(false)
      }
    }
    void load()
    const client = supabase
    const channel = client?.channel(`game-${matchId}`).on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'matches', filter: `id=eq.${matchId}` },
      () => { void refreshGame().catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : t('game.loadError'))) },
    ).subscribe()

    return () => {
      active = false
      if (client && channel) void client.removeChannel(channel)
    }
  }, [matchId, refreshGame, t])

  useEffect(() => {
    if (!game || openingShown.current) return
    if (game.turnNumber !== 1 || game.board.some((card) => card !== null)) return
    openingShown.current = true
    setShowOpening(true)
    const timer = window.setTimeout(() => setShowOpening(false), 2800)
    return () => window.clearTimeout(timer)
  }, [game])

  const activePlayer = game?.players.find((player) => player.id === game.activePlayerId)
  const ownTurn = Boolean(currentUserId && game?.status === 'playing' && game.activePlayerId === currentUserId)
  const chosenCard = game?.river.find((card) => card.instanceId === selectedCardId)
  const legalPositions = useMemo(() => {
    if (!game || !selectedCardId) return new Set<number>()
    return new Set(game.board.flatMap((card, position) => card === null ? [position] : []))
  }, [game, selectedCardId])

  async function submitMove(position: number) {
    if (!supabase || !ownTurn || !chosenCard || isSubmitting || showOpening) return
    setIsSubmitting(true)
    setError('')
    try {
      const { error: moveError } = await supabase.functions.invoke('game', {
        body: { action: 'play', matchId, instanceId: chosenCard.instanceId, position },
      })
      if (moveError) {
        setError(await functionErrorMessage(moveError))
        await refreshGame().catch(() => undefined)
      } else {
        await refreshGame().catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : t('game.loadError')))
      }
    } catch (moveError) {
      setError(moveError instanceof Error ? moveError.message : t('game.loadError'))
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading) {
    return <main className="game-page" data-testid="game-loading" aria-busy="true"><div className="game-loader"><span className="game-rune">ᚱ</span><p>{t('game.loading')}</p></div></main>
  }

  if (!game) {
    return <main className="game-page" data-testid="game-error"><div className="game-error-card"><p className="game-kicker">{t('game.room', { code })}</p><h1>{t('game.cannotStart')}</h1><p>{error || t('game.loadError')}</p><button className="game-action" type="button" onClick={() => { setIsLoading(true); void refreshGame().catch((failure) => setError(failure instanceof Error ? failure.message : t('game.loadError'))).finally(() => setIsLoading(false)) }}>{t('game.retry')}</button></div></main>
  }

  const leadSeat = seats.find((seat) => seat.playerId === game.activePlayerId)
  const winnerSeat = seats.find((seat) => seat.playerId === game.winnerId)
  const sortedPlayers = [...game.players].sort((a, b) => a.color === 'blue' ? -1 : b.color === 'blue' ? 1 : 0)

  return (
    <main className="game-page" data-testid="game-page" aria-busy={isSubmitting}>
      <div className="game-frame">
        <header className="game-heading">
          <div><p className="game-kicker">{t('game.room', { code })}</p><h1>{t('game.title')}</h1></div>
          <div className="game-heading-right"><span className="game-status"><i />{game.status === 'finished' ? t('game.finished') : t('game.live')}</span><span className="game-turn">{t('game.turn', { number: game.turnNumber })}</span></div>
        </header>

        <section className="game-scorebar" aria-label={t('game.scoreboard')}>
          {sortedPlayers.map((player) => {
            const seat = seats.find((entry) => entry.playerId === player.id)
            const isActive = player.id === game.activePlayerId && game.status === 'playing'
            return (
              <article className={`game-player game-player-${player.color}${isActive ? ' is-active' : ''}`} key={player.id}>
                <span className="game-player-stone" aria-hidden="true">{player.color === 'blue' ? '✦' : '✹'}</span>
                <div className="game-player-info"><span className="game-player-label">{t(player.color === 'blue' ? 'game.blue' : 'game.red')}{player.id === currentUserId ? ` · ${t('game.you')}` : ''}</span><strong>{seat?.deckName ?? t('game.player', { number: seat?.seat ?? 1 })}</strong><span className="game-player-turn">{isActive ? t('game.playingNow') : t('game.waitingTurn')}</span></div>
                <strong className="game-score">{game.score[player.id] ?? 0}</strong>
              </article>
            )
          })}
          <div className="game-vs" aria-hidden="true">VS</div>
        </section>

        <div className="game-layout">
          <section className="game-table-panel" aria-labelledby="board-title">
            <div className="game-panel-heading"><div><p className="game-kicker">{t('game.battlefield')}</p><h2 id="board-title">{t('game.board')}</h2></div><span className="game-board-count">{game.board.filter(Boolean).length}<i>/25</i></span></div>
            <div className="game-board" role="grid" aria-label={t('game.board')}>
              {game.board.map((card, position) => {
                const legal = legalPositions.has(position) && ownTurn && !isSubmitting && !showOpening
                return (
                  <button className={`game-cell${card ? ' has-card' : ''}${legal ? ' is-legal' : ''}${!card && chosenCard && !legal ? ' is-unavailable' : ''}`} key={position} type="button" role="gridcell" disabled={Boolean(card) || !legal} onClick={() => void submitMove(position)} aria-label={card ? t('game.occupied', { name: getCardDefinition(card.definitionId).name, position: position + 1 }) : legal ? t('game.placeAt', { position: position + 1 }) : t('game.emptyCell', { position: position + 1 })}>
                    {card ? <span className={`game-board-card ${colorClass(card.color)}`}><img src={`/cards/${card.definitionId}.svg`} alt="" /><b>{card.currentPower}</b><span>{getCardDefinition(card.definitionId).name}</span></span> : <span className="game-cell-number">{String(position + 1).padStart(2, '0')}</span>}
                    {legal && <span className="game-cell-plus" aria-hidden="true">+</span>}
                  </button>
                )
              })}
            </div>
            <div className="game-river-heading"><div><p className="game-kicker">{t('game.sharedRiver')}</p><h2>{t('game.chooseCard')}</h2></div><span>{game.poolCount} {t('game.inPool')}</span></div>
            <div className="game-river" aria-label={t('game.sharedRiver')}>
              {game.river.map((card) => <RiverCard key={card.instanceId} card={card} selected={card.instanceId === selectedCardId} disabled={!ownTurn || isSubmitting || showOpening} onClick={() => setSelectedCardId(card.instanceId === selectedCardId ? null : card.instanceId)} />)}
              {game.river.length === 0 && <p className="game-empty-river">{t('game.riverEmpty')}</p>}
            </div>
            <p className={`game-prompt${!ownTurn ? ' is-waiting' : ''}`} role="status" aria-live="polite">{game.status === 'finished' ? t('game.resultReady') : isSubmitting ? t('game.sendingMove') : ownTurn ? chosenCard ? t('game.pickCell', { name: getCardDefinition(chosenCard.definitionId).name }) : t('game.pickCard') : t('game.waitingFor', { name: leadSeat?.deckName ?? t('game.opponent') })}</p>
          </section>

          <aside className="game-side-panel">
            <section className="game-turn-card"><p className="game-kicker">{t('game.turnOrder')}</p><span className={`game-turn-emblem ${activePlayer?.color ?? ''}`}>{activePlayer?.color === 'red' ? '✹' : '✦'}</span><p className="game-turn-label">{game.status === 'finished' ? t('game.endOfMatch') : t('game.activePlayer')}</p><h2>{leadSeat?.deckName ?? t('game.player', { number: seats.find((seat) => seat.playerId === activePlayer?.id)?.seat ?? 1 })}</h2><span className="game-turn-color">{activePlayer?.color === 'blue' ? t('game.blue') : t('game.red')}</span></section>
            <section className="game-history"><div className="game-history-title"><p className="game-kicker">{t('game.log')}</p><span>{game.events.length.toString().padStart(2, '0')}</span></div><ol>{game.events.slice(-7).reverse().map((event, index) => <li className={index === 0 ? 'is-new' : ''} key={`${event.type}-${event.cardInstanceId ?? 'match'}-${index}`}><i aria-hidden="true" />{event.message}</li>)}</ol></section>
            <p className="game-rule-note">{t('game.ruleNote')}</p>
          </aside>
        </div>
      </div>

      {error && <div className="game-toast" role="status"><span>{error}</span><button type="button" onClick={() => setError('')} aria-label={t('game.dismiss')}>×</button></div>}
      {showOpening && (
        <div className="game-opening" role="dialog" aria-modal="true" aria-label={t('game.firstPlayer')}>
          <div className="game-opening-card"><span className="game-opening-rune">ᚱ</span><p className="game-kicker">{t('game.openingEyebrow')}</p><h2>{t('game.firstPlayer')}</h2><div className="game-coin"><span>ᚱ</span></div><p>{t('game.chanceChooses')}</p><strong>{leadSeat?.deckName ?? t('game.player', { number: leadSeat?.seat ?? 1 })}</strong><span className={`game-opening-color ${activePlayer?.color ?? 'blue'}`}>{activePlayer?.color === 'red' ? t('game.red') : t('game.blue')} · {t('game.starts')}</span></div>
        </div>
      )}
      {game.status === 'finished' && (
        <div className="game-opening game-result-overlay" role="dialog" aria-modal="true" aria-labelledby="game-result-title">
          <section className="game-opening-card game-result-card"><span className="game-opening-rune">{winnerSeat ? '✦' : '◇'}</span><p className="game-kicker">{t('game.gameOver')}</p><h2 id="game-result-title">{winnerSeat ? t('game.victory') : t('game.draw')}</h2>{winnerSeat && <strong>{winnerSeat.deckName ?? t('game.player', { number: winnerSeat.seat })}</strong>}<div className="game-final-score">{sortedPlayers.map((player) => <span key={player.id}>{game.score[player.id] ?? 0}</span>)}</div><p>{t('game.finalScore')}</p><a className="game-action" href="/lobby">{t('game.backToLobby')}</a></section>
        </div>
      )}
    </main>
  )
}
