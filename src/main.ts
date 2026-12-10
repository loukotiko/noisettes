import { RealtimeChannel } from '@supabase/supabase-js'
import './lobby.css'
import { supabase } from './lib/supabase'

const app = document.querySelector<HTMLDivElement>('#app')!

app.innerHTML = `
  <header class="topbar">
    <a class="wordmark" href="/" aria-label="Tour de jeu, accueil"><span class="wordmark-mark">T</span> tour de jeu</a>
    <div class="connection"><span class="connection-dot"></span><span id="connection-label">${supabase ? 'Supabase prêt' : 'À configurer'}</span></div>
  </header>
  <main>
    <section class="intro" aria-labelledby="page-title">
      <div class="intro-copy">
        <p class="eyebrow">MULTIJOUEUR · TOUR PAR TOUR</p>
        <h1 id="page-title">À toi<br />de jouer<span class="title-period">.</span></h1>
        <p class="lede">Crée une table, invite quelqu’un avec un code, et lance la partie.</p>
      </div>
      <div class="turn-stamp" aria-hidden="true"><span>TON</span><strong>TOUR</strong><i>↘</i></div>
    </section>

    <section class="lobby" aria-labelledby="lobby-title">
      <div class="lobby-heading">
        <div><p class="eyebrow">LE LOBBY</p><h2 id="lobby-title">Choisis ta table</h2></div>
        <span class="step-number">01 / 02</span>
      </div>
      <div class="lobby-actions">
        <form id="create-form" class="create-panel">
          <div class="panel-symbol symbol-create" aria-hidden="true">+</div>
          <div class="panel-copy"><h3>Nouvelle partie</h3><p>Ouvre une table et partage son code.</p></div>
          <button class="button button-dark" type="submit" ${supabase ? '' : 'disabled'}>Créer une table <span aria-hidden="true">↗</span></button>
        </form>
        <form id="join-form" class="join-panel">
          <label for="room-code">Code de la table</label>
          <div class="join-controls">
            <input id="room-code" name="code" type="text" inputmode="text" autocomplete="off" autocapitalize="characters" maxlength="6" placeholder="Ex. A4K9Q2" required />
            <button class="button button-red" type="submit" ${supabase ? '' : 'disabled'}>Rejoindre <span aria-hidden="true">→</span></button>
          </div>
        </form>
      </div>
      <p class="feedback" id="feedback" role="status" aria-live="polite">${supabase ? 'Connecte-toi comme invité pour commencer.' : 'Ajoute les clés Supabase dans .env.local pour activer le lobby.'}</p>
      <div class="active-match" id="active-match" hidden>
        <div><p class="eyebrow">TA TABLE</p><strong class="match-code" id="match-code"></strong></div>
        <p id="match-status">En attente d’un adversaire</p>
        <span class="live-state" id="live-state">Connexion temps réel en cours</span>
      </div>
    </section>

    <section class="architecture" aria-label="Architecture">
      <div class="architecture-heading"><p class="eyebrow">SOUS LE PLATEAU</p><p>Une partie légère, un état fiable.</p></div>
      <div class="stack-list">
        <div><span class="stack-index">01</span><span class="stack-name">Netlify</span><span class="stack-role">Hébergement web</span><span class="stack-mark">↗</span></div>
        <div><span class="stack-index">02</span><span class="stack-name">Supabase</span><span class="stack-role">Auth · PostgreSQL · Realtime</span><span class="stack-mark">↗</span></div>
        <div><span class="stack-index">03</span><span class="stack-name">Postgres RPC</span><span class="stack-role">Règles et validation des coups</span><span class="stack-mark">↗</span></div>
      </div>
    </section>
  </main>
  <footer><span>TOUR DE JEU <span class="footer-dot">●</span> SQUELETTE MULTIJOUEUR</span><a href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">Ouvrir Supabase ↗</a></footer>
`

const feedback = document.querySelector<HTMLParagraphElement>('#feedback')!
const connectionLabel = document.querySelector<HTMLSpanElement>('#connection-label')!
const activeMatch = document.querySelector<HTMLDivElement>('#active-match')!
const roomCodeInput = document.querySelector<HTMLInputElement>('#room-code')!
let activeChannel: RealtimeChannel | null = null

function showFeedback(message: string, isError = false) {
  feedback.textContent = message
  feedback.classList.toggle('is-error', isError)
}

async function ensureGuestSession() {
  if (!supabase) throw new Error('Supabase n’est pas configuré. Consulte le fichier README.')
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
  if (sessionError) throw sessionError
  if (sessionData.session) return

  const { error } = await supabase.auth.signInAnonymously()
  if (error) throw error
}

function watchMatch(matchId: string) {
  if (!supabase) return
  if (activeChannel) void supabase.removeChannel(activeChannel)

  activeChannel = supabase
    .channel(`match-${matchId}`)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'matches', filter: `id=eq.${matchId}` }, (payload) => {
      const updatedMatch = payload.new as { status: string }
      const matchStatus = document.querySelector<HTMLParagraphElement>('#match-status')!
      matchStatus.textContent = updatedMatch.status === 'in_progress' ? 'La partie a commencé' : 'En attente d’un adversaire'
    })
    .subscribe((status) => {
      const liveState = document.querySelector<HTMLSpanElement>('#live-state')!
      liveState.textContent = status === 'SUBSCRIBED' ? 'Connecté en temps réel' : 'Connexion temps réel en cours'
      connectionLabel.textContent = status === 'SUBSCRIBED' ? 'En ligne' : 'Connexion…'
    })
}

function openMatch(matchId: string, code: string) {
  activeMatch.hidden = false
  document.querySelector<HTMLElement>('#match-code')!.textContent = code
  document.querySelector<HTMLParagraphElement>('#match-status')!.textContent = 'En attente d’un adversaire'
  watchMatch(matchId)
}

document.querySelector<HTMLFormElement>('#create-form')!.addEventListener('submit', async (event) => {
  event.preventDefault()
  try {
    await ensureGuestSession()
    const { data, error } = await supabase!.rpc('create_match')
    if (error) throw error
    const createdMatch = data as { match_id: string; code: string }
    openMatch(createdMatch.match_id, createdMatch.code)
    showFeedback('Table créée. Envoie ce code à ton adversaire.')
  } catch (error) {
    showFeedback(error instanceof Error ? error.message : 'Impossible de créer la table.', true)
  }
})

document.querySelector<HTMLFormElement>('#join-form')!.addEventListener('submit', async (event) => {
  event.preventDefault()
  try {
    await ensureGuestSession()
    const code = roomCodeInput.value.trim().toUpperCase()
    const { data, error } = await supabase!.rpc('join_match', { p_code: code })
    if (error) throw error
    openMatch(data as string, code)
    showFeedback('Tu as rejoint la table. Bonne partie !')
  } catch (error) {
    showFeedback(error instanceof Error ? error.message : 'Impossible de rejoindre cette table.', true)
  }
})
