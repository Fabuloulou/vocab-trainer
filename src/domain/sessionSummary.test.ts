import { describe, expect, it } from 'vitest'
import { formatSummaryText, summaryLabel, summaryPct, type SessionSummary } from './sessionSummary'
import type { Mistake } from './sessionRunner'

const mistakes: Mistake[] = [
  { itemId: '1', prompt: 'le chat', labels: ['Traduction'], expected: ['a cat'], input: ['cat'] },
  { itemId: '2', prompt: 'grand', labels: ['Traduction'], expected: ['groß'], input: ['gross'] },
]

const base: SessionSummary = {
  profileName: '🦊 Fabien',
  score: 8,
  total: 10,
  pointsEarned: 120,
  mode: 'challenge',
  label: 'Leçon 1',
  streak: 5,
  totalPoints: 1240,
  mistakes,
}

describe('summaryPct', () => {
  it('calcule le pourcentage arrondi', () => {
    expect(summaryPct(base)).toBe(80)
  })
  it('retourne 0 si total est nul', () => {
    expect(summaryPct({ ...base, total: 0 })).toBe(0)
  })
})

describe('summaryLabel', () => {
  it('utilise les noms de liste et sous-liste', () => {
    const label = summaryLabel([
      { listId: 'l1', listName: 'Anglais', subListId: 's1', subListName: 'Leçon 1' },
      { listId: 'l2', listName: 'Allemand', subListId: 's2', subListName: 'Leçon 2' },
    ])
    expect(label).toBe('Anglais · Leçon 1, Allemand · Leçon 2')
  })
  it('indique « Mes mots faibles » en mode mots faibles', () => {
    expect(summaryLabel([], true)).toBe('Mes mots faibles')
  })
  it('retombe sur « Session » sans sélection', () => {
    expect(summaryLabel(undefined, false)).toBe('Session')
  })
})

describe('formatSummaryText', () => {
  it('produit un bilan texte complet avec erreurs', () => {
    const text = formatSummaryText(base)
    expect(text).toContain('🎓 Vocab Trainer — Bilan de session')
    expect(text).toContain('Profil : 🦊 Fabien')
    expect(text).toContain('Liste : Leçon 1 · Mode défi ⏱')
    expect(text).toContain('Score : 8/10 (80 %)')
    expect(text).toContain('⭐ +120 points gagnés')
    expect(text).toContain('🔥 Streak : 5 jour(s) · Total : 1240 points')
    expect(text).toContain('🔁 Erreurs à revoir (2) :')
    expect(text).toContain('• le chat — Traduction — saisi : « cat » → attendu : « a cat »')
    expect(text).toContain('• grand — Traduction — saisi : « gross » → attendu : « groß »')
  })

  it('indique le mode classique', () => {
    expect(formatSummaryText({ ...base, mode: 'classic' })).toContain('Mode classique')
  })

  it('omet la section erreurs quand il n’y en a pas', () => {
    const text = formatSummaryText({ ...base, mistakes: [] })
    expect(text).not.toContain('Erreurs à revoir')
  })
})
