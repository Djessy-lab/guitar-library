import type { Interval, Note, PitchClass } from './music'

export type ChordFamilyId =
  | 'major'
  | 'minor'
  | 'dominant7'
  | 'major7'
  | 'minor7'
  | 'sixth'
  | 'ninth'
  | 'eleventh'
  | 'thirteenth'
  | 'sus2'
  | 'sus4'
  | 'add9'
  | 'diminished'
  | 'half-diminished'
  | 'augmented'
  | 'power'
  | 'altered'

export interface ChordFamily {
  id: ChordFamilyId
  nameFr: string
  nameEn: string
}

/** Formule d'accord (indépendante de la fondamentale). */
export interface ChordFormula {
  id: string
  /** Suffixe canonique affiché (« m7 », « maj7 », « 7#9 »…). */
  suffix: string
  /** Suffixes acceptés en saisie. */
  aliases: string[]
  nameFr: string
  nameEn: string
  family: ChordFamilyId
  /** Intervalles depuis la fondamentale, ex. ["1", "b3", "5", "b7"]. */
  intervals: string[]
  /** Intervalles pouvant être omis dans un doigté de guitare. */
  optional: string[]
  popular?: boolean
}

/** Accord identifié symboliquement : fondamentale + formule (+ basse éventuelle). */
export interface ChordSymbol {
  root: Note
  formula: ChordFormula
  /** Basse des accords renversés / slash chords (Do/Mi). */
  bass?: Note
}

/** Accord entièrement calculé par le moteur. */
export interface BuiltChord {
  symbol: ChordSymbol
  notes: Note[]
  intervals: Interval[]
  /** Classes de hauteur dans l'ordre de la formule. */
  pitchClasses: PitchClass[]
  /** Classes de hauteur obligatoires dans un doigté. */
  requiredPitchClasses: PitchClass[]
  rootPitchClass: PitchClass
  /** Classe de hauteur devant se trouver à la basse. */
  bassPitchClass: PitchClass
}

// ---------------------------------------------------------------------------
// Positions (doigtés)
// ---------------------------------------------------------------------------

/**
 * Convention de stockage des cordes : index 0 = corde 6 (Mi grave),
 * index 5 = corde 1 (Mi aigu). Les frettes sont ABSOLUES (0 = corde à vide,
 * null = corde étouffée), ce qui évite toute ambiguïté avec `baseFret`.
 */
export type Frets = [number | null, number | null, number | null, number | null, number | null, number | null]

/** 0 = aucun doigt (corde à vide ou étouffée), 1 = index … 4 = auriculaire, 5 = pouce. */
export type Finger = 0 | 1 | 2 | 3 | 4 | 5
export type Fingers = [Finger, Finger, Finger, Finger, Finger, Finger]

export interface Barre {
  fret: number
  /** Index de corde (0 = corde 6) du début du barré, côté grave. */
  fromString: number
  /** Index de corde (5 = corde 1) de fin du barré, côté aigu. */
  toString: number
  finger: Finger
}

export type Difficulty = 'beginner' | 'intermediate' | 'advanced'

/**
 * Statut d'une position :
 * - `verified` : importée d'une source documentée ET validée par le moteur
 *   (toutes les notes jouées appartiennent à l'accord, notes obligatoires présentes).
 * - `generated` : calculée par le générateur à partir de la théorie ; jouable
 *   mécaniquement, mais non vérifiée par un humain.
 */
export type PositionStatus = 'verified' | 'generated'

export interface ChordPosition {
  id: string
  frets: Frets
  fingers: Fingers
  barres: Barre[]
  /** Première frette affichée dans le diagramme (1 = sillet visible). */
  baseFret: number
  difficulty: Difficulty
  status: PositionStatus
  /** Identifiant de la source (« chords-db », « generator »…). */
  source: string
}

/**
 * Disponibilité d'un accord dans la bibliothèque :
 * - `verified` : au moins une position importée et vérifiée ;
 * - `generated` : uniquement des positions calculées ;
 * - `theory-only` : accord reconnu par le moteur mais aucun doigté disponible.
 */
export type ChordAvailability = 'verified' | 'generated' | 'theory-only'

/** Format JSON commun produit par les importeurs (src/data/chords/*.json). */
export interface ChordDataFile {
  source: DataSourceInfo
  chords: StoredChord[]
}

export interface DataSourceInfo {
  id: string
  name: string
  url: string
  license: string
  attribution?: string
  importedAt: string
  /** Statut par défaut des positions de ce fichier. */
  status: PositionStatus
}

export interface StoredChord {
  /** ex. « c-sharp-m7 » */
  id: string
  /** Symbole international canonique, ex. « C#m7 ». */
  symbol: string
  root: string
  formulaId: string
  bass?: string
  notes: string[]
  /** Demi-tons depuis la fondamentale (classes de hauteur relatives). */
  intervals: number[]
  positions: StoredPosition[]
}

export type StoredPosition = Omit<ChordPosition, 'status' | 'source' | 'id'> & { id?: string }
