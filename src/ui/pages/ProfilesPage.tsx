import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PROFILE_EMOJIS } from '../../domain/types'
import { defaultLists } from '../../data/defaultLists'
import { useApp } from '../state/AppContext'

export default function ProfilesPage() {
  const { state, activeProfile, selectProfile, createProfile, renameProfile, deleteProfile } = useApp()
  const navigate = useNavigate()
  const [newName, setNewName] = useState('')
  const [newEmoji, setNewEmoji] = useState(PROFILE_EMOJIS[0])
  const [error, setError] = useState('')
  const availableDefaults = defaultLists()
  const [selectedDefaults, setSelectedDefaults] = useState<Set<string>>(new Set())

  const toggleDefault = (name: string) => {
    setSelectedDefaults((prev) => {
      const next = new Set(prev)
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })
  }

  const onCreate = () => {
    if (!newName.trim()) {
      setError('Donne un nom au profil.')
      return
    }
    createProfile(newName, newEmoji, [...selectedDefaults])
    setNewName('')
    setSelectedDefaults(new Set())
    setError('')
  }

  const onPick = (id: string) => {
    selectProfile(id)
    navigate('/accueil')
  }

  const onDelete = (id: string, name: string) => {
    if (window.confirm(`Supprimer le profil « ${name} » et toutes ses données (listes, boîtes, points, streak, historique) ?`)) {
      deleteProfile(id)
    }
  }

  return (
    <section className="card" data-testid="profiles-page">
      <div className="section-head">
        <h2>👋 Qui es-tu ?</h2>
      </div>
      <p className="muted">
        Chaque profil a ses propres listes et sa progression, isolées des autres profils de l'appareil.
      </p>

      <div className="profile-grid">
        {state.profiles.map((p) => (
          <div
            key={p.id}
            className={`profile-card${activeProfile?.id === p.id ? ' active' : ''}`}
            data-testid={`profile-card-${p.id}`}
          >
            <button type="button" className="profile-pick" data-testid={`pick-profile-${p.id}`} onClick={() => onPick(p.id)}>
              <span className="profile-emoji" aria-hidden="true">{p.emoji}</span>
              <strong>{p.name}</strong>
              {activeProfile?.id === p.id && <span className="type-badge">✓ profil actif</span>}
            </button>
            <div className="muted profile-stats" data-testid={`profile-stats-${p.id}`}>
              ⭐ {p.progress.points} pts · 🔥 {p.progress.streak.count} j · {p.lists.length} liste(s)
            </div>
            <div className="btn-row">
              <input
                type="text"
                defaultValue={p.name}
                aria-label={`Renommer le profil ${p.name}`}
                data-testid={`rename-profile-${p.id}`}
                style={{ maxWidth: '130px' }}
                onBlur={(e) => {
                  const value = e.target.value.trim()
                  if (value && value !== p.name) renameProfile(p.id, value)
                  else e.target.value = p.name
                }}
              />
              <button
                type="button"
                className="btn danger small"
                data-testid={`delete-profile-${p.id}`}
                onClick={() => onDelete(p.id, p.name)}
              >
                🗑 Supprimer
              </button>
            </div>
          </div>
        ))}
      </div>
      {state.profiles.length === 0 && (
        <div className="empty-state">
          <span className="empty-icon" aria-hidden="true">🌱</span>
          <p className="empty-title">Aucun profil pour le moment</p>
          <p>Crée ton premier profil ci-dessous pour commencer.</p>
        </div>
      )}

      <h3 style={{ marginTop: 'var(--sp-5)' }}>➕ Nouveau profil</h3>
      <label className="field">
        Nom du profil
        <input
          type="text"
          data-testid="new-profile-name"
          value={newName}
          maxLength={30}
          placeholder="ex. Lucas"
          onChange={(e) => setNewName(e.target.value)}
        />
      </label>
      <div className="emoji-row" data-testid="emoji-picker" role="radiogroup" aria-label="Choisir un avatar">
        {PROFILE_EMOJIS.map((e) => (
          <button
            key={e}
            type="button"
            className={`emoji-btn${newEmoji === e ? ' selected' : ''}`}
            data-testid={`emoji-${e}`}
            aria-label={`avatar ${e}`}
            aria-pressed={newEmoji === e}
            onClick={() => setNewEmoji(e)}
          >
            {e}
          </button>
        ))}
      </div>
      {availableDefaults.length > 0 && (
        <fieldset className="field" data-testid="default-lists-picker" style={{ marginTop: 'var(--sp-4)' }}>
          <legend>Listes préchargées à ajouter</legend>
          <p className="muted" style={{ marginTop: 0 }}>
            Coche les listes embarquées dans l'app à précharger dans ce profil (ex. la liste de chaque enfant).
          </p>
          {availableDefaults.map((l) => {
            const count = Object.keys(l.items).length
            return (
              <label key={l.name} className="check-row">
                <input
                  type="checkbox"
                  data-testid={`default-list-${l.name}`}
                  checked={selectedDefaults.has(l.name)}
                  onChange={() => toggleDefault(l.name)}
                />
                <span>
                  {l.name} <span className="muted">· {count} mot(s)</span>
                </span>
              </label>
            )
          })}
        </fieldset>
      )}
      {error && <p className="error-text" data-testid="profile-error">{error}</p>}
      <div className="btn-row" style={{ marginTop: 'var(--sp-3)' }}>
        <button type="button" className="btn" data-testid="create-profile" onClick={onCreate} disabled={!newName.trim()}>
          ➕ Créer le profil
        </button>
      </div>
      <p className="muted" style={{ fontSize: 'var(--fs-sm)' }}>
        Un nouveau profil démarre avec les listes d'exemple (supprimables depuis « Mes listes »), plus les listes
        préchargées cochées ci-dessus. Si au moins une liste préchargée est cochée, les exemples ne sont importés
        que pour les catégories (anglais, allemand, verbes) non couvertes.
      </p>
    </section>
  )
}
