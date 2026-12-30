import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import type { Mistake } from '../../domain/sessionRunner'
import { summaryLabel, type SessionSummary } from '../../domain/sessionSummary'
import type { SessionSelectionEntry } from '../../domain/types'
import { shareSummary, type ShareOutcome } from '../shareSummary'
import { useApp } from '../state/AppContext'

interface ResultsState {
  score: number
  total: number
  pointsEarned: number
  mode: string
  label: string
  selection?: SessionSelectionEntry[]
  weakOnly?: boolean
  mistakes?: Mistake[]
}

export default function ResultsPage() {
  const location = useLocation()
  const { activeProfile } = useApp()
  const summary = (location.state ?? null) as ResultsState | null
  const [shareState, setShareState] = useState<'idle' | ShareOutcome | 'error'>('idle')
  const last = activeProfile?.progress.history[0]
  if (!activeProfile) return null
  const score = summary?.score ?? last?.score ?? 0
  const total = summary?.total ?? last?.total ?? 0
  const pointsEarned = summary?.pointsEarned ?? last?.pointsEarned ?? 0
  const mode = summary?.mode ?? last?.mode ?? 'classic'
  const pct = total > 0 ? Math.round((score / total) * 100) : 0
  const mistakes = summary?.mistakes ?? []

  const buildSummary = (): SessionSummary => ({
    profileName: `${activeProfile.emoji} ${activeProfile.name}`,
    score,
    total,
    pointsEarned,
    mode,
    label: summaryLabel(summary?.selection, summary?.weakOnly),
    streak: activeProfile.progress.streak.count,
    totalPoints: activeProfile.progress.points,
    mistakes,
  })

  const onShare = async () => {
    setShareState('idle')
    try {
      setShareState(await shareSummary(buildSummary()))
    } catch {
      setShareState('error')
    }
  }

  const shareMessage: Record<ShareOutcome, string> = {
    image: '🖼️ Bilan partagé en image',
    text: '📄 Bilan partagé en texte',
    clipboard: '📋 Bilan copié dans le presse-papiers',
    download: '⬇️ Bilan téléchargé (bilan-session.png)',
  }

  return (
    <>
      <section className="card" style={{ textAlign: 'center' }} data-testid="results-card">
        <h2>Session terminée ! 🎉</h2>
        <p className="score-ring" data-testid="results-score">{score} / {total} <span className="muted" style={{ fontSize: 'var(--fs-lg)', fontWeight: 600 }}>({pct} %)</span></p>
        <div className="progress" style={{ maxWidth: '320px', margin: 'var(--sp-4) auto' }}>
          <div style={{ width: `${pct}%` }} />
        </div>
        <p data-testid="results-points">⭐ +{pointsEarned} points {mode === 'challenge' ? '(mode défi ⏱)' : ''}</p>
        <p className="muted">Streak actuel : 🔥 {activeProfile.progress.streak.count} jour(s) · Total : ⭐ {activeProfile.progress.points} points</p>
        <div className="btn-row" style={{ justifyContent: 'center', marginTop: 'var(--sp-4)' }}>
          <button className="btn accent" data-testid="results-share" onClick={onShare}>📤 Partager le bilan</button>
          <Link className="btn" data-testid="results-home" to="/accueil">🏠 Retour à l'accueil</Link>
          <Link className="btn secondary" data-testid="results-stats" to="/stats">📊 Voir mes stats</Link>
        </div>
        {shareState !== 'idle' && (
          <p className="muted" data-testid="share-feedback" style={{ marginTop: 'var(--sp-2)' }}>
            {shareState === 'error' ? '❌ Partage impossible' : shareMessage[shareState]}
          </p>
        )}
      </section>

      {mistakes.length > 0 && (
        <section className="card" style={{ textAlign: 'left' }} data-testid="errors-recap">
          <h2>🔁 Tes erreurs à revoir ({mistakes.length})</h2>
          <p className="muted">Revois-les maintenant pour bien les mémoriser.</p>
          <ul className="error-list">
            {mistakes.map((m, i) => (
              <li key={i} data-testid={`error-row-${i}`}>
                <strong data-testid={`error-prompt-${i}`}>{m.prompt}</strong>
                {m.labels.map((label, j) => (
                  <div key={j} data-testid={`error-field-${i}-${j}`}>
                    {label} — Tu as saisi : <s data-testid={`error-input-${i}-${j}`}>{m.input[j] || '—'}</s> → Réponse attendue : <strong data-testid={`error-expected-${i}-${j}`}>{m.expected[j]}</strong>
                  </div>
                ))}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
