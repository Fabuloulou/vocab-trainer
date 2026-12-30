import type { ReactNode } from 'react'
import { Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import HomePage from './ui/pages/HomePage'
import ListsPage from './ui/pages/ListsPage'
import ProfilesPage from './ui/pages/ProfilesPage'
import SessionPage from './ui/pages/SessionPage'
import ResultsPage from './ui/pages/ResultsPage'
import StatsPage from './ui/pages/StatsPage'
import AboutPage from './ui/pages/AboutPage'
import PwaUpdater from './ui/PwaUpdater'
import { useApp } from './ui/state/AppContext'

function RequireProfile({ children }: { children: ReactNode }) {
  const { activeProfile } = useApp()
  if (!activeProfile) return <Navigate to="/profils" replace />
  return <>{children}</>
}

export default function App() {
  const { activeProfile } = useApp()
  const location = useLocation()
  const onProfilesPage = location.pathname === '/profils'
  const inSession = location.pathname === '/session'

  return (
    <div className="app">
      <header className="app-header">
        <h1 className="app-title">
          <span className="logo">🎓</span> Vocab Trainer
        </h1>
        <nav className="app-nav" aria-label="Navigation principale">
          <NavLink to="/accueil" end data-testid="nav-home">🏠 Accueil</NavLink>
          <NavLink to="/listes" data-testid="nav-listes">📚 Mes listes</NavLink>
          <NavLink to="/stats" data-testid="nav-stats">📊 Stats</NavLink>
          <NavLink to="/a-propos" data-testid="nav-about">ℹ️ À propos</NavLink>
        </nav>
        {!onProfilesPage && activeProfile && !inSession && (
          <NavLink to="/profils" className="profile-switcher" data-testid="nav-profiles">
            <span aria-hidden="true">{activeProfile.emoji}</span>
            <span>{activeProfile.name}</span>
          </NavLink>
        )}
      </header>

      <main className="app-main">
        <Routes>
          <Route path="/" element={<Navigate to="/profils" replace />} />
          <Route path="/profils" element={<ProfilesPage />} />
          <Route path="/accueil" element={<RequireProfile><HomePage /></RequireProfile>} />
          <Route path="/listes" element={<RequireProfile><ListsPage /></RequireProfile>} />
          <Route path="/session" element={<RequireProfile><SessionPage /></RequireProfile>} />
          <Route path="/resultats" element={<RequireProfile><ResultsPage /></RequireProfile>} />
          <Route path="/stats" element={<RequireProfile><StatsPage /></RequireProfile>} />
          <Route path="/a-propos" element={<AboutPage />} />
          <Route path="*" element={<Navigate to="/profils" replace />} />
        </Routes>
      </main>

      {!onProfilesPage && activeProfile && (
        <nav className="bottom-nav" aria-label="Navigation mobile">
          <NavLink to="/accueil" end data-testid="bn-home">
            <span className="bn-icon" aria-hidden="true">🏠</span>
            <span>Accueil</span>
          </NavLink>
          <NavLink to="/listes" data-testid="bn-listes">
            <span className="bn-icon" aria-hidden="true">📚</span>
            <span>Listes</span>
          </NavLink>
          <NavLink to="/stats" data-testid="bn-stats">
            <span className="bn-icon" aria-hidden="true">📊</span>
            <span>Stats</span>
          </NavLink>
          <NavLink to="/a-propos" data-testid="bn-about">
            <span className="bn-icon" aria-hidden="true">ℹ️</span>
            <span>À propos</span>
          </NavLink>
          {!inSession && (
            <NavLink to="/profils" data-testid="bn-profiles">
              <span className="bn-icon" aria-hidden="true">{activeProfile.emoji}</span>
              <span>{activeProfile.name}</span>
            </NavLink>
          )}
        </nav>
      )}

      <PwaUpdater />
    </div>
  )
}
