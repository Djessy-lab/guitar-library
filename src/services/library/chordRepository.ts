import type {
  BuiltChord,
  ChordAvailability,
  ChordDataFile,
  ChordFamilyId,
  ChordFormula,
  ChordPosition,
  ChordSymbol,
  DataSourceInfo,
  Difficulty,
} from '../../types/chord'
import type { AccidentalPreference } from '../../types/music'
import { generatePositions, positionKey } from '../guitar/chordGenerator'
import { analyzePosition } from '../guitar/fretboard'
import { CHORD_FORMULAS, buildChord } from '../theory/chords'
import { spellPitchClass } from '../theory/notes'
import { chordKey, fromStoredChord } from './serialization'

/**
 * Dépôt d'accords : fusionne les fichiers JSON (positions importées vérifiées
 * et positions pré-générées) et complète à la volée avec le générateur pour
 * les accords absents (renversements, orthographes rares…).
 *
 * Aucune donnée n'est inventée : chaque position porte son statut et sa source.
 */

export interface ChordEntry {
  key: string
  symbol: ChordSymbol
  chord: BuiltChord
  positions: ChordPosition[]
  availability: ChordAvailability
  sources: DataSourceInfo[]
}

export interface ChordSummary {
  key: string
  symbol: ChordSymbol
  family: ChordFamilyId
  positionCount: number
  verifiedCount: number
  easiest: Difficulty | null
  availability: ChordAvailability
}

export interface ChordFilter {
  families?: ChordFamilyId[]
  /** Classes de hauteur des fondamentales retenues. */
  roots?: number[]
  difficulty?: Difficulty | null
  minPositions?: number
  /** Uniquement les accords ayant au moins une position vérifiée. */
  verifiedOnly?: boolean
}

const DIFFICULTY_ORDER: Record<Difficulty, number> = { beginner: 0, intermediate: 1, advanced: 2 }

export interface RepositoryLoadReport {
  files: number
  chords: number
  positions: number
  /** Positions ignorées au chargement (incohérentes avec le moteur). */
  rejected: Array<{ source: string; chord: string; frets: string; reason: string }>
}

export class ChordRepository {
  private readonly stored = new Map<string, { positions: ChordPosition[]; sources: Set<DataSourceInfo> }>()
  private readonly runtimeCache = new Map<string, ChordPosition[]>()
  readonly report: RepositoryLoadReport = { files: 0, chords: 0, positions: 0, rejected: [] }

  constructor(files: ChordDataFile[] = []) {
    // Les fichiers vérifiés d'abord : en cas de doublon, la position vérifiée l'emporte.
    const sorted = [...files].sort((a, b) => (a.source.status === 'verified' ? -1 : 0) - (b.source.status === 'verified' ? -1 : 0))
    for (const file of sorted) this.addFile(file)
  }

  private addFile(file: ChordDataFile) {
    this.report.files++
    for (const stored of file.chords) {
      const symbol = fromStoredChord(stored)
      if (!symbol) {
        this.report.rejected.push({ source: file.source.id, chord: stored.symbol, frets: '-', reason: 'accord non reconnu par le moteur' })
        continue
      }
      const key = chordKey(symbol)
      const built = buildChord(symbol)
      const bucket = this.stored.get(key) ?? { positions: [], sources: new Set<DataSourceInfo>() }
      const seen = new Set(bucket.positions.map((p) => positionKey(p.frets)))
      for (const [i, p] of stored.positions.entries()) {
        const fk = positionKey(p.frets)
        if (seen.has(fk)) continue
        // Contrôle de cohérence à la lecture (protection contre un fichier modifié à la main)
        const analysis = analyzePosition(p.frets, built)
        if (!analysis.valid || !analysis.correctBass) {
          this.report.rejected.push({
            source: file.source.id,
            chord: stored.symbol,
            frets: fk,
            reason: !analysis.onlyChordTones ? 'note étrangère à l’accord' : !analysis.correctBass ? 'basse incorrecte' : 'note obligatoire manquante',
          })
          continue
        }
        seen.add(fk)
        bucket.positions.push({
          ...p,
          id: p.id ?? `${file.source.id}-${stored.id}-${i}`,
          status: file.source.status,
          source: file.source.id,
        })
        this.report.positions++
      }
      bucket.sources.add(file.source)
      if (!this.stored.has(key)) this.report.chords++
      this.stored.set(key, bucket)
    }
  }

  /** Positions d'un accord : vérifiées d'abord, puis générées (pré-calculées ou à la volée). */
  getEntry(symbol: ChordSymbol): ChordEntry {
    const key = chordKey(symbol)
    const chord = buildChord(symbol)
    const bucket = this.stored.get(key)
    let positions: ChordPosition[] = bucket ? [...bucket.positions] : []
    const sources = bucket ? [...bucket.sources] : []

    if (!positions.some((p) => p.status === 'generated')) {
      let generated = this.runtimeCache.get(key)
      if (!generated) {
        generated = generatePositions(chord)
        this.runtimeCache.set(key, generated)
      }
      const existing = new Set(positions.map((p) => positionKey(p.frets)))
      positions = positions.concat(generated.filter((p) => !existing.has(positionKey(p.frets))))
    }

    positions.sort(
      (a, b) =>
        (a.status === 'verified' ? 0 : 1) - (b.status === 'verified' ? 0 : 1) ||
        a.baseFret - b.baseFret ||
        DIFFICULTY_ORDER[a.difficulty] - DIFFICULTY_ORDER[b.difficulty],
    )
    const availability: ChordAvailability = positions.some((p) => p.status === 'verified')
      ? 'verified'
      : positions.length > 0
        ? 'generated'
        : 'theory-only'
    return { key, symbol, chord, positions, availability, sources }
  }

  /** Résumés pour la bibliothèque (12 fondamentales × toutes les formules). */
  listSummaries(preference: AccidentalPreference = 'auto', formulas: readonly ChordFormula[] = CHORD_FORMULAS): ChordSummary[] {
    const result: ChordSummary[] = []
    for (let pc = 0; pc < 12; pc++) {
      const root = spellPitchClass(pc, preference)
      for (const formula of formulas) {
        result.push(this.summarize({ root, formula }))
      }
    }
    return result
  }

  summarize(symbol: ChordSymbol): ChordSummary {
    const key = chordKey(symbol)
    const bucket = this.stored.get(key)
    // Accord non pré-calculé : on utilise l'entrée complète (génération mise en cache)
    const positions = bucket && bucket.positions.some((p) => p.status === 'generated') ? bucket.positions : this.getEntry(symbol).positions
    const verifiedCount = positions.filter((p) => p.status === 'verified').length
    const easiest = positions.reduce<Difficulty | null>(
      (best, p) => (best === null || DIFFICULTY_ORDER[p.difficulty] < DIFFICULTY_ORDER[best] ? p.difficulty : best),
      null,
    )
    return {
      key,
      symbol,
      family: symbol.formula.family,
      positionCount: positions.length,
      verifiedCount,
      easiest,
      availability: verifiedCount > 0 ? 'verified' : positions.length > 0 ? 'generated' : 'theory-only',
    }
  }

  filter(summaries: ChordSummary[], filter: ChordFilter): ChordSummary[] {
    return summaries.filter((s) => {
      if (filter.families?.length && !filter.families.includes(s.family)) return false
      if (filter.roots?.length && !filter.roots.includes(pcOf(s))) return false
      if (filter.difficulty && (s.easiest === null || DIFFICULTY_ORDER[s.easiest] > DIFFICULTY_ORDER[filter.difficulty])) return false
      if (filter.minPositions && s.positionCount < filter.minPositions) return false
      if (filter.verifiedOnly && s.verifiedCount === 0) return false
      return true
    })
  }

  /** Sources chargées (pour la page « À propos des données »). */
  get loadedSources(): DataSourceInfo[] {
    const all = new Map<string, DataSourceInfo>()
    for (const b of this.stored.values()) for (const s of b.sources) all.set(s.id, s)
    return [...all.values()]
  }
}

function pcOf(s: ChordSummary): number {
  return Number(s.key.split(':')[0])
}
