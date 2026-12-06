import type { ChordFormula } from './chord'
import type { Interval, Note, PitchClass } from './music'

export type ScaleGroup = 'major' | 'minor' | 'pentatonic' | 'mode'

export interface ScaleFormula {
  id: string
  nameFr: string
  nameEn: string
  group: ScaleGroup
  intervals: string[]
}

export interface BuiltScale {
  tonic: Note
  formula: ScaleFormula
  notes: Note[]
  intervals: Interval[]
  pitchClasses: PitchClass[]
}

/** Accord construit sur un degré d'une gamme (empilement de tierces). */
export interface DiatonicChord {
  degree: number
  /** Chiffrage romain : I, ii, iii°, V7… */
  roman: string
  root: Note
  formula: ChordFormula
  notes: Note[]
}

export interface KeySignature {
  /** Nombre d'altérations (positif = dièses, négatif = bémols). */
  count: number
  accidentals: Note[]
}
