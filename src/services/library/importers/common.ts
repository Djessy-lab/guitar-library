import type { ChordDataFile, ChordSymbol, DataSourceInfo, Frets, Fingers, StoredPosition } from '../../../types/chord'
import { assignFingers, baseFretFor, difficultyFromScore, positionKey, positionEffort } from '../../guitar/chordGenerator'
import { analyzePosition, positionPitchClasses } from '../../guitar/fretboard'
import { buildChord, formatChordSymbol } from '../../theory/chords'
import { formatNote, spellPitchClass } from '../../theory/notes'
import { chordKey, toStoredChord } from '../serialization'

/**
 * Outils communs aux importeurs : chaque position externe est convertie au
 * format commun, puis VALIDÉE par le moteur de théorie avant d'être acceptée.
 * Les positions incohérentes sont écartées et consignées dans le rapport.
 */

export interface RawPosition {
  frets: Frets
  fingers?: Fingers | null
}

export interface ImportIssue {
  chord: string
  frets: string
  reason: string
}

export interface ImportReport {
  source: string
  chordsRead: number
  positionsRead: number
  positionsAccepted: number
  /** Positions dont la basse n'est pas la fondamentale, reclassées en accord renversé (C → C/E). */
  reclassifiedAsInversion: number
  unknownSuffixes: Record<string, number>
  rejected: ImportIssue[]
}

export function emptyReport(source: string): ImportReport {
  return {
    source,
    chordsRead: 0,
    positionsRead: 0,
    positionsAccepted: 0,
    reclassifiedAsInversion: 0,
    unknownSuffixes: {},
    rejected: [],
  }
}

/** Collecteur : regroupe les positions validées par accord. */
export class ImportCollector {
  private readonly chords = new Map<string, { symbol: ChordSymbol; positions: StoredPosition[]; seen: Set<string> }>()

  constructor(public readonly report: ImportReport) {}

  /**
   * Valide puis ajoute une position. Si la note grave n'est pas la
   * fondamentale mais une note de l'accord, la position est rangée sous
   * l'accord renversé correspondant (ex. C joué avec Mi à la basse → C/E).
   */
  add(symbol: ChordSymbol, raw: RawPosition): boolean {
    this.report.positionsRead++
    const label = formatChordSymbol(symbol)
    const fk = positionKey(raw.frets)
    const built = buildChord(symbol)
    const analysis = analyzePosition(raw.frets, built)
    if (!analysis.onlyChordTones) {
      this.reject(label, fk, `notes étrangères à l’accord : ${analysis.foreignPitchClasses.map((pc) => formatNote(spellPitchClass(pc))).join(', ')}`)
      return false
    }
    if (analysis.missingRequired.length > 0) {
      this.reject(label, fk, 'note obligatoire absente')
      return false
    }

    let target = symbol
    if (!analysis.correctBass) {
      if (symbol.bass) {
        this.reject(label, fk, 'basse différente de celle indiquée')
        return false
      }
      const pcs = positionPitchClasses(raw.frets)
      const lowestIdx = raw.frets.findIndex((f) => f !== null)
      const bassPc = pcs[lowestIdx]
      const bassNote = built.notes.find((n, i) => built.pitchClasses[i] === bassPc)
      if (bassPc === null || bassPc === undefined || !bassNote) {
        this.reject(label, fk, 'basse hors accord')
        return false
      }
      target = { ...symbol, bass: bassNote }
      this.report.reclassifiedAsInversion++
    }

    const fingering = raw.fingers && isPlausibleFingering(raw.frets, raw.fingers) ? { fingers: raw.fingers, barres: detectBarres(raw.frets, raw.fingers) } : assignFingers(raw.frets)
    if (!fingering) {
      this.reject(label, fk, 'doigté impossible à attribuer')
      return false
    }

    const key = chordKey(target)
    const bucket = this.chords.get(key) ?? { symbol: target, positions: [], seen: new Set<string>() }
    if (bucket.seen.has(fk)) return false
    bucket.seen.add(fk)
    bucket.positions.push({
      frets: raw.frets,
      fingers: fingering.fingers,
      barres: fingering.barres,
      baseFret: baseFretFor(raw.frets),
      difficulty: difficultyFromScore(positionEffort(raw.frets, fingering.fingers, fingering.barres)),
    })
    this.chords.set(key, bucket)
    this.report.positionsAccepted++
    return true
  }

  reject(chord: string, frets: string, reason: string) {
    this.report.rejected.push({ chord, frets, reason })
  }

  unknownSuffix(suffix: string) {
    this.report.unknownSuffixes[suffix] = (this.report.unknownSuffixes[suffix] ?? 0) + 1
  }

  toDataFile(source: DataSourceInfo): ChordDataFile {
    const chords = [...this.chords.values()]
      .sort((a, b) => a.symbol.root.letter.localeCompare(b.symbol.root.letter) || a.symbol.formula.id.localeCompare(b.symbol.formula.id))
      .map((c) => toStoredChord(c.symbol, c.positions))
    return { source, chords }
  }
}

/** Un doigté fourni par la source est conservé s'il est cohérent (doigts sur les cases jouées). */
export function isPlausibleFingering(frets: Frets, fingers: Fingers): boolean {
  return frets.every((f, i) => {
    const finger = fingers[i] ?? 0
    if (f === null || f === 0) return finger === 0
    return finger >= 1 && finger <= 5
  })
}

/** Déduit les barrés d'un doigté : même doigt sur la même case pour plusieurs cordes. */
export function detectBarres(frets: Frets, fingers: Fingers) {
  const groups = new Map<string, number[]>()
  frets.forEach((f, i) => {
    const finger = fingers[i]
    if (f === null || f === 0 || !finger) return
    const k = `${finger}:${f}`
    groups.set(k, [...(groups.get(k) ?? []), i])
  })
  const barres = []
  for (const [k, strings] of groups) {
    if (strings.length < 2) continue
    const [finger, fret] = k.split(':').map(Number) as [number, number]
    barres.push({ fret, fromString: Math.min(...strings), toString: Math.max(...strings), finger: finger as Fingers[number] })
  }
  return barres
}
