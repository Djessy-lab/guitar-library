import { describe, expect, it } from 'vitest'
import { chordFromName } from '../../src/services/theory/chords'
import { describePosition, positionToText, visibleFretCount } from '../../src/services/guitar/positionDescription'
import { scaleMarks, scaleSteps, scaleWindows } from '../../src/services/guitar/scaleNeck'
import { buildScale, getScaleFormula } from '../../src/services/theory/scales'
import { parseNote } from '../../src/services/theory/notes'
import { searchChords, chordKeysInKey } from '../../src/services/library/search'
import { ChordRepository } from '../../src/services/library/chordRepository'
import type { ChordPosition } from '../../src/types/chord'

const fsharpBarre: ChordPosition = {
  id: 't', frets: [2, 4, 4, 2, 2, 2], fingers: [1, 3, 4, 1, 1, 1], barres: [{ fret: 2, fromString: 0, toString: 5, finger: 1 }],
  baseFret: 2, difficulty: 'intermediate', status: 'generated', source: 'generator',
}

describe('description d’une position', () => {
  it('orthographie les notes selon l’accord (Fa#m : Do# et non Réb)', () => {
    const s = describePosition(fsharpBarre, chordFromName('F#m'), 'fr')
    expect(s.map((x) => x.note)).toEqual(['Fa#', 'Do#', 'Fa#', 'La', 'Do#', 'Fa#'])
    expect(s[0]!.number).toBe(6)
    expect(s[0]!.isRoot).toBe(true)
    expect(s[3]!.interval).toBe('b3')
  })
  it('cordes à vide et étouffées, texte accessible', () => {
    const c: ChordPosition = { ...fsharpBarre, frets: [null, 3, 2, 0, 1, 0], fingers: [0, 3, 2, 0, 1, 0], barres: [], baseFret: 1 }
    const s = describePosition(c, chordFromName('C'), 'fr')
    expect(s[0]!.state).toBe('muted')
    expect(s[3]!.state).toBe('open')
    expect(positionToText(s)).toContain('corde 6 étouffée')
    expect(positionToText(s)).toContain('corde 5 case 3, annulaire (Do)')
    expect(visibleFretCount(c)).toBe(4)
  })
})

describe('gammes sur le manche', () => {
  const am = buildScale(parseNote('A')!, getScaleFormula('minor-pentatonic'))
  it('place toutes les notes et marque la tonique', () => {
    const marks = scaleMarks(am, 'en', 0, 12)
    expect(marks.find((m) => m.string === 0 && m.fret === 5)!.isRoot).toBe(true)
    expect(marks.every((m) => ['A', 'C', 'D', 'E', 'G'].includes(m.label))).toBe(true)
  })
  it('5 boîtes pour une pentatonique', () => {
    expect(scaleWindows(am)).toHaveLength(5)
  })
  it('tons et demi-tons de la gamme majeure', () => {
    expect(scaleSteps(buildScale(parseNote('C')!, getScaleFormula('major')))).toEqual([2, 2, 1, 2, 2, 2, 1])
  })
})

describe('recherche', () => {
  const repo = new ChordRepository([])
  const all = repo.listSummaries()
  it('requête complète en français ou en anglais, quelle que soit l’orthographe', () => {
    for (const q of ['Fa dièse mineur 7', 'F#m7', 'Gbm7', 'fa#m7']) {
      const r = searchChords(q, all)
      expect(r.exact).not.toBeNull()
      expect(r.matches[0]!.key).toBe('6:m7')
    }
  })
  it('recherche par préfixe', () => {
    const r = searchChords('Sol', all)
    expect(r.matches.length).toBeGreaterThan(5)
    expect(r.matches.every((m) => m.key.startsWith('7:'))).toBe(true)
  })
  it('accords d’une tonalité', () => {
    const keys = chordKeysInKey({ tonic: parseNote('G')!, mode: 'major' })
    expect(keys.has('2:7')).toBe(true) // D7
    expect(keys.has('4:minor')).toBe(true) // Em
    expect(keys.has('5:major')).toBe(false) // F
  })
})
