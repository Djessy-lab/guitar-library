/**
 * Pré-calcule les positions générées par le moteur pour les 12 fondamentales
 * × toutes les formules, et les écrit dans src/data/chords/generated.json.
 *
 * Usage : npm run data:generate
 *
 * Ces positions portent le statut « generated » : elles sont justes
 * harmoniquement et jouables mécaniquement, mais pas vérifiées par un humain.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { generatePositions } from '../src/services/guitar/chordGenerator'
import { toStoredChord } from '../src/services/library/serialization'
import { CHORD_FORMULAS, buildChord } from '../src/services/theory/chords'
import { spellPitchClass } from '../src/services/theory/notes'
import type { ChordDataFile } from '../src/types/chord'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const out = resolve(root, 'src/data/chords/generated.json')

const file: ChordDataFile = {
  source: {
    id: 'generator',
    name: 'Générateur de doigtés Guitar Library',
    url: '',
    license: 'Données calculées par ce projet',
    importedAt: new Date().toISOString(),
    status: 'generated',
  },
  chords: [],
}

let positions = 0
for (let pc = 0; pc < 12; pc++) {
  const rootNote = spellPitchClass(pc, 'auto')
  for (const formula of CHORD_FORMULAS) {
    const symbol = { root: rootNote, formula }
    const generated = generatePositions(buildChord(symbol)).map((p) => ({ ...p, id: p.id }))
    positions += generated.length
    file.chords.push(toStoredChord(symbol, generated))
  }
}

mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, JSON.stringify(file))
console.log(`✔ ${file.chords.length} accords, ${positions} positions générées → ${out}`)
