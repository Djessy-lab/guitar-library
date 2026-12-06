import scaleData from '../../data/scale-formulas.json'
import type { ChordFormula } from '../../types/chord'
import type { Note } from '../../types/music'
import type { BuiltScale, DiatonicChord, KeySignature, ScaleFormula } from '../../types/scale'
import { getFormula, identifyChord } from './chords'
import { intervalBetween, parseInterval, referenceSemitones, transposeNote } from './intervals'
import { accidentalFor, formatNote, letterAt, mod, parseNote, pitchClass } from './notes'

export const SCALE_FORMULAS: readonly ScaleFormula[] = scaleData.scales as ScaleFormula[]

export function getScaleFormula(id: string): ScaleFormula {
  const f = SCALE_FORMULAS.find((s) => s.id === id)
  if (!f) throw new Error(`Gamme inconnue : ${id}`)
  return f
}

/** Construit une gamme (notes correctement orthographiées) depuis sa tonique. */
export function buildScale(tonic: Note, formula: ScaleFormula): BuiltScale {
  const intervals = formula.intervals.map(parseInterval)
  const notes = intervals.map((iv) => transposeNote(tonic, iv))
  return { tonic, formula, intervals, notes, pitchClasses: notes.map(pitchClass) }
}

// ---------------------------------------------------------------------------
// Accords diatoniques
// ---------------------------------------------------------------------------

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']

/** Ordre de préférence quand plusieurs formules correspondent. */
const TRIAD_IDS = ['major', 'minor', 'dim', 'aug', 'sus2', 'sus4']
const SEVENTH_IDS = ['maj7', '7', 'm7', 'mMaj7', 'm7b5', 'dim7', 'augMaj7', 'aug7', '7b5']

function pickFormula(candidates: ChordFormula[], order: string[]): ChordFormula | undefined {
  for (const id of order) {
    const found = candidates.find((c) => c.id === id)
    if (found) return found
  }
  return candidates[0]
}

function romanFor(degree: number, scale: BuiltScale, formula: ChordFormula): string {
  // Altération du degré par rapport à la gamme majeure (bIII, bVI, bVII en mineur)
  const iv = scale.intervals[degree - 1]!
  const diff = iv.semitones - referenceSemitones(iv.degree)
  const prefix = diff < 0 ? '♭'.repeat(-diff) : diff > 0 ? '♯'.repeat(diff) : ''
  const isMinorLike = formula.intervals.includes('b3')
  let numeral = ROMAN[degree - 1]!
  if (isMinorLike) numeral = numeral.toLowerCase()
  const suffixMap: Record<string, string> = {
    major: '',
    minor: '',
    dim: '°',
    aug: '+',
    maj7: 'maj7',
    '7': '7',
    m7: '7',
    mMaj7: '(maj7)',
    m7b5: 'ø7',
    dim7: '°7',
    augMaj7: '+maj7',
    aug7: '+7',
    sus2: 'sus2',
    sus4: 'sus4',
    '7b5': '7♭5',
  }
  return `${prefix}${numeral}${suffixMap[formula.id] ?? formula.suffix}`
}

/**
 * Accords construits par empilement de tierces sur chaque degré d'une gamme
 * heptatonique. Pour les gammes pentatoniques/blues, renvoie une liste vide
 * (l'empilement de tierces n'y a pas de sens standard).
 */
export function diatonicChords(scale: BuiltScale, withSevenths = false): DiatonicChord[] {
  const n = scale.notes.length
  if (n !== 7) return []
  const result: DiatonicChord[] = []
  for (let i = 0; i < n; i++) {
    const stack = withSevenths ? [0, 2, 4, 6] : [0, 2, 4]
    const notes = stack.map((s) => scale.notes[(i + s) % n]!)
    const root = notes[0]!
    const candidates = identifyChord(notes.map(pitchClass), pitchClass(root))
    const formula = pickFormula(candidates, withSevenths ? SEVENTH_IDS : TRIAD_IDS)
    if (!formula) continue
    result.push({ degree: i + 1, roman: romanFor(i + 1, scale, formula), root, formula, notes })
  }
  return result
}

// ---------------------------------------------------------------------------
// Tonalités
// ---------------------------------------------------------------------------

export type KeyMode = 'major' | 'minor'

export interface Key {
  tonic: Note
  mode: KeyMode
}

/** Toniques usuelles des 12 tonalités majeures et mineures (orthographe la plus simple). */
export const MAJOR_KEY_TONICS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const
export const MINOR_KEY_TONICS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'] as const

export function allKeys(): Key[] {
  return [
    ...MAJOR_KEY_TONICS.map((t) => ({ tonic: parseNote(t)!, mode: 'major' as const })),
    ...MINOR_KEY_TONICS.map((t) => ({ tonic: parseNote(t)!, mode: 'minor' as const })),
  ]
}

export function keyScale(key: Key): BuiltScale {
  return buildScale(key.tonic, getScaleFormula(key.mode === 'major' ? 'major' : 'natural-minor'))
}

/** Tonalité relative (Do majeur ↔ La mineur). */
export function relativeKey(key: Key): Key {
  if (key.mode === 'major') return { tonic: transposeNote(key.tonic, parseInterval('6')), mode: 'minor' }
  return { tonic: transposeNote(key.tonic, parseInterval('b3')), mode: 'major' }
}

/** Armure : nombre de dièses (positif) ou de bémols (négatif). */
export function keySignature(key: Key): KeySignature {
  const major = key.mode === 'major' ? key : relativeKey(key)
  const scale = keyScale(major)
  const accidentals = scale.notes.filter((n) => n.accidental !== 0)
  const total = accidentals.reduce((sum, n) => sum + n.accidental, 0)
  // Ordre conventionnel des altérations à l'armure
  const sharpOrder = 'FCGDAEB'
  const flatOrder = 'BEADGCF'
  const order = total >= 0 ? sharpOrder : flatOrder
  accidentals.sort((a, b) => order.indexOf(a.letter) - order.indexOf(b.letter))
  return { count: total, accidentals }
}

export interface ChordKeyMembership {
  key: Key
  roman: string
}

/**
 * Tonalités (majeures et mineures naturelles) contenant un accord donné,
 * en triade ou en accord de septième.
 */
export function keysContainingChord(rootPc: number, formulaId: string): ChordKeyMembership[] {
  const result: ChordKeyMembership[] = []
  for (const key of allKeys()) {
    const scale = keyScale(key)
    for (const withSevenths of [false, true]) {
      for (const dc of diatonicChords(scale, withSevenths)) {
        if (pitchClass(dc.root) === rootPc && dc.formula.id === formulaId) {
          result.push({ key, roman: dc.roman })
        }
      }
    }
  }
  return result
}

export function formatKey(key: Key, notation: 'fr' | 'en' = 'fr'): string {
  const tonic = formatNote(key.tonic, { notation })
  if (notation === 'fr') return `${tonic} ${key.mode === 'major' ? 'majeur' : 'mineur'}`
  return `${tonic} ${key.mode}`
}

/** Intervalles d'une gamme avec leurs noms, pour affichage. */
export function scaleDegreesInfo(scale: BuiltScale) {
  return scale.notes.map((note, i) => ({
    note,
    interval: scale.intervals[i]!,
    fromPrevious: i === 0 ? null : intervalBetween(scale.notes[i - 1]!, note),
  }))
}

/**
 * Accords associés à une gamme. Pour les gammes à 7 notes, ce sont ses accords
 * diatoniques. Pour les pentatoniques et la gamme blues, on renvoie les accords
 * de la tonalité « parente » (majeure ou mineure naturelle de même tonique),
 * en le signalant via `parent`.
 */
export function associatedChords(scale: BuiltScale, withSevenths = false): { parent: Key | null; chords: DiatonicChord[] } {
  if (scale.notes.length === 7) return { parent: null, chords: diatonicChords(scale, withSevenths) }
  const mode: KeyMode = scale.formula.id === 'major-pentatonic' ? 'major' : 'minor'
  const parent: Key = { tonic: scale.tonic, mode }
  return { parent, chords: diatonicChords(keyScale(parent), withSevenths) }
}

/** Rang des modes grecs dans la gamme majeure (ionien = 1 … locrien = 7). */
export const MODE_DEGREE: Readonly<Record<string, number>> = {
  ionian: 1,
  dorian: 2,
  phrygian: 3,
  lydian: 4,
  mixolydian: 5,
  aeolian: 6,
  locrian: 7,
  major: 1,
  'natural-minor': 6,
}

/**
 * Tonalité majeure « parente » d'un mode : Ré dorien → Do majeur,
 * Mi phrygien → Do majeur. Renvoie null pour les gammes non modales.
 */
export function modeParentKey(scale: BuiltScale): Key | null {
  const degree = MODE_DEGREE[scale.formula.id]
  if (!degree) return null
  const iv = parseInterval(String(degree))
  // On descend de l'intervalle du degré dans la gamme majeure : lettre - (degré - 1)
  const letter = letterAt(scale.tonic.letter, -(degree - 1))
  const pc = pitchClass(scale.tonic) - iv.semitones
  return { tonic: { letter, accidental: accidentalFor(letter, mod(pc, 12)) }, mode: 'major' }
}

/** Formules d'accords réutilisées par l'UI des gammes. */
export const TRIAD_FORMULAS = TRIAD_IDS.map(getFormula)
