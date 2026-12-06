import type { BuiltScale } from '../../types/scale'
import type { Notation } from '../../types/music'
import { formatNote, mod, pitchClass } from '../theory/notes'
import { STRING_COUNT, pitchClassAt } from './fretboard'

/** Note de gamme placée sur le manche. */
export interface NeckMark {
  string: number
  fret: number
  label: string
  interval: string
  isRoot: boolean
}

export interface NeckWindow {
  id: number
  from: number
  to: number
}

/** Toutes les occurrences des notes d'une gamme entre deux frettes. */
export function scaleMarks(scale: BuiltScale, notation: Notation, fromFret = 0, toFret = 15): NeckMark[] {
  const byPc = new Map(scale.notes.map((n, i) => [pitchClass(n), { note: n, interval: scale.intervals[i]!.token }]))
  const tonicPc = pitchClass(scale.tonic)
  const marks: NeckMark[] = []
  for (let s = 0; s < STRING_COUNT; s++) {
    for (let f = fromFret; f <= toFret; f++) {
      const info = byPc.get(pitchClassAt(s, f))
      if (!info) continue
      marks.push({
        string: s,
        fret: f,
        label: formatNote(info.note, { notation }),
        interval: info.interval,
        isRoot: pitchClassAt(s, f) === tonicPc,
      })
    }
  }
  return marks
}

/**
 * Positions de jeu : une fenêtre de 5 cases commençant sur chaque note de la
 * gamme jouée sur la corde de Mi grave, entre la case 0 et la case 12.
 * (Pentatoniques : on retrouve les 5 « boîtes » classiques.)
 */
export function scaleWindows(scale: BuiltScale, span = 4): NeckWindow[] {
  const pcs = new Set(scale.pitchClasses)
  const windows: NeckWindow[] = []
  for (let f = 0; f <= 12; f++) {
    if (pcs.has(pitchClassAt(0, f))) {
      windows.push({ id: windows.length + 1, from: f, to: f + span })
    }
  }
  // Supprime les doublons à l'octave (case 0 et case 12)
  return windows.filter((w, _i, arr) => !(w.from === 12 && arr.some((o) => o.from === 0))).map((w, i) => ({ ...w, id: i + 1 }))
}

/** Écart en demi-tons entre degrés successifs (2 = ton, 1 = demi-ton). */
export function scaleSteps(scale: BuiltScale): number[] {
  return scale.pitchClasses.map((pc, i) => mod((scale.pitchClasses[(i + 1) % scale.pitchClasses.length] ?? pc) - pc, 12))
}
