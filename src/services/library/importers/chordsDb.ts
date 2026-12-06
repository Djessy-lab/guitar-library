import type { ChordDataFile, ChordSymbol, Fingers, Frets } from '../../../types/chord'
import { findFormula } from '../../theory/chords'
import { parseNote } from '../../theory/notes'
import { ImportCollector, emptyReport, type ImportReport } from './common'

/**
 * Importeur pour chords-db (https://github.com/tombatossals/chords-db),
 * fichier `lib/guitar.json` (licence MIT, à vérifier dans le dépôt au moment
 * de l'import).
 *
 * Format source (extrait) :
 * {
 *   "keys": ["C", "C#", …],
 *   "suffixes": ["major", "minor", …],
 *   "chords": { "C": [ { "key": "C", "suffix": "major",
 *       "positions": [ { "frets": [-1,3,2,0,1,0], "fingers": [0,3,2,0,1,0],
 *                        "baseFret": 1, "barres": [], "midi": [...] } ] } ] }
 * }
 *
 * Particularités :
 *  - les frettes sont RELATIVES à `baseFret` (1 = première case affichée) ;
 *    on les convertit en frettes absolues : absolue = baseFret + f - 1 ;
 *  - -1 = corde étouffée ;
 *  - l'ordre des cordes est déjà grave → aigu (corde 6 → corde 1).
 */

export interface ChordsDbPosition {
  frets: number[]
  fingers?: number[]
  baseFret?: number
  barres?: number[]
  capo?: boolean
}

export interface ChordsDbChord {
  key: string
  suffix: string
  positions: ChordsDbPosition[]
}

export interface ChordsDbFile {
  main?: { strings?: number }
  tunings?: { standard?: string[] }
  keys?: string[]
  suffixes?: string[]
  chords: Record<string, ChordsDbChord[]>
}

/** Correspondance suffixe chords-db → identifiant de formule du moteur. */
export const CHORDS_DB_SUFFIXES: Readonly<Record<string, string>> = {
  major: 'major',
  minor: 'minor',
  dim: 'dim',
  dim7: 'dim7',
  sus: 'sus4',
  sus2: 'sus2',
  sus4: 'sus4',
  '7sus4': '7sus4',
  aug: 'aug',
  '5': '5',
  '6': '6',
  '69': '6/9',
  '7': '7',
  '7b5': '7b5',
  aug7: 'aug7',
  '9': '9',
  '7b9': '7b9',
  '7#9': '7#9',
  '11': '11',
  '13': '13',
  maj7: 'maj7',
  'maj7#5': 'augMaj7',
  maj9: 'maj9',
  maj13: 'maj13',
  m6: 'm6',
  m69: 'm6/9',
  m7: 'm7',
  m7b5: 'm7b5',
  m9: 'm9',
  m11: 'm11',
  mmaj7: 'mMaj7',
  add9: 'add9',
  madd9: 'madd9',
  '7#11': '7#11',
  'maj7#11': 'maj7#11',
  '7sus2': '7sus2',
  '9sus4': '9sus4',
}

/** Analyse un suffixe chords-db, y compris les accords à basse (« /E », « m/B »). */
export function resolveChordsDbSymbol(key: string, suffix: string): ChordSymbol | null {
  const root = parseNote(key)
  if (!root) return null
  const slash = suffix.indexOf('/')
  const quality = slash >= 0 ? suffix.slice(0, slash) : suffix
  const bassText = slash >= 0 ? suffix.slice(slash + 1) : null
  const formulaId = quality === '' ? 'major' : quality === 'm' ? 'minor' : CHORDS_DB_SUFFIXES[quality]
  const formula = formulaId ? findFormula(formulaId) : undefined
  if (!formula) return null
  const symbol: ChordSymbol = { root, formula }
  if (bassText) {
    const bass = parseNote(bassText)
    if (!bass) return null
    symbol.bass = bass
  }
  return symbol
}

/** Convertit une position chords-db en frettes/doigts absolus. */
export function convertChordsDbPosition(p: ChordsDbPosition): { frets: Frets; fingers: Fingers | null } | null {
  if (!Array.isArray(p.frets) || p.frets.length !== 6) return null
  const base = p.baseFret ?? 1
  const frets = p.frets.map((f) => (f < 0 ? null : f === 0 ? 0 : base + f - 1)) as Frets
  const fingers =
    Array.isArray(p.fingers) && p.fingers.length === 6 ? (p.fingers.map((f) => (f >= 0 && f <= 5 ? f : 0)) as Fingers) : null
  return { frets, fingers }
}

export function importChordsDb(data: ChordsDbFile, importedAt = new Date().toISOString()): { file: ChordDataFile; report: ImportReport } {
  const report = emptyReport('chords-db')
  const collector = new ImportCollector(report)
  if (!data || typeof data.chords !== 'object') throw new Error('Fichier chords-db invalide : propriété « chords » absente.')

  for (const list of Object.values(data.chords)) {
    for (const chord of list) {
      report.chordsRead++
      const symbol = resolveChordsDbSymbol(chord.key, chord.suffix)
      if (!symbol) {
        collector.unknownSuffix(chord.suffix)
        continue
      }
      for (const p of chord.positions ?? []) {
        const converted = convertChordsDbPosition(p)
        if (!converted) {
          collector.reject(`${chord.key}${chord.suffix}`, JSON.stringify(p.frets), 'format de position invalide')
          continue
        }
        collector.add(symbol, converted)
      }
    }
  }

  const file = collector.toDataFile({
    id: 'chords-db',
    name: 'chords-db (tombatossals)',
    url: 'https://github.com/tombatossals/chords-db',
    license: 'MIT',
    attribution: 'Données de doigtés issues de chords-db, © Contributeurs de chords-db, licence MIT.',
    importedAt,
    status: 'verified',
  })
  return { file, report }
}
