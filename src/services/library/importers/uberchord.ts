import type { ChordDataFile, Fingers, Frets } from '../../../types/chord'
import { buildChord, parseChord } from '../../theory/chords'
import { analyzePosition } from '../../guitar/fretboard'
import { ImportCollector, emptyReport, type ImportReport } from './common'

/**
 * Importeur pour des réponses de l'API Uberchord (https://api.uberchord.com),
 * sauvegardées localement en JSON (tableau d'objets).
 *
 * Format :
 *   { "strings": "X 3 2 0 1 0", "fingering": "X 3 2 X 1 X", "chordName": "C,,," }
 * chordName = « fondamentale,qualité,tension,basse ».
 *
 * ⚠ Licence : la documentation publique d'Uberchord ne précise aucune licence
 * de réutilisation. Les données importées sont marquées « licence inconnue » ;
 * ne pas les redistribuer sans accord écrit de l'éditeur.
 *
 * L'ordre des cordes n'étant pas formellement documenté, l'importeur teste
 * les deux sens et ne retient que celui que le moteur valide.
 */

export interface UberchordEntry {
  strings: string
  fingering?: string
  chordName: string
}

function parseList(text: string): Array<number | null> | null {
  const parts = text.trim().split(/\s+/)
  if (parts.length !== 6) return null
  const values = parts.map((p) => (/^x$/i.test(p) ? null : Number(p)))
  if (values.some((v) => v !== null && (!Number.isInteger(v) || v < 0 || v > 24))) return null
  return values
}

export function uberchordNameToText(chordName: string): string {
  const [root = '', quality = '', tension = '', bass = ''] = chordName.split(',')
  return `${root}${quality}${tension}${bass ? `/${bass}` : ''}`
}

export function importUberchord(entries: UberchordEntry[], importedAt = new Date().toISOString()): { file: ChordDataFile; report: ImportReport } {
  const report = emptyReport('uberchord')
  const collector = new ImportCollector(report)
  for (const entry of entries) {
    report.chordsRead++
    const text = uberchordNameToText(entry.chordName)
    const symbol = parseChord(text)
    if (!symbol) {
      collector.unknownSuffix(text)
      continue
    }
    const frets = parseList(entry.strings)
    const fingerList = entry.fingering ? parseList(entry.fingering) : null
    if (!frets) {
      collector.reject(text, entry.strings, 'format de cordes invalide')
      continue
    }
    const built = buildChord(symbol)
    const asIs = frets as Frets
    const reversed = [...frets].reverse() as Frets
    const ok = (f: Frets) => {
      const a = analyzePosition(f, built)
      return a.valid
    }
    const useReversed = !ok(asIs) && ok(reversed)
    const finalFrets = useReversed ? reversed : asIs
    const fingers = fingerList ? ((useReversed ? [...fingerList].reverse() : fingerList).map((v) => v ?? 0) as Fingers) : null
    collector.add(symbol, { frets: finalFrets, fingers })
  }
  const file = collector.toDataFile({
    id: 'uberchord',
    name: 'Uberchord API',
    url: 'https://api.uberchord.com',
    license: 'Inconnue — usage personnel uniquement, ne pas redistribuer',
    importedAt,
    status: 'verified',
  })
  return { file, report }
}
