import type { ChordPosition } from '../../types/chord'
import type { StringInfo } from './positionDescription'
import { visibleFretCount } from './positionDescription'

/**
 * Géométrie du diagramme d'accord (indépendante de Vue, donc testable).
 *
 * Convention : cordes HORIZONTALES (corde 6, grave, en haut ; corde 1 en bas),
 * frettes VERTICALES, sillet à gauche. Coordonnées dans un viewBox SVG.
 */

export interface DiagramOptions {
  showNotes: boolean
  /** Taille compacte (vignettes) : moins de marges et de libellés. */
  compact?: boolean
}

export interface DiagramLayout {
  width: number
  height: number
  strings: Array<{ y: number; number: number; info: StringInfo }>
  frets: Array<{ x: number; isNut: boolean }>
  fretLabels: Array<{ x: number; label: string }>
  /** Repères d'incrustation (cases 3, 5, 7, 9, 12…) dans la zone visible. */
  inlays: Array<{ x: number; double: boolean }>
  dots: Array<{ x: number; y: number; finger: number; isRoot: boolean; string: number }>
  barres: Array<{ x: number; y1: number; y2: number; finger: number }>
  openMarkers: Array<{ x: number; y: number; isRoot: boolean }>
  mutedMarkers: Array<{ x: number; y: number }>
  noteLabels: Array<{ x: number; y: number; text: string; isRoot: boolean }>
  stringNumberX: number
  left: number
  right: number
  dotRadius: number
}

const INLAY_FRETS = new Set([3, 5, 7, 9, 12, 15, 17, 19, 21])

export function diagramLayout(position: ChordPosition, info: StringInfo[], options: DiagramOptions): DiagramLayout {
  const compact = options.compact ?? false
  const fretCount = visibleFretCount(position)
  const spacing = compact ? 18 : 22
  const fretWidth = compact ? 36 : 44
  const top = compact ? 10 : 14
  const stringNumberX = 8
  const left = compact ? 34 : 40 // place pour numéros de cordes + o/×
  const right = options.showNotes ? (compact ? 34 : 42) : 12
  const bottom = compact ? 24 : 32
  const width = left + fretCount * fretWidth + right
  const height = top + spacing * 5 + bottom
  const dotRadius = compact ? 7 : 8.5

const yOf = (stringIndex: number) => top + (5 - stringIndex) * spacing
const centerOf = (fret: number) => left + (fret - position.baseFret + 0.5) * fretWidth

  const frets = Array.from({ length: fretCount + 1 }, (_, i) => ({
    x: left + i * fretWidth,
    isNut: i === 0 && position.baseFret === 1,
  }))

  const fretLabels: DiagramLayout['fretLabels'] = []
  if (position.baseFret > 1) {
    fretLabels.push({ x: centerOf(position.baseFret), label: `${position.baseFret}` })
  } else if (!compact) {
    for (let f = 1; f <= fretCount; f++) if (INLAY_FRETS.has(f)) fretLabels.push({ x: centerOf(f), label: `${f}` })
  }

  const inlays: DiagramLayout['inlays'] = []
  for (let f = position.baseFret; f < position.baseFret + fretCount; f++) {
    if (INLAY_FRETS.has(f)) inlays.push({ x: centerOf(f), double: f === 12 })
  }

const barres = position.barres.map((b) => ({
  x: centerOf(b.fret),
  y1: Math.min(yOf(b.fromString), yOf(b.toString)),
  y2: Math.max(yOf(b.fromString), yOf(b.toString)),
  finger: b.finger,
}))
  const dots: DiagramLayout['dots'] = []
  const openMarkers: DiagramLayout['openMarkers'] = []
  const mutedMarkers: DiagramLayout['mutedMarkers'] = []
  const noteLabels: DiagramLayout['noteLabels'] = []
  const markerX = left - (compact ? 10 : 13)

  info.forEach((s) => {
    const y = yOf(s.index)
    if (s.state === 'muted') mutedMarkers.push({ x: markerX, y })
    else if (s.state === 'open') openMarkers.push({ x: markerX, y, isRoot: s.isRoot })
    else if (s.fret !== null) dots.push({ x: centerOf(s.fret), y, finger: s.finger, isRoot: s.isRoot, string: s.index })
    if (options.showNotes && s.note) {
      noteLabels.push({ x: left + fretCount * fretWidth + 8, y, text: s.note, isRoot: s.isRoot })
    }
  })

  return {
    width,
    height,
    strings: info.map((s) => ({ y: yOf(s.index), number: s.number, info: s })),
    frets,
    fretLabels,
    inlays,
    dots,
    barres,
    openMarkers,
    mutedMarkers,
    noteLabels,
    stringNumberX,
    left,
    right,
    dotRadius,
  }
}
