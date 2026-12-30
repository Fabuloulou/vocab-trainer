import { masteryPercent, subListMasteryPercent } from '../../domain/progress'
import { UNCLASSIFIED_ID, type SessionRecord } from '../../domain/types'
import { useApp } from '../state/AppContext'

function selectionLabel(h: SessionRecord): string {
  if (h.weakOnly) return '🎯 Mes mots faibles'
  if (!h.selection || h.selection.length === 0) return '—'
  return h.selection.map((s) => `${s.listName} › ${s.subListName}`).join(', ')
}

function modeLabel(h: SessionRecord): string {
  const base = h.mode === 'challenge' ? '⏱ Défi' : 'Classique'
  return h.level ? `${base} · niv. ${h.level}` : base
}

export default function StatsPage() {
  const { activeProfile } = useApp()

  if (!activeProfile) return null

  return (
    <div>
      <section className="card">
        <h2>📊 Maîtrise par liste et sous-liste</h2>
        {activeProfile.lists.length === 0 && (
          <div className="empty-state">
            <span className="empty-icon" aria-hidden="true">📭</span>
            <p className="empty-title">Aucune liste</p>
            <p>Importe du vocabulaire pour voir ta progression apparaître ici.</p>
          </div>
        )}
        {activeProfile.lists.map((list) => {
          const pct = masteryPercent(list, activeProfile.leitner)
          return (
            <div key={list.id} data-testid={`mastery-${list.id}`} style={{ marginBottom: 'var(--sp-4)' }}>
              <div className="btn-row" style={{ justifyContent: 'space-between' }}>
                <strong>{list.name}</strong>
                <span className="type-badge" data-testid={`mastery-pct-${list.id}`}>{pct} %</span>
              </div>
              <div className="mastery-bar"><div style={{ width: `${pct}%` }} /></div>
              {list.subLists.map((sub) => {
                const subPct = subListMasteryPercent(sub, activeProfile.leitner)
                return (
                  <div key={sub.id} data-testid={`submastery-${sub.id}`} style={{ margin: 'var(--sp-2) 0 var(--sp-2) var(--sp-4)' }}>
                    <div className="btn-row" style={{ justifyContent: 'space-between' }}>
                      <span className="muted">{sub.name} <span className="muted">({sub.itemIds.length} mot(s))</span></span>
                      <span className="muted" data-testid={`submastery-pct-${sub.id}`} style={{ fontWeight: 600 }}>{subPct} %</span>
                    </div>
                    <div className="mastery-bar"><div style={{ width: `${subPct}%` }} /></div>
                  </div>
                )
              })}
              {list.unclassifiedItemIds.length > 0 && (
                <div data-testid={`submastery-${list.id}-${UNCLASSIFIED_ID}`} style={{ margin: 'var(--sp-2) 0 var(--sp-2) var(--sp-4)' }}>
                  <div className="btn-row" style={{ justifyContent: 'space-between' }}>
                    <span className="muted">Non classés <span className="muted">({list.unclassifiedItemIds.length} mot(s))</span></span>
                    <span className="muted" data-testid={`submastery-pct-${list.id}-${UNCLASSIFIED_ID}`} style={{ fontWeight: 600 }}>
                      {subListMasteryPercent({ itemIds: list.unclassifiedItemIds }, activeProfile.leitner)} %
                    </span>
                  </div>
                  <div className="mastery-bar">
                    <div style={{ width: `${subListMasteryPercent({ itemIds: list.unclassifiedItemIds }, activeProfile.leitner)}%` }} />
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </section>

      <section className="card">
        <h2>🕘 Historique (10 dernières sessions)</h2>
        {activeProfile.progress.history.length === 0 ? (
          <div className="empty-state" data-testid="history-empty">
            <span className="empty-icon" aria-hidden="true">🎯</span>
            <p className="empty-title">Aucune session pour le moment</p>
            <p>Lance un entraînement depuis l'accueil !</p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="preview" data-testid="history-list">
              <thead>
                <tr><th>Date</th><th>Listes / sous-listes</th><th>Mode</th><th>Score</th><th>Points</th></tr>
              </thead>
              <tbody>
                {activeProfile.progress.history.map((h) => (
                  <tr key={h.id} data-testid={`history-row-${h.id}`}>
                    <td>{new Date(h.date).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' })}</td>
                    <td data-testid={`history-selection-${h.id}`}>{selectionLabel(h)}</td>
                    <td data-testid={`history-mode-${h.id}`}>{modeLabel(h)}</td>
                    <td>{h.score} / {h.total}</td>
                    <td>+{h.pointsEarned}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
