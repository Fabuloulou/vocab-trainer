import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { hasWeakItems } from '../../domain/leitner'
import { buildSession, type SelectedSubList } from '../../domain/sessionEngine'
import { DIFFICULTY_LEVELS, UNCLASSIFIED_ID, isVerbList, type DifficultyLevel, type SessionMode, type SessionSelectionEntry } from '../../domain/types'
import { globalMastery } from '../../domain/progress'
import { useApp } from '../state/AppContext'
import { TYPE_BADGES } from '../listTypeLabels'

interface SelectableRow {
  key: string
  listId: string
  subListId: string
  label: string
  count: number
}

const LEVEL_LABELS: Record<DifficultyLevel, string> = {
  1: 'Niveau 1 — « Je ne sais pas » (flashcard)',
  2: 'Niveau 2 — QCM (4 choix)',
  3: 'Niveau 3 — Saisie écrite',
}

const LEVEL_SHORT: Record<DifficultyLevel, string> = {
  1: 'Flashcard',
  2: 'QCM',
  3: 'Saisie écrite',
}

export default function HomePage() {
  const { activeProfile } = useApp()
  const navigate = useNavigate()
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [challenge, setChallenge] = useState(false)
  const [level, setLevel] = useState<DifficultyLevel>(1)

  const groups = useMemo(() => {
    if (!activeProfile) return []
    return activeProfile.lists
      .map((list) => {
        const rows: SelectableRow[] = list.subLists
          .filter((sub) => sub.itemIds.length > 0)
          .map((sub) => ({
            key: `${list.id}/${sub.id}`,
            listId: list.id,
            subListId: sub.id,
            label: sub.name,
            count: sub.itemIds.length,
          }))
        if (list.unclassifiedItemIds.length > 0) {
          rows.push({
            key: `${list.id}/${UNCLASSIFIED_ID}`,
            listId: list.id,
            subListId: UNCLASSIFIED_ID,
            label: 'Non classés',
            count: list.unclassifiedItemIds.length,
          })
        }
        const total = rows.reduce((acc, r) => acc + r.count, 0)
        return { list, rows, total }
      })
      .filter((g) => g.rows.length > 0)
  }, [activeProfile])

  const toggle = (key: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const toggleAll = (listId: string, check: boolean) => {
    const group = groups.find((g) => g.list.id === listId)
    if (!group) return
    setSelected((prev) => {
      const next = new Set(prev)
      for (const row of group.rows) {
        if (check) next.add(row.key)
        else next.delete(row.key)
      }
      return next
    })
  }

  const start = (mode: SessionMode, selection: SelectedSubList[], weak: boolean) => {
    if (!activeProfile) return
    const exercises = buildSession({
      lists: activeProfile.lists,
      selection,
      leitner: activeProfile.leitner,
      weakOnly: weak,
      level,
      rng: Math.random,
    })
    if (exercises.length === 0) return
    const label = weak ? 'Mes mots faibles' : selection.map((s) => s.subListId).join(',')
    const selectionEntries: SessionSelectionEntry[] = selection.map((sel) => {
      const list = activeProfile.lists.find((l) => l.id === sel.listId)
      const sub = list?.subLists.find((s) => s.id === sel.subListId)
      return {
        listId: sel.listId,
        listName: list?.name ?? sel.listId,
        subListId: sel.subListId,
        subListName: sub?.name ?? (sel.subListId === UNCLASSIFIED_ID ? 'Non classés' : sel.subListId),
      }
    })
    navigate('/session', { state: { exercises, mode, label, level, selection: selectionEntries, weakOnly: weak } })
  }

  const startSelected = () => {
    const selection = [...selected].map((key) => {
      const [listId, subListId] = key.split('/')
      return { listId, subListId }
    })
    start(challenge ? 'challenge' : 'classic', selection, false)
  }

  const startWeak = () => {
    start(challenge ? 'challenge' : 'classic', [], true)
  }

  const hasWeak = useMemo(
    () => (activeProfile ? hasWeakItems(activeProfile.lists, activeProfile.leitner) : false),
    [activeProfile],
  )

  // Le niveau de difficulté ne s'applique qu'au vocabulaire : les verbes
  // irréguliers sont toujours travaillés en saisie écrite. On se base sur les
  // listes effectivement affichées (au moins un mot) : une liste de
  // vocabulaire vide ne rend pas le sélecteur applicable.
  const hasVocabLists = useMemo(
    () => groups.some((g) => !isVerbList(g.list.type) && g.total > 0),
    [groups],
  )
  const selectionHasVocab = useMemo(() => {
    if (!activeProfile) return false
    for (const key of selected) {
      const [listId] = key.split('/')
      const list = activeProfile.lists.find((l) => l.id === listId)
      if (list && !isVerbList(list.type)) return true
    }
    return false
  }, [selected, activeProfile])
  const selectionHasVerbs = useMemo(() => {
    if (!activeProfile) return false
    for (const key of selected) {
      const [listId] = key.split('/')
      const list = activeProfile.lists.find((l) => l.id === listId)
      if (list && isVerbList(list.type)) return true
    }
    return false
  }, [selected, activeProfile])
  // Le sélecteur n'a d'effet que s'il reste du vocabulaire à entraîner.
  const levelApplies = hasVocabLists && (selected.size === 0 || selectionHasVocab)
  const selectionOnlyVerbs = selected.size > 0 && !selectionHasVocab

  if (!activeProfile) return null

  return (
    <div>
      <div className="stat-grid">
        <div className="stat" data-testid="stat-streak">
          <div className="value">🔥 {activeProfile.progress.streak.count}</div>
          <div className="label">jours de suite</div>
        </div>
        <div className="stat" data-testid="stat-points">
          <div className="value">⭐ {activeProfile.progress.points}</div>
          <div className="label">points</div>
        </div>
        <div className="stat" data-testid="stat-mastery">
          <div className="value">{globalMastery(activeProfile)} %</div>
          <div className="label">maîtrise globale</div>
        </div>
      </div>

      <section className="card">
        <div className="section-head">
          <h2>🚀 Lancer un entraînement</h2>
          {selected.size > 0 && (
            <span className="type-badge" data-testid="selected-count">
              {selected.size} sous-liste{selected.size > 1 ? 's' : ''} sélectionnée{selected.size > 1 ? 's' : ''}
            </span>
          )}
        </div>
        <p className="muted">Coche une ou plusieurs sous-listes ; l'entraînement piochera uniquement leurs mots.</p>
        {groups.length === 0 ? (
          <div className="empty-state" data-testid="empty-lists">
            <span className="empty-icon" aria-hidden="true">📭</span>
            <p className="empty-title">Aucune liste pour le moment</p>
            <p>Va dans « Mes listes » pour importer du vocabulaire et commencer à t'entraîner.</p>
          </div>
        ) : (
          <>
            {groups.map((group) => {
              const allSelected = group.rows.every((r) => selected.has(r.key))
              return (
                <fieldset className="list-group" key={group.list.id} data-testid={`list-group-${group.list.id}`}>
                  <legend>
                    <label className="check-row">
                      <input
                        type="checkbox"
                        data-testid={`toggle-all-${group.list.id}`}
                        checked={allSelected}
                        onChange={(e) => toggleAll(group.list.id, e.target.checked)}
                      />
                      <strong>{group.list.name}</strong>
                      <span className="type-badge">{TYPE_BADGES[group.list.type]}</span>
                      <span className="muted">· {group.total} mot(s)</span>
                    </label>
                  </legend>
                  {group.rows.map((row) => (
                    <label className="check-row sublist-row" key={row.key}>
                      <input
                        type="checkbox"
                        data-testid={`select-sublist-${row.subListId}`}
                        checked={selected.has(row.key)}
                        onChange={() => toggle(row.key)}
                      />
                      <span>{row.label} <span className="muted">({row.count} mots)</span></span>
                    </label>
                  ))}
                </fieldset>
              )
            })}
            {levelApplies ? (
              <div className="level-picker" role="radiogroup" aria-label="Niveau de difficulté" data-testid="level-picker">
                <span className="muted" style={{ fontWeight: 700 }}>
                  Niveau de difficulté{selectionHasVocab && selectionHasVerbs ? ' (vocabulaire uniquement)' : ' (vocabulaire FR→EN / FR→DE)'} :
                </span>
                {DIFFICULTY_LEVELS.map((lv) => (
                  <label className="check-row" key={lv}>
                    <input
                      type="radio"
                      name="difficulty-level"
                      data-testid={`level-${lv}`}
                      checked={level === lv}
                      onChange={() => setLevel(lv)}
                    />
                    <span><strong>{LEVEL_SHORT[lv]}</strong> — {LEVEL_LABELS[lv].split('— ')[1]}</span>
                  </label>
                ))}
                <span className="muted" style={{ fontSize: 'var(--fs-sm)' }}>
                  💡 {selectionHasVocab && selectionHasVerbs
                    ? 'Le niveau ne s\'applique qu\'au vocabulaire : les verbes irréguliers se répondent toujours à l\'écrit.'
                    : 'Les verbes irréguliers se répondent toujours à l\'écrit.'}
                </span>
              </div>
            ) : (
              <div className="level-picker level-off" role="status" data-testid="level-not-applicable">
                <span style={{ fontWeight: 700 }}>Niveau de difficulté non applicable</span>
                <span className="muted" style={{ fontSize: 'var(--fs-sm)' }}>
                  💡 {selectionOnlyVerbs
                    ? 'Seules des listes de verbes irréguliers sont sélectionnées : ils se répondent toujours à l\'écrit, le niveau ne s\'applique qu\'au vocabulaire.'
                    : 'Ce profil ne contient aucun vocabulaire entraînable : les verbes irréguliers se répondent toujours à l\'écrit, le niveau ne s\'applique qu\'au vocabulaire.'}
                </span>
              </div>
            )}
            <div className="btn-row" style={{ marginTop: 'var(--sp-4)' }}>
              <button className="btn" data-testid="start-session" onClick={startSelected} disabled={selected.size === 0}>
                ▶ Lancer la session
              </button>
              <button className="btn accent" data-testid="start-weak" onClick={startWeak} disabled={!hasWeak}>
                🎯 Mes mots faibles
              </button>
            </div>
            <label className="check-row" style={{ marginTop: 'var(--sp-3)' }}>
              <input
                type="checkbox"
                data-testid="challenge-mode"
                checked={challenge}
                onChange={(e) => setChallenge(e.target.checked)}
              />
              <span>⏱ Mode défi chronométré (points bonus)</span>
            </label>
          </>
        )}
      </section>
    </div>
  )
}
