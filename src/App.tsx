import { Navigate, Route, Routes } from 'react-router'
import './lobby.css'
import HomePage from './features/home/HomePage'
import LoginPage from './features/auth/LoginPage'
import ProtectedRoute from './features/auth/ProtectedRoute'
import CataloguePage from './features/catalogue/CataloguePage'
import LobbyPage from './features/matches/LobbyPage'
import DeckBuilderPage from './features/decks/DeckBuilderPage'
import MatchRoomPage from './features/matches/MatchRoomPage'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/lobby" element={<LobbyPage />} />
        <Route path="/decks/new" element={<DeckBuilderPage />} />
        <Route path="/matches/:matchId" element={<MatchRoomPage />} />
      </Route>
      <Route path="/collection" element={<CataloguePage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}