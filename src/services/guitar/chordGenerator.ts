import type { Barre, BuiltChord, ChordPosition, Difficulty, Finger, Fingers, Frets } from '../../types/chord'
import { MAX_FRET, STANDARD_TUNING_MIDI, STRING_COUNT, analyzePosition, midiAt } from './fretboard'
import { mod } from '../theory/notes'

/**
 * Générateur de doigtés.
 *
 * Il explore, fenêtre de 4 frettes par fenêtre de 4 frettes, toutes les
 * combinaisons de cordes (étouffée, à vide, frettée) ne produisant QUE des
 * notes de l'accord, puis ne garde que les doigtés :
 *  - contenant toutes les notes obligatoires de la formule ;
 *  - dont la note la plus grave est la fondamentale (ou la basse demandée) ;
 *  - jouables avec 4 doigts (barré d'index autorisé) et un écart ≤ 4 frettes ;
 *  - sans « trou » de cordes étouffées excessif.
 *
 * Les positions produites portent le statut `generated` : elles sont
 * correctes harmoniquement et mécaniquement plausibles, mais n'ont pas été
 * vérifiées par un guitariste. L'interface le signale.
 */

export interface GeneratorOptions {
  maxFret?: number
  /** Écart maximal entre la frette la plus basse et la plus haute (en frettes). */
  maxSpan?: number
  /** Nombre maximal de positions renvoyées. */
  limit?: number
  /** Nombre minimal de cordes jouées. */
  minStrings?: number
  tuning?: readonly number[]
}

interface Candidate {
  frets: Frets
  fingers: Fingers
  barres: Barre[]
  /** Score de classement (qualité du voicing). */
  score: number
  /** Score de difficulté physique seule. */
  effort: number
}

/** Attribue les doigts à un doigté ; renvoie null s'il est injouable. */
export function assignFingers(frets: Frets): { fingers: Fingers; barres: Barre[] } | null {
  const fingers: Finger[] = [0, 0, 0, 0, 0, 0]
  const fretted = frets
    .map((f, i) => ({ fret: f, string: i }))
    .filter((x): x is { fret: number; string: number } => x.fret !== null && x.fret > 0)
  if (fretted.length === 0) return { fingers: fingers as Fingers, barres: [] }

  const minFret = Math.min(...fretted.map((x) => x.fret))
  const barres: Barre[] = []
  let toAssign = fretted

  const atMin = fretted.filter((x) => x.fret === minFret)
  const needsBarre = fretted.length > 4
  if (needsBarre || (atMin.length >= 3 && fretted.length === 4 && wouldBenefitFromBarre(frets, minFret))) {
    if (atMin.length < 2) return null
    const from = Math.min(...atMin.map((x) => x.string))
    const to = Math.max(...atMin.map((x) => x.string))
    // Sous le barré, aucune corde ne peut être à vide ou étouffée.
    for (let s = from; s <= to; s++) {
      const f = frets[s]
      if (f === null || f === undefined || f < minFret) return null
    }
    barres.push({ fret: minFret, fromString: from, toString: to, finger: 1 })
    for (const x of atMin) fingers[x.string] = 1
    toAssign = fretted.filter((x) => x.fret > minFret)
    if (toAssign.length > 3) return null
    return placeFingers(toAssign, minFret, 2, fingers, barres)
  }

  if (fretted.length > 4) return null
  return placeFingers(toAssign, minFret, 1, fingers, barres)
}

/** Avec 3 notes sur la même frette en plus d'une autre, un mini-barré est naturel. */
function wouldBenefitFromBarre(frets: Frets, minFret: number): boolean {
  const atMin = frets.map((f, i) => (f === minFret ? i : -1)).filter((i) => i >= 0)
  const from = Math.min(...atMin)
  const to = Math.max(...atMin)
  for (let s = from; s <= to; s++) {
    const f = frets[s]
    if (f === null || f === undefined || f < minFret) return false
  }
  return true
}

/**
 * Place les doigts restants : ordre croissant de frette, puis du grave vers
 * l'aigu ; le doigt suit au mieux la frette (1 doigt par case).
 */
function placeFingers(
  notes: Array<{ fret: number; string: number }>,
  minFret: number,
  firstFinger: number,
  fingers: Finger[],
  barres: Barre[],
): { fingers: Fingers; barres: Barre[] } | null {
  const sorted = [...notes].sort((a, b) => a.fret - b.fret || a.string - b.string)
  let previous = firstFinger - 1
  for (let k = 0; k < sorted.length; k++) {
    const note = sorted[k]!
    const remaining = sorted.length - k - 1
    const ideal = note.fret - minFret + 1
    let finger = Math.max(previous + 1, ideal)
    finger = Math.min(finger, 4 - remaining)
    if (finger <= previous || finger < firstFinger || finger > 4) return null
    fingers[note.string] = finger as Finger
    previous = finger
  }
  return { fingers: fingers as Fingers, barres }
}

/** Score de difficulté physique (plus bas = plus facile). */
export function positionEffort(frets: Frets, fingers: Fingers, barres: Barre[]): number {
  const fretted = frets.filter((f): f is number => f !== null && f > 0)
  const min = fretted.length ? Math.min(...fretted) : 0
  const max = fretted.length ? Math.max(...fretted) : 0
  const span = fretted.length ? max - min : 0
  const usedFingers = new Set(fingers.filter((f) => f > 0)).size
  const interiorMutes = countInteriorMutes(frets)
  let score = 0
  score += barres.length ? (barres[0]!.toString - barres[0]!.fromString >= 4 ? 3.5 : 2.5) : 0
  score += Math.max(0, span - 1) * 1.1
  score += usedFingers * 0.5
  score += interiorMutes * 1.2
  if (fingers.includes(4)) score += 0.6
  if (min >= 9) score += 0.6
  return score
}

export function difficultyFromScore(score: number): Difficulty {
  if (score <= 3) return 'beginner'
  if (score <= 7.5) return 'intermediate'
  return 'advanced'
}

function countInteriorMutes(frets: Frets): number {
  const first = frets.findIndex((f) => f !== null)
  let last = -1
  frets.forEach((f, i) => {
    if (f !== null) last = i
  })
  if (first < 0) return 0
  let count = 0
  for (let i = first; i <= last; i++) if (frets[i] === null) count++
  return count
}

/** Nombre maximal de positions retenues par zone de 3 frettes. */
const PER_ZONE = 4

export function baseFretFor(frets: Frets): number {
  const fretted = frets.filter((f): f is number => f !== null && f > 0)
  if (fretted.length === 0) return 1
  const max = Math.max(...fretted)
  if (max <= 4) return 1
  return Math.min(...fretted)
}

export function positionKey(frets: Frets): string {
  return frets.map((f) => (f === null ? 'x' : String(f))).join('-')
}

/** Génère des doigtés pour un accord. Résultat trié du grave vers l'aigu du manche. */
export function generatePositions(chord: BuiltChord, options: GeneratorOptions = {}): ChordPosition[] {
  const { maxFret = MAX_FRET, maxSpan = 3, limit = 10, tuning = STANDARD_TUNING_MIDI } = options
  const minStrings = options.minStrings ?? Math.min(chord.requiredPitchClasses.length >= 4 ? 4 : 3, 6)
  const chordTones = new Set([...chord.pitchClasses, chord.bassPitchClass])
  const found = new Map<string, Candidate>()

  for (let windowStart = 1; windowStart <= maxFret - maxSpan; windowStart++) {
    const windowEnd = windowStart + maxSpan
    const allowOpen = windowStart <= 5
    // Options possibles par corde
    const perString: Array<Array<number | null>> = []
    for (let s = 0; s < STRING_COUNT; s++) {
      const opts: Array<number | null> = [null]
      if (allowOpen && chordTones.has(mod(midiAt(s, 0, tuning), 12))) opts.push(0)
      for (let f = windowStart; f <= windowEnd; f++) {
        if (chordTones.has(mod(midiAt(s, f, tuning), 12))) opts.push(f)
      }
      perString.push(opts)
    }

    const current: Array<number | null> = []
    const explore = (s: number) => {
      if (s === STRING_COUNT) {
        evaluate(current.slice() as Frets)
        return
      }
      for (const opt of perString[s]!) {
        current[s] = opt
        explore(s + 1)
      }
    }
    const evaluate = (frets: Frets) => {
      const sounding = frets.filter((f) => f !== null).length
      if (sounding < minStrings) return
      const fretted = frets.filter((f): f is number => f !== null && f > 0)
      // Au moins une note dans la fenêtre (sinon doublon d'une autre fenêtre)
      if (fretted.length > 0 && !fretted.some((f) => f === windowStart)) return
      if (fretted.length === 0 && windowStart !== 1) return
      if (countInteriorMutes(frets) > 1) return
      // Pas d'étouffement côté aigu au-delà d'une corde (voicings peu naturels)
      if (frets[5] === null && frets[4] === null) return
      const analysis = analyzePosition(frets, chord, tuning)
      if (!analysis.valid || !analysis.correctBass) return
      const key = positionKey(frets)
      if (found.has(key)) return
      const fingering = assignFingers(frets)
      if (!fingering) return
      const effort = positionEffort(frets, fingering.fingers, fingering.barres)
      let score = effort
      // Bonus pour la complétude (notes optionnelles présentes) et le nombre de cordes
      const playedPcs = new Set(frets.flatMap((f, i) => (f === null ? [] : [mod(midiAt(i, f, tuning), 12)])))
      const completeness = chord.pitchClasses.filter((pc) => playedPcs.has(pc)).length / chord.pitchClasses.length
      score += (1 - completeness) * 1.5
      score -= sounding * 0.25
      // Voicings à trous ou sans corde aiguë : moins naturels, classés après
      score += countInteriorMutes(frets) * 1.5
      if (frets[5] === null) score += 1
      found.set(key, { frets, fingers: fingering.fingers, barres: fingering.barres, score, effort })
    }
    explore(0)
  }

  // Diversité : on répartit les positions par zone du manche (3 frettes) et,
  // dans chaque zone, on garde en priorité le meilleur voicing « plein »
  // (5 ou 6 cordes, ex. barrés), puis les meilleurs voicings restants.
  const zones = new Map<number, Candidate[]>()
  for (const c of [...found.values()].sort((a, b) => a.score - b.score)) {
    const zone = Math.floor((baseFretFor(c.frets) - 1) / 3)
    const list = zones.get(zone) ?? []
    list.push(c)
    zones.set(zone, list)
  }
  const picks: Array<Candidate & { rank: number }> = []
  for (const list of zones.values()) {
    // Voicing le plus « plein » de la zone (6 cordes avant 5), puis le mieux classé
    const sounding = (c: Candidate) => c.frets.filter((f) => f !== null).length
    const full = list
      .filter((c) => sounding(c) >= 5)
      .sort((a, b) => sounding(b) - sounding(a) || a.score - b.score)[0]
    // Meilleure forme « mobile » pleine (sans corde à vide : barrés transposables)
    const movable = list
      .filter((c) => sounding(c) >= 5 && !c.frets.includes(0))
      .sort((a, b) => sounding(b) - sounding(a) || a.score - b.score)[0]
    const priority = [full, movable].filter((c, i, arr): c is Candidate => !!c && arr.indexOf(c) === i)
    const ordered = [...priority, ...list.filter((c) => !priority.includes(c))]
    ordered.slice(0, PER_ZONE).forEach((c, rank) => picks.push({ ...c, rank }))
  }
  const selected = picks.sort((a, b) => a.rank - b.rank || a.score - b.score).slice(0, limit)

  return selected
    .sort((a, b) => baseFretFor(a.frets) - baseFretFor(b.frets) || a.score - b.score)
    .map((c) => ({
      id: `gen-${positionKey(c.frets)}`,
      frets: c.frets,
      fingers: c.fingers,
      barres: c.barres,
      baseFret: baseFretFor(c.frets),
      difficulty: difficultyFromScore(c.effort),
      status: 'generated' as const,
      source: 'generator',
    }))
}
