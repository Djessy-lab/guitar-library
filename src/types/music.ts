/**
 * Types fondamentaux du moteur musical.
 *
 * Le moteur ne manipule jamais des chaînes comme « Do » ou « C » directement :
 * une note est une lettre (degré diatonique) + une altération, d'où l'on déduit
 * une classe de hauteur (0 = Do … 11 = Si). Cela permet d'orthographier
 * correctement les accords (Fa# La Do# Mi, et non Fa# La Réb Mi).
 */

export type Letter = 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B'

/** Classe de hauteur : entier de 0 (Do) à 11 (Si). */
export type PitchClass = number

export interface Note {
  letter: Letter
  /** -2 = double bémol, -1 = bémol, 0 = naturel, 1 = dièse, 2 = double dièse */
  accidental: number
}

/** Notation d'affichage : française (Do, Ré…) ou internationale (C, D…). */
export type Notation = 'fr' | 'en'

/**
 * Préférence d'orthographe pour une classe de hauteur ambiguë (Do# / Réb).
 * `auto` : laisse le moteur choisir selon la tonalité (ou l'usage courant).
 */
export type AccidentalPreference = 'auto' | 'sharp' | 'flat'

export interface Interval {
  /** Degré diatonique (1 = unisson, 3 = tierce, 9 = neuvième…) */
  degree: number
  /** Distance en demi-tons depuis la fondamentale (peut dépasser 12). */
  semitones: number
  /** Écriture normalisée : « 1 », « b3 », « #11 », « bb7 »… */
  token: string
}
