import { describe, expect, it, vi } from 'vitest'
import { parseDefaultLists } from './defaultLists'
import type { VerbItem, VocabItem } from '../domain/types'

describe('parseDefaultLists (listes par défaut embarquées au build)', () => {
  it('construit une liste de vocabulaire avec sous-listes et items valides', () => {
    const lists = parseDefaultLists({
      lists: [
        {
          name: 'Anglais — animaux',
          type: 'vocab-en',
          subLists: [{ name: 'Leçon 1', items: [['un chat', 'a cat'], ['un chien', 'a dog']] }],
        },
      ],
    })
    expect(lists).toHaveLength(1)
    const list = lists[0]
    expect(list.name).toBe('Anglais — animaux')
    expect(list.type).toBe('vocab-en')
    expect(list.isExample).toBe(false)
    expect(Object.keys(list.items)).toHaveLength(2)
    expect(list.subLists).toHaveLength(1)
    expect(list.subLists[0].itemIds).toHaveLength(2)
    const item = list.items[list.subLists[0].itemIds[0]] as VocabItem
    expect(item.fr).toBe('un chat')
    expect(item.translation).toBe('a cat')
    expect([...list.subLists.flatMap((s) => s.itemIds), ...list.unclassifiedItemIds].sort()).toEqual(
      Object.keys(list.items).sort(),
    )
  })

  it('construit une liste de verbes irréguliers (infinitif, prétérit, participe, fr)', () => {
    const lists = parseDefaultLists({
      lists: [
        {
          name: 'Verbes de base',
          type: 'verbs-en',
          subLists: [{ name: 'Groupe 1', items: [['be', 'was/were', 'been', 'être']] }],
        },
      ],
    })
    const item = Object.values(lists[0].items)[0] as VerbItem
    expect(item.infinitive).toBe('be')
    expect(item.preterite).toBe('was/were')
    expect(item.pastParticiple).toBe('been')
    expect(item.fr).toBe('être')
  })

  it('ignore les entrées invalides (type inconnu, nom vide, item incomplet)', () => {
    const lists = parseDefaultLists({
      lists: [
        { name: 'Sans type', subLists: [] },
        { name: '', type: 'vocab-en', subLists: [] },
        { name: 'Valide', type: 'vocab-de', subLists: [{ name: 'L1', items: [['', 'x'], ['le chat', 'die Katze']] }] },
      ],
    })
    expect(lists).toHaveLength(1)
    expect(lists[0].type).toBe('vocab-de')
    expect(Object.keys(lists[0].items)).toHaveLength(1)
  })

  it('entrée sans tableau "lists" → aucune liste', () => {
    expect(parseDefaultLists(null)).toEqual([])
    expect(parseDefaultLists({})).toEqual([])
  })
})

describe('defaultLists() (JSON embarqué)', () => {
  it('chaque appel regénère des ids neufs (copies indépendantes par profil)', async () => {
    vi.resetModules()
    vi.doMock('../../default-lists.json', () => ({
      default: {
        lists: [
          {
            name: 'Anglais — animaux',
            type: 'vocab-en',
            subLists: [{ name: 'Leçon 1', items: [['un chat', 'a cat']] }],
          },
        ],
      },
    }))
    const { defaultLists } = await import('./defaultLists')
    const a = defaultLists()
    const b = defaultLists()
    expect(a).toHaveLength(1)
    expect(b).toHaveLength(1)
    expect(a[0].id).not.toBe(b[0].id)
    expect(Object.keys(a[0].items)[0]).not.toBe(Object.keys(b[0].items)[0])
    vi.doUnmock('../../default-lists.json')
  })
})
