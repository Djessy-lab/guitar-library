/**
 * Importe des données de doigtés externes vers le format commun.
 *
 * Usage :
 *   npm run data:import -- --chords-db chemin/vers/guitar.json
 *   npm run data:import -- --uberchord chemin/vers/uberchord-dump.json
 *
 * Chaque position est validée par le moteur de théorie. Le résultat est écrit
 * dans src/data/chords/imported/<source>.json et un rapport détaillé dans
 * data-reports/<source>-report.json (positions rejetées, suffixes inconnus…).
 *
 * Avant tout import : vérifier la licence de la source (voir docs/DATA_SOURCES.md).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { importChordsDb, type ChordsDbFile } from '../src/services/library/importers/chordsDb'
import { importUberchord, type UberchordEntry } from '../src/services/library/importers/uberchord'
import type { ImportReport } from '../src/services/library/importers/common'
import type { ChordDataFile } from '../src/types/chord'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)

function arg(name: string): string | null {
  const i = args.indexOf(name)
  return i >= 0 && args[i + 1] ? args[i + 1]! : null
}

function write(sourceId: string, file: ChordDataFile, report: ImportReport) {
  const dataPath = resolve(root, `src/data/chords/imported/${sourceId}.json`)
  const reportPath = resolve(root, `data-reports/${sourceId}-report.json`)
  mkdirSync(dirname(dataPath), { recursive: true })
  mkdirSync(dirname(reportPath), { recursive: true })
  writeFileSync(dataPath, JSON.stringify(file))
  writeFileSync(reportPath, JSON.stringify(report, null, 2))
  console.log(`✔ ${sourceId} : ${report.positionsAccepted}/${report.positionsRead} positions acceptées, ${file.chords.length} accords`)
  console.log(`  ${report.rejected.length} rejetées, ${report.reclassifiedAsInversion} reclassées en renversements`)
  const unknown = Object.keys(report.unknownSuffixes)
  if (unknown.length) console.log(`  Suffixes non pris en charge : ${unknown.join(', ')}`)
  console.log(`  Données → ${dataPath}\n  Rapport → ${reportPath}`)
}

let done = false
const chordsDbPath = arg('--chords-db')
if (chordsDbPath) {
  const data = JSON.parse(readFileSync(chordsDbPath, 'utf8')) as ChordsDbFile
  const { file, report } = importChordsDb(data)
  write('chords-db', file, report)
  done = true
}
const uberPath = arg('--uberchord')
if (uberPath) {
  const data = JSON.parse(readFileSync(uberPath, 'utf8')) as UberchordEntry[]
  const { file, report } = importUberchord(Array.isArray(data) ? data : [])
  write('uberchord', file, report)
  done = true
}
if (!done) {
  console.error('Usage : npm run data:import -- --chords-db <guitar.json> | --uberchord <dump.json>')
  process.exit(1)
}
