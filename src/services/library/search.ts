import type { ChordSymbol } from '../../types/chord'
import type { Notation } from '../../types/music'
import { diatonicChords, keyScale, type Key } from '../theory/scales'
import { formatChordName, formatChordSymbol, parseChord } from '../theory/chords'
import { normalizeText } from '../theory/notes'
import { chordKey } from './serialization'
import type { ChordSummary } from './chordRepository'

/**
 * Recherche dans la bibliothèque. Deux niveaux :
 * 1. la requête est un accord complet (« Fa dièse mineur 7 », « Bbmaj7 ») →
 *    correspondance exacte par classes de hauteur + formule (quelle que soit
 *    l'orthographe : Gbm7 trouve F#m7) ;
 * 2. sinon, recherche par préfixe sur les noms court/long, FR et EN.
 */

export interface SearchResult {
  exact: ChordSymbol | null
  matches: ChordSummary[]
}

function norm(s: string): string {
  return normalizeText(s).toLowerCase().replace(/\s+/g, ' ').trim()
}

export function searchChords(query: string, summaries: ChordSummary[]): SearchResult {
  const q = norm(query)
  if (!q) return { exact: null, matches: summaries }
  const exact = parseChord(query)
  if (exact && !exact.bass) {
    const key = chordKey(exact)
    const hit = summaries.filter((s) => s.key === key)
    // On montre aussi les autres accords de même fondamentale qui commencent pareil
    const rest = summaries.filter((s) => s.key !== key && matchesPrefix(s.symbol, q))
    return { exact, matches: [...hit, ...rest] }
  }
  if (exact) return { exact, matches: [] }
  return { exact: null, matches: summaries.filter((s) => matchesPrefix(s.symbol, q)) }
}

function matchesPrefix(symbol: ChordSymbol, q: string): boolean {
  const names: Notation[] = ['en', 'fr']
  return names.some((n) => {
    const short = norm(formatChordSymbol(symbol, { notation: n }))
    const long = norm(formatChordName(symbol, n))
    return short.startsWith(q) || long.startsWith(q)
  })
}

/** Clés (classes de hauteur + formule) des accords appartenant à une tonalité. */
export function chordKeysInKey(key: Key): Set<string> {
  const scale = keyScale(key)
  const result = new Set<string>()
  for (const withSevenths of [false, true]) {
    for (const dc of diatonicChords(scale, withSevenths)) {
      result.add(chordKey({ root: dc.root, formula: dc.formula }))
    }
  }
  return result
}

