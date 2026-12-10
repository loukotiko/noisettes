import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { supabase } from '../../lib/supabase'
import { loadMatchRoom } from './matches'
import type { MatchRoom } from './matches'

type RoomState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'loaded'; room: MatchRoom }

export default function MatchRoomPage() {
  const { t } = useTranslation()
  const { matchId } = useParams()
  const [state, setState] = useState<RoomState>({ status: 'loading' })

  useEffect(() => {
    let active = true

    async function refreshRoom() {
      if (!matchId) {
        setState({ status: 'error' })
        return
      }

      try {
        const room = await loadMatchRoom(matchId)
        if (active) setState({ status: 'loaded', room })
      } catch {
        if (active) setState({ status: 'error' })
      }
    }

    void refreshRoom()

    const client = supabase
    const channel = client && matchId
      ? client
          .channel(`match-room-${matchId}`)
          .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'matches', filter: `id=eq.${matchId}` }, () => {
            void refreshRoom()
          })
          .subscribe()
      : null

    return () => {
      active = false
      if (client && channel) void client.removeChannel(channel)
    }
  }, [matchId])

  return (
    <>
      <header className="topbar">
        <div className="wordmark"><span className="wordmark-mark">T</span> tour de jeu</div>
      </header>
      {state.status === 'loading' && <main className="match-room-page" data-testid="match-room-loading" aria-busy="true" />}
      {state.status === 'error' && <main className="match-room-page"><p className="feedback is-error" role="status">{t('matchRoom.error')}</p></main>}
      {state.status === 'loaded' && (
        <main className="match-room-page" data-testid="match-room">
          <section aria-labelledby="match-room-title">
            <div className="match-room-heading">
              <p className="eyebrow">{t('matchRoom.eyebrow')}</p>
              <h1 id="match-room-title" className="match-code" data-testid="match-code">{state.room.code}</h1>
            </div>
            <div className="match-room-seats">
              {[1, 2].map((seatNumber) => {
                const seat = state.room.seats.find((entry) => entry.seat === seatNumber)
                return (
                  <article className="match-room-seat" key={seatNumber} data-testid={`player-seat-${seatNumber}`}>
                    <p className="eyebrow">{t('matchRoom.player', { number: seatNumber })}</p>
                    <h2>{seat?.deckName ?? t('matchRoom.waiting')}</h2>
                  </article>
                )
              })}
            </div>
          </section>
        </main>
      )}
      <footer><span>{t('common.footerBrand')}</span></footer>
    </>
  )
}