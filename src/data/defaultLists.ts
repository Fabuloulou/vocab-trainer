import { newId } from './ids'
import { LIST_TYPES, type Item, type ListType, type VerbItem, type VocabItem, type WordList } from '../domain/types'
import bundledLists from '../../default-lists.json'

// Format de default-lists.json (racine du dépôt, embarqué dans l'image Docker au build) :
// {
//   "lists": [
//     {
//       "name": "Anglais — animaux",
//       "type": "vocab-en",            // "vocab-en" | "vocab-de" | "verbs-en"
//       "subLists": [
//         { "name": "Leçon 1", "items": [["un chat", "a cat"]] }              // vocab : [fr, traduction]
//       ]
//     },
//     {
//       "name": "Verbes de base",
//       "type": "verbs-en",
//       "subLists": [
//         { "name": "Groupe 1", "items": [["be", "was/were", "been", "être"]] } // verbe : [infinitif, prétérit, participe, fr]
//       ]
//     }
//   ]
// }

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
}

function isListType(value: unknown): value is ListType {
  return typeof value === 'string' && (LIST_TYPES as string[]).includes(value)
}

function buildItem(type: ListType, entry: string[], id: string): Item | null {
  if (type === 'verbs-en') {
    const [infinitive, preterite, pastParticiple, fr] = entry
    if (!infinitive || !preterite || !pastParticiple || !fr) return null
    const item: VerbItem = { id, fr, infinitive, preterite, pastParticiple }
    return item
  }
  const [fr, translation] = entry
  if (!fr || !translation) return null
  const item: VocabItem = { id, fr, translation }
  return item
}

function buildList(def: unknown): WordList | null {
  const raw = asRecord(def)
  if (typeof raw.name !== 'string' || !raw.name.trim() || !isListType(raw.type)) return null
  const list: WordList = {
    id: newId('list'),
    name: raw.name.trim(),
    type: raw.type,
    isExample: false,
    items: {},
    subLists: [],
    unclassifiedItemIds: [],
  }
  const subLists = Array.isArray(raw.subLists) ? raw.subLists : []
  for (const rawSub of subLists) {
    const sub = asRecord(rawSub)
    if (typeof sub.name !== 'string' || !sub.name.trim()) continue
    const subList = { id: newId('sub'), name: sub.name.trim(), itemIds: [] as string[] }
    const entries = Array.isArray(sub.items) ? sub.items : []
    for (const entry of entries) {
      if (!Array.isArray(entry)) continue
      const id = newId('item')
      const item = buildItem(list.type, entry.map(String), id)
      if (!item) continue
      list.items[id] = item
      subList.itemIds.push(id)
    }
    list.subLists.push(subList)
  }
  return list
}

// Transforme le contenu brut (ex. default-lists.json) en listes prêtes à l'emploi.
// Chaque appel génère des ids neufs : chaque profil reçoit sa copie indépendante.
export function parseDefaultLists(raw: unknown): WordList[] {
  const lists = Array.isArray(asRecord(raw).lists) ? (asRecord(raw).lists as unknown[]) : []
  return lists.map(buildList).filter((l): l is WordList => l !== null)
}

export function defaultLists(): WordList[] {
  return parseDefaultLists(bundledLists)
}
