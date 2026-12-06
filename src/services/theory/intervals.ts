import type { Interval, Note } from '../../types/music'
import { LETTERS, LETTER_PC, letterAt, mod, accidentalFor, pitchClass } from './notes'

/** Demi-tons des degrés de la gamme majeure (référence des intervalles « majeurs/justes »). */
const MAJOR_DEGREE_SEMITONES = [0, 2, 4, 5, 7, 9, 11] as const

/** Degrés « justes » (unisson, quarte, quinte et leurs redoublements). */
function isPerfectDegree(degree: number): boolean {
  const simple = mod(degree - 1, 7) + 1
  return simple === 1 || simple === 4 || simple === 5
}

/** Demi-tons de référence (majeur ou juste) pour un degré, octaves comprises. */
export function referenceSemitones(degree: number): number {
  const zeroBased = degree - 1
  const octave = Math.floor(zeroBased / 7)
  return MAJOR_DEGREE_SEMITONES[mod(zeroBased, 7)]! + 12 * octave
}

/**
 * Analyse un intervalle écrit en notation de formule : « 1 », « b3 », « #5 »,
 * « bb7 », « #11 », « b13 ».
 */
export function parseInterval(token: string): Interval {
  const match = /^(bb|b|##|#)?(\d{1,2})$/.exec(token.trim())
  if (!match) throw new Error(`Intervalle invalide : « ${token} »`)
  const accidental = { bb: -2, b: -1, '': 0, '#': 1, '##': 2 }[match[1] ?? ''] ?? 0
  const degree = Number(match[2])
  if (degree < 1 || degree > 15) throw new Error(`Degré hors limites : « ${token} »`)
  return { degree, semitones: referenceSemitones(degree) + accidental, token: token.trim() }
}

/** Construit le jeton d'intervalle à partir d'un degré et d'un nombre de demi-tons. */
export function intervalFromDegree(degree: number, semitones: number): Interval {
  const diff = semitones - referenceSemitones(degree)
  const prefix = diff === 0 ? '' : diff > 0 ? '#'.repeat(diff) : 'b'.repeat(-diff)
  return { degree, semitones, token: `${prefix}${degree}` }
}

/** Note obtenue en appliquant un intervalle à une fondamentale (orthographe correcte). */
export function transposeNote(root: Note, interval: Interval): Note {
  const letter = letterAt(root.letter, interval.degree - 1)
  const targetPc = mod(pitchClass(root) + interval.semitones, 12)
  return { letter, accidental: accidentalFor(letter, targetPc) }
}

/**
 * Intervalle ascendant (simple, dans l'octave) entre deux notes,
 * calculé à partir des lettres ET des hauteurs : Do→Mib est une tierce mineure,
 * Do→Ré# une seconde augmentée, bien que les deux fassent 3 demi-tons.
 */
export function intervalBetween(from: Note, to: Note): Interval {
  const degree = mod(LETTERS.indexOf(to.letter) - LETTERS.indexOf(from.letter), 7) + 1
  let semitones = mod(pitchClass(to) - pitchClass(from), 12)
  // Gestion des cas limites (Si# → Do : unisson augmenté plutôt que septième « ###7 »)
  const ref = referenceSemitones(degree)
  if (semitones - ref > 6) semitones -= 12
  if (ref - semitones > 6) semitones += 12
  return intervalFromDegree(degree, semitones)
}

/** Distance en demi-tons (0–11) entre deux classes de hauteur. */
export function semitoneDistance(fromPc: number, toPc: number): number {
  return mod(toPc - fromPc, 12)
}

const DEGREE_NAMES_FR: Record<number, string> = {
  1: 'unisson',
  2: 'seconde',
  3: 'tierce',
  4: 'quarte',
  5: 'quinte',
  6: 'sixte',
  7: 'septième',
  8: 'octave',
  9: 'neuvième',
  10: 'dixième',
  11: 'onzième',
  12: 'douzième',
  13: 'treizième',
}

/** Nom français complet d'un intervalle : « tierce mineure », « quinte diminuée »… */
export function intervalNameFr(interval: Interval): string {
  const name = DEGREE_NAMES_FR[interval.degree] ?? `${interval.degree}e`
  const diff = interval.semitones - referenceSemitones(interval.degree)
  const feminine = interval.degree !== 1 && interval.degree !== 8 // « un unisson », « une tierce »
  const e = feminine ? 'e' : ''
  let quality: string
  if (isPerfectDegree(interval.degree)) {
    quality = diff === 0 ? `juste` : diff < 0 ? `diminué${e}` : `augmenté${e}`
    if (diff === -2) quality = `sous-diminué${e}`
    if (diff === 2) quality = `sur-augmenté${e}`
  } else {
    quality =
      diff === 0
        ? `majeur${e}`
        : diff === -1
          ? `mineur${e}`
          : diff === -2
            ? `diminué${e}`
            : diff === 1
              ? `augmenté${e}`
              : diff > 1
                ? `sur-augmenté${e}`
                : `sous-diminué${e}`
  }
  return `${name} ${quality}`
}

/** Abréviation internationale : « M3 », « m3 », « P5 », « d5 », « A5 »… */
export function intervalShortName(interval: Interval): string {
  const diff = interval.semitones - referenceSemitones(interval.degree)
  if (isPerfectDegree(interval.degree)) {
    const q = diff === 0 ? 'P' : diff < 0 ? 'd'.repeat(-diff) : 'A'.repeat(diff)
    return `${q}${interval.degree}`
  }
  const q = diff === 0 ? 'M' : diff === -1 ? 'm' : diff < -1 ? 'd'.repeat(-diff - 1) : 'A'.repeat(diff)
  return `${q}${interval.degree}`
}

export { LETTER_PC }
