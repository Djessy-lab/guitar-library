import type { BuiltChord, Frets } from '../../types/chord'
import { mod } from '../theory/notes'

/**
 * Accordage standard, index 0 = corde 6 (Mi grave) … index 5 = corde 1 (Mi aigu).
 * Valeurs MIDI : E2 A2 D3 G3 B3 E4.
 */
export const STANDARD_TUNING_MIDI = [40, 45, 50, 55, 59, 64] as const
export const STRING_COUNT = 6
export const MAX_FRET = 15

/** Numéro de corde usuel (6 → 1) à partir de l'index interne (0 → 5). */
export function stringNumber(index: number): number {
  return STRING_COUNT - index
}

export function midiAt(stringIndex: number, fret: number, tuning: readonly number[] = STANDARD_TUNING_MIDI): number {
  const open = tuning[stringIndex]
  if (open === undefined) throw new Error(`Corde invalide : ${stringIndex}`)
  return open + fret
}

export function pitchClassAt(stringIndex: number, fret: number, tuning: readonly number[] = STANDARD_TUNING_MIDI): number {
  return mod(midiAt(stringIndex, fret, tuning), 12)
}

/** Classes de hauteur jouées par un doigté (null pour les cordes étouffées). */
export function positionPitchClasses(frets: Frets, tuning: readonly number[] = STANDARD_TUNING_MIDI): (number | null)[] {
  return frets.map((f, i) => (f === null ? null : pitchClassAt(i, f, tuning)))
}

export interface PositionAnalysis {
  /** Toutes les notes jouées appartiennent à l'accord. */
  onlyChordTones: boolean
  /** Notes obligatoires absentes (classes de hauteur). */
  missingRequired: number[]
  /** Notes jouées étrangères à l'accord. */
  foreignPitchClasses: number[]
  /** La note la plus grave est bien la basse attendue. */
  correctBass: boolean
  soundingStrings: number
  valid: boolean
}

/**
 * Vérifie qu'un doigté produit bien l'accord demandé.
 * Utilisé pour valider les positions importées et générées.
 */
export function analyzePosition(frets: Frets, chord: BuiltChord, tuning: readonly number[] = STANDARD_TUNING_MIDI): PositionAnalysis {
  const allowed = new Set([...chord.pitchClasses, chord.bassPitchClass])
  const played: number[] = []
  let lowest: { midi: number; pc: number } | null = null
  frets.forEach((f, i) => {
    if (f === null) return
    const midi = midiAt(i, f, tuning)
    const pc = mod(midi, 12)
    played.push(pc)
    if (!lowest || midi < lowest.midi) lowest = { midi, pc }
  })
  const playedSet = new Set(played)
  const foreign = [...playedSet].filter((pc) => !allowed.has(pc))
  const missing = chord.requiredPitchClasses.filter((pc) => !playedSet.has(pc))
  const bass = lowest as { midi: number; pc: number } | null
  const correctBass = bass !== null && bass.pc === chord.bassPitchClass
  const onlyChordTones = foreign.length === 0
  return {
    onlyChordTones,
    missingRequired: missing,
    foreignPitchClasses: foreign,
    correctBass,
    soundingStrings: played.length,
    valid: onlyChordTones && missing.length === 0 && played.length >= Math.min(3, chord.pitchClasses.length),
  }
}
