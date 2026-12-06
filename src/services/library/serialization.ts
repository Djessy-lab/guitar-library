import type { ChordPosition, ChordSymbol, StoredChord, StoredPosition } from '../../types/chord'
import { buildChord, chordSlug, findFormula, formatChordSymbol } from '../theory/chords'
import { formatNote, mod, parseNote, pitchClass } from '../theory/notes'

/** Clé d'index indépendante de l'orthographe : « 1:m7 », « 0:major/4 ». */
export function chordKey(symbol: ChordSymbol): string {
  const bass = symbol.bass ? `/${pitchClass(symbol.bass)}` : ''
  return `${pitchClass(symbol.root)}:${symbol.formula.id}${bass}`
}

/** Convertit un accord + positions vers le format JSON commun. */
export function toStoredChord(symbol: ChordSymbol, positions: Array<StoredPosition | ChordPosition>): StoredChord {
  const built = buildChord(symbol)
  const stored: StoredChord = {
    id: chordSlug(symbol),
    symbol: formatChordSymbol(symbol),
    root: formatNote(symbol.root),
    formulaId: symbol.formula.id,
    notes: built.notes.map((n) => formatNote(n)),
    intervals: built.intervals.map((iv) => mod(iv.semitones, 12)),
    positions: positions.map((p) => ({
      ...(p.id ? { id: p.id } : {}),
      frets: p.frets,
      fingers: p.fingers,
      barres: p.barres,
      baseFret: p.baseFret,
      difficulty: p.difficulty,
    })),
  }
  if (symbol.bass) stored.bass = formatNote(symbol.bass)
  return stored
}

/** Relit un accord stocké ; renvoie null si la formule ou les notes sont invalides. */
export function fromStoredChord(stored: StoredChord): ChordSymbol | null {
  const root = parseNote(stored.root)
  const formula = findFormula(stored.formulaId)
  if (!root || !formula) return null
  const symbol: ChordSymbol = { root, formula }
  if (stored.bass) {
    const bass = parseNote(stored.bass)
    if (!bass) return null
    symbol.bass = bass
  }
  return symbol
}
