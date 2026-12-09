import { describe, expect, it } from 'vitest'
import { LocalStorageRepository, memoryStorage, STORAGE_KEY } from './repository'
import { migrate, SCHEMA_VERSION } from './migrations'
import { createUserProfile, emptyState } from './seed'
import { defaultLists } from './defaultLists'
import { copyListContent } from './profiles'
import { emptyProgress, type AppState, type UserProfile } from '../domain/types'

describe('repository localStorage (couture 4, schéma v2 multi-profils)', () => {
  it('état vide (premier lancement) → aucun profil, activeProfileId nul : l’app propose d’en créer un', () => {
    const repo = new LocalStorageRepository(memoryStorage())
    const state = repo.load()
    expect(state.version).toBe(SCHEMA_VERSION)
    expect(state.profiles).toEqual([])
    expect(state.activeProfileId).toBeNull()
  })

  it('save → load redonne un état identique (multi-profils)', () => {
    const storage = memoryStorage()
    const repo = new LocalStorageRepository(storage)
    const state = repo.load()
    const moi = createUserProfile('Moi', '🙂')
    const lucas = createUserProfile('Lucas', '🦊')
    const modified: AppState = {
      ...state,
      profiles: [
        {
          ...moi,
          leitner: { abc: { box: 3, lastSeenAt: '2025-01-01T10:00:00.000Z' } },
          progress: { points: 40, streak: { lastDate: '2025-01-01', count: 2 }, history: [] },
        },
        lucas,
      ],
      activeProfileId: lucas.id,
    }
    repo.save(modified)
    expect(repo.load()).toEqual({ ...modified, version: SCHEMA_VERSION })
  })

  it('JSON corrompu → retombe sur un état vierge (aucun profil)', () => {
    const storage = memoryStorage()
    storage.setItem(STORAGE_KEY, '{pas du json')
    const repo = new LocalStorageRepository(storage)
    expect(repo.load().profiles).toEqual([])
  })

  it('save() ne lève pas si setItem échoue (quota / stockage indisponible)', () => {
    const failingStorage = {
      ...memoryStorage(),
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
    }
    const repo = new LocalStorageRepository(failingStorage)
    const moi = createUserProfile('Moi', '🙂')
    const state: AppState = { ...emptyState(), profiles: [moi], activeProfileId: moi.id }
    const withPoints = {
      ...state,
      profiles: state.profiles.map((p) => ({ ...p, progress: { ...p.progress, points: 50 } })),
    }
    expect(() => repo.save(withPoints)).not.toThrow()
    expect(repo.load().profiles).toEqual([])
  })

  it('reset() vide le stockage → état vierge (création de profil avec choix des listes préchargées)', () => {
    const repo = new LocalStorageRepository(memoryStorage())
    const moi = createUserProfile('Moi', '🙂')
    repo.save({ ...emptyState(), profiles: [{ ...moi, progress: { points: 999, streak: { lastDate: null, count: 0 }, history: [] } }], activeProfileId: moi.id })
    const fresh = repo.reset()
    expect(fresh.profiles).toEqual([])
    expect(fresh.activeProfileId).toBeNull()
    expect(repo.load().profiles).toEqual([])
  })
})

describe('création de profil avec choix des listes préchargées', () => {
  it('sans sélection → 3 listes exemple + toutes les listes par défaut embarquées', () => {
    const p = createUserProfile('Moi', '🙂')
    expect(p.lists).toHaveLength(3 + defaultLists().length)
    expect(p.lists.filter((l) => l.isExample)).toHaveLength(3)
    expect(p.lists.slice(3).map((l) => l.name)).toEqual(defaultLists().map((l) => l.name))
  })

  it('avec une sélection de noms → seules les listes par défaut nommées sont préchargées, et les exemples ne couvrent que les catégories non couvertes', () => {
    const defaults = defaultLists()
    if (defaults.length === 0) return
    const first = defaults[0]
    const p = createUserProfile('Lucas', '🦊', [first.name])
    // la liste choisie couvre son type : l'exemple de ce type n'est pas importé
    const coveredTypes = new Set([first.type])
    const exampleTypes: string[] = ['vocab-en', 'vocab-de', 'verbs-en']
    const expectedExampleTypes = exampleTypes.filter((t) => !coveredTypes.has(t as never))
    expect(p.lists).toHaveLength(expectedExampleTypes.length + 1)
    expect(p.lists.filter((l) => l.isExample).map((l) => l.type).sort()).toEqual(expectedExampleTypes.sort())
    const preloaded = p.lists.find((l) => l.name === first.name)
    expect(preloaded?.isExample).toBe(false)
    expect(preloaded?.type).toBe(first.type)
  })

  it('avec une sélection couvrant toutes les catégories → aucune liste exemple importée', () => {
    const defaults = defaultLists()
    const allTypes: string[] = ['vocab-en', 'vocab-de', 'verbs-en']
    const covering = defaults.filter((d) => allTypes.includes(d.type)).map((d) => d.name)
    const covered = new Set(defaults.filter((d) => covering.includes(d.name)).map((d) => d.type))
    if (allTypes.some((t) => !covered.has(t as never))) return // couverture complète impossible avec le JSON embarqué
    const p = createUserProfile('Lucas', '🦊', covering)
    expect(p.lists.every((l) => !l.isExample)).toBe(true)
    expect(p.lists.map((l) => l.name)).toEqual(covering)
  })

  it('avec une sélection vide → aucune liste par défaut préchargée (3 exemples seulement)', () => {
    const p = createUserProfile('Lola', '🐸', [])
    expect(p.lists).toHaveLength(3)
    expect(p.lists.every((l) => l.isExample)).toBe(true)
  })

  it('les listes préchargées ont des ids indépendants d’un profil à l’autre', () => {
    const names = defaultLists().map((l) => l.name)
    if (names.length === 0) return
    const a = createUserProfile('Lucas', '🦊', names)
    const b = createUserProfile('Lola', '🐸', names)
    const la = a.lists.find((l) => l.name === names[0])
    const lb = b.lists.find((l) => l.name === names[0])
    expect(la?.id).not.toBe(lb?.id)
    expect(Object.keys(la?.items ?? {})).toHaveLength(Object.keys(lb?.items ?? {}).length)
    expect(Object.keys(la?.items ?? {})[0]).not.toBe(Object.keys(lb?.items ?? {})[0])
  })
})

describe('migrations de schéma', () => {
  it('un état v0 sans données → v2 avec un profil « Moi » vide et actif', () => {
    const migrated = migrate({ version: 0, lists: [], leitner: {} })
    expect(migrated.version).toBe(SCHEMA_VERSION)
    expect(migrated.profiles).toHaveLength(1)
    expect(migrated.profiles[0].name).toBe('Moi')
    expect(migrated.profiles[0].progress).toEqual(emptyProgress())
    expect(migrated.activeProfileId).toBe(migrated.profiles[0].id)
  })

  it('un état v1 mono-utilisateur → v2 sans perte (listes, boîtes, points, streak, historique dans « Moi »)', () => {
    const v1 = {
      version: 1,
      lists: [
        {
          id: 'l1',
          name: 'Anglais 4e',
          type: 'vocab-en',
          isExample: false,
          items: { i1: { id: 'i1', fr: 'le chat', translation: 'a cat' } },
          subLists: [{ id: 's1', name: 'Leçon 1', itemIds: ['i1'] }],
          unclassifiedItemIds: [],
        },
      ],
      leitner: { i1: { box: 3, lastSeenAt: '2025-01-01T10:00:00.000Z' } },
      profile: {
        points: 120,
        streak: { lastDate: '2025-01-02', count: 4 },
        history: [{ id: 's-1', date: '2025-01-02T10:00:00.000Z', mode: 'classic', score: 5, total: 5, pointsEarned: 50 }],
      },
    }
    const migrated = migrate(JSON.parse(JSON.stringify(v1)))
    expect(migrated.version).toBe(SCHEMA_VERSION)
    expect(migrated.profiles).toHaveLength(1)
    const p = migrated.profiles[0]
    expect(p.name).toBe('Moi')
    expect(p.lists.slice(0, v1.lists.length)).toEqual(v1.lists)
    expect(p.lists).toHaveLength(v1.lists.length + defaultLists().length)
    expect(p.leitner).toEqual(v1.leitner)
    expect(p.progress).toEqual(v1.profile)
    expect(migrated.activeProfileId).toBe(p.id)
  })

  it('un état v2 valide est normalisé sans perte et le profil actif est conservé', () => {
    const moi = createUserProfile('Moi', '🙂')
    const lucas = createUserProfile('Lucas', '🦊')
    const withTwo: AppState = { ...emptyState(), profiles: [moi, lucas], activeProfileId: lucas.id }
    const migrated = migrate(JSON.parse(JSON.stringify(withTwo)))
    expect(migrated.version).toBe(SCHEMA_VERSION)
    expect(migrated.profiles.map((p) => p.name)).toEqual(['Moi', 'Lucas'])
    expect(migrated.activeProfileId).toBe(lucas.id)
  })

  it('un état v2 → v3 : version courante, listes existantes conservées, profil actif conservé', () => {
    const v2 = {
      version: 2,
      profiles: [
        {
          id: 'p1',
          name: 'Moi',
          emoji: '🙂',
          lists: [
            {
              id: 'l1',
              name: 'Ma liste',
              type: 'vocab-en',
              isExample: false,
              items: { i1: { id: 'i1', fr: 'le chat', translation: 'a cat' } },
              subLists: [{ id: 's1', name: 'Leçon 1', itemIds: ['i1'] }],
              unclassifiedItemIds: [],
            },
          ],
          leitner: {},
          progress: emptyProgress(),
        },
      ],
      activeProfileId: 'p1',
    }
    const migrated = migrate(JSON.parse(JSON.stringify(v2)))
    expect(migrated.version).toBe(SCHEMA_VERSION)
    expect(migrated.activeProfileId).toBe('p1')
    expect(migrated.profiles[0].lists.map((l) => l.name)).toEqual(['Ma liste', ...defaultLists().map((l) => l.name)])
  })

  it('un activeProfileId inconnu en v2 retombe sur le premier profil', () => {
    const migrated = migrate({
      version: 2,
      profiles: [{ id: 'p1', name: 'A', emoji: '🦊', lists: [], leitner: {}, progress: emptyProgress() }],
      activeProfileId: 'inconnu',
    })
    expect(migrated.activeProfileId).toBe('p1')
  })
})

describe('isolation et copie entre profils (couture 4)', () => {
  it('deux profils stockés séparément : modifier l’un ne change pas l’autre au rechargement', () => {
    const storage = memoryStorage()
    const repo = new LocalStorageRepository(storage)
    const s0 = repo.load()
    const moi = createUserProfile('Moi', '🙂')
    const lucas = createUserProfile('Lucas', '🦊')
    repo.save({ ...s0, profiles: [moi, lucas], activeProfileId: moi.id })

    const reloaded = repo.load()
    const bumped: AppState = {
      ...reloaded,
      profiles: reloaded.profiles.map((p) =>
        p.id === moi.id ? { ...p, progress: { ...p.progress, points: 500 } } : p,
      ),
    }
    repo.save(bumped)

    const final = repo.load()
    expect(final.profiles.find((p) => p.id === moi.id)?.progress.points).toBe(500)
    expect(final.profiles.find((p) => p.id === lucas.id)?.progress.points).toBe(0)
    expect(final.profiles.find((p) => p.id === lucas.id)?.lists).toHaveLength(3 + defaultLists().length)
  })

  it('suppression d’un profil : retiré du stockage, le profil actif retombe sur un profil restant', () => {
    const storage = memoryStorage()
    const repo = new LocalStorageRepository(storage)
    const s0 = repo.load()
    const moi = createUserProfile('Moi', '🙂')
    const lucas = createUserProfile('Lucas', '🦊')
    repo.save({ ...s0, profiles: [moi, lucas], activeProfileId: lucas.id })
    repo.save({ ...repo.load(), profiles: [moi], activeProfileId: lucas.id })
    const reloaded = repo.load()
    expect(reloaded.profiles.map((p) => p.name)).toEqual(['Moi'])
    expect(reloaded.activeProfileId).toBe(moi.id)
  })

  it('copie de liste inter-profils : contenu identique, nouveaux ids, progression vierge (boîte 1)', () => {
    const source = createUserProfile('Moi', '🙂')
    const target: UserProfile = { ...createUserProfile('Lucas', '🦊'), lists: [], leitner: {} }
    const list = source.lists[0]
    const copy = copyListContent(list)
    target.lists = [...target.lists, copy]

    expect(copy.name).toBe(list.name)
    expect(copy.type).toBe(list.type)
    expect(copy.isExample).toBe(false)
    expect(Object.keys(copy.items)).toHaveLength(Object.keys(list.items).length)
    expect(copy.subLists.map((s) => s.name)).toEqual(list.subLists.map((s) => s.name))
    expect([...copy.subLists.flatMap((s) => s.itemIds), ...copy.unclassifiedItemIds].sort()).toEqual(
      Object.keys(copy.items).sort(),
    )
    expect(copy.id).not.toBe(list.id)
    expect(Object.keys(copy.items)).not.toEqual(expect.arrayContaining(Object.keys(list.items)))
    for (const sub of copy.subLists) {
      expect(sub.id).not.toBe(list.subLists.find((s) => s.name === sub.name)?.id)
    }
    expect(target.leitner).toEqual({})
  })
})
