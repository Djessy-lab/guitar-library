import type { BuiltChord, ChordPosition } from '../../types/chord'
import type { Notation } from '../../types/music'
import { intervalNameFr } from '../theory/intervals'
import { formatNote, spellPitchClass } from '../theory/notes'
import { pitchClassAt, stringNumber } from './fretboard'

/**
 * Description corde par corde d'une position, prête à être affichée
 * (diagramme SVG, texte accessible). Toute la logique musicale est ici,
 * le composant Vue ne fait que dessiner.
 */

export type StringState = 'muted' | 'open' | 'fretted'

export interface StringInfo {
  /** Index interne : 0 = corde 6 (grave). */
  index: number
  /** Numéro usuel : 6 (grave) → 1 (aigu). */
  number: number
  state: StringState
  fret: number | null
  finger: number
  /** Nom de la note jouée, orthographiée selon l'accord (ex. « Do# » et non « Réb »). */
  note: string | null
  /** Intervalle depuis la fondamentale (« 1 », « b3 », « 5 »…). */
  interval: string | null
  isRoot: boolean
}

export function describePosition(position: ChordPosition, chord: BuiltChord | null, notation: Notation = 'en'): StringInfo[] {
  return position.frets.map((fret, index) => {
    const base = { index, number: stringNumber(index), finger: position.fingers[index] ?? 0 }
    if (fret === null) {
      return { ...base, state: 'muted' as const, fret: null, finger: 0, note: null, interval: null, isRoot: false }
    }
    const pc = pitchClassAt(index, fret)
    let noteName: string
    let interval: string | null = null
    let isRoot = false
    if (chord) {
      const i = chord.pitchClasses.indexOf(pc)
      const spelled = i >= 0 ? chord.notes[i]! : chord.symbol.bass && pc === chord.bassPitchClass ? chord.symbol.bass : spellPitchClass(pc)
      noteName = formatNote(spelled, { notation })
      interval = i >= 0 ? chord.intervals[i]!.token : null
      isRoot = pc === chord.rootPitchClass
    } else {
      noteName = formatNote(spellPitchClass(pc), { notation })
    }
    return { ...base, state: fret === 0 ? ('open' as const) : ('fretted' as const), fret, note: noteName, interval, isRoot }
  })
}

const FINGER_NAMES = ['', 'index', 'majeur', 'annulaire', 'auriculaire', 'pouce']

/** Texte lisible par un lecteur d'écran. */
export function positionToText(strings: StringInfo[]): string {
  return strings
    .map((s) => {
      if (s.state === 'muted') return `corde ${s.number} étouffée`
      if (s.state === 'open') return `corde ${s.number} à vide (${s.note})`
      const finger = s.finger ? `, ${FINGER_NAMES[s.finger]}` : ''
      return `corde ${s.number} case ${s.fret}${finger} (${s.note})`
    })
    .join(' ; ')
}

/** Nombre de cases à afficher dans un diagramme (4 minimum). */
export function visibleFretCount(position: ChordPosition): number {
  const fretted = position.frets.filter((f): f is number => f !== null && f > 0)
  if (!fretted.length) return 4
  return Math.max(4, Math.max(...fretted) - position.baseFret + 1)
}

/** Intervalles d'un accord avec leur nom, pour l'affichage. */
export function chordToneList(chord: BuiltChord, notation: Notation) {
  return chord.notes.map((n, i) => ({
    note: formatNote(n, { notation }),
    token: chord.intervals[i]!.token,
    name: intervalNameFr(chord.intervals[i]!),
    isRoot: i === 0,
  }))
}
