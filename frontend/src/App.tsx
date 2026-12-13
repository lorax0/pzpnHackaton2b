import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { Layout } from './components/Layout'
import { BrandingProvider } from './hooks/BrandingContext'
import { UserProvider, useUser } from './hooks/UserContext'
import { AdminGate, AdminPage } from './pages/admin/AdminPage'
import { AdminMatchPage } from './pages/admin/AdminMatchPage'
import { AvatarPage } from './pages/AvatarPage'
import { ClipPage } from './pages/ClipPage'
import { FaceClipsAdminPage } from './pages/admin/FaceClipsAdminPage'
import { JoinLeaguePage, LeaguePage } from './pages/LeaguePage'
import { StandPage } from './pages/screens/StandPage'
import { StandArenaPage } from './pages/screens/StandArenaPage'
import { ArenaPage } from './pages/ArenaPage'
import { LoginPage } from './pages/LoginPage'
import { MatchesPage } from './pages/MatchesPage'
import { MatchPage } from './pages/match/MatchPage'
import { JoinRoomPage } from './pages/match/WatchRoomPanel'
import { ProfilePage } from './pages/ProfilePage'
import { GamesPage } from './pages/games/GamesPage'
import { RankingPage } from './pages/RankingPage'
import { ShopPage } from './pages/ShopPage'
import { TelebimPage } from './pages/screens/TelebimPage'
import { TvOverlayPage } from './pages/screens/TvOverlayPage'

export default function App() {
  return (
    <BrowserRouter>
      <BrandingProvider>
      <UserProvider>
        <Routes>
          <Route path="/telebim/:id" element={<TelebimPage />} />
          <Route path="/tv/:id" element={<TvOverlayPage />} />
          <Route path="/stand" element={<StandPage />} />
          <Route path="/stand/arena" element={<StandArenaPage />} />
          <Route path="/admin" element={<AdminGate><AdminPage /></AdminGate>} />
          <Route path="/admin/mecz/:id" element={<AdminGate><AdminMatchPage /></AdminGate>} />
          <Route path="/admin/klipy" element={<AdminGate><FaceClipsAdminPage /></AdminGate>} />
          <Route element={<RequireUser />}>
            <Route index element={<MatchesPage />} />
            <Route path="mecz/:id" element={<MatchPage />} />
            <Route path="ranking" element={<RankingPage />} />
            <Route path="gry" element={<GamesPage />} />
            <Route path="profil" element={<ProfilePage />} />
            <Route path="sklep" element={<ShopPage />} />
            <Route path="awatar" element={<AvatarPage />} />
            <Route path="klip" element={<ClipPage />} />
            <Route path="liga/:id" element={<LeaguePage />} />
            <Route path="liga/dolacz/:code" element={<JoinLeaguePage />} />
            <Route path="pokoj/:code" element={<JoinRoomPage />} />
            <Route path="arena/:code" element={<ArenaPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </UserProvider>
      </BrandingProvider>
    </BrowserRouter>
  )
}

/** Bez nicku pokazujemy ekran logowania w miejscu — link z QR (?kod=) zadziała po zalogowaniu. */
function RequireUser() {
  const { user, loading } = useUser()
  if (loading) return <p className="p-8 text-center text-muted">Ładowanie…</p>
  if (!user) return <LoginPage />
  return <Layout />
}
