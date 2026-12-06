import { describe, expect, it } from 'vitest'
import { importChordsDb, convertChordsDbPosition, resolveChordsDbSymbol, type ChordsDbFile } from '../../src/services/library/importers/chordsDb'
import { importUberchord } from '../../src/services/library/importers/uberchord'
import { ChordRepository } from '../../src/services/library/chordRepository'
import { CHORD_FORMULAS, parseChord, formatChordSymbol } from '../../src/services/theory/chords'
import { positionKey } from '../../src/services/guitar/chordGenerator'

/**
 * Fixtures de TEST uniquement : quelques entrées au format chords-db,
 * dont des entrées volontairement erronées pour vérifier la validation.
 */
const fixture: ChordsDbFile = {
  chords: {
    C: [
      {
        key: 'C',
        suffix: 'major',
        positions: [
          { frets: [-1, 3, 2, 0, 1, 0], fingers: [0, 3, 2, 0, 1, 0], baseFret: 1, barres: [] },
          // Frettes relatives : baseFret 3 → x 3 5 5 5 3
          { frets: [-1, 1, 3, 3, 3, 1], fingers: [0, 1, 2, 3, 4, 1], baseFret: 3, barres: [1] },
          // Erreur volontaire : La au lieu de Sol sur la corde 3
          { frets: [-1, 3, 2, 2, 1, 0], fingers: [0, 3, 2, 2, 1, 0], baseFret: 1, barres: [] },
          // Renversement : Mi à la basse → rangé sous C/E
          { frets: [0, 3, 2, 0, 1, 0], fingers: [0, 3, 2, 0, 1, 0], baseFret: 1, barres: [] },
        ],
      },
      { key: 'C', suffix: 'weird-suffix', positions: [{ frets: [-1, 3, 2, 0, 1, 0], baseFret: 1 }] },
    ],
    Fsharp: [
      { key: 'F#', suffix: 'm7', positions: [{ frets: [1, 3, 1, 1, 1, 1], fingers: [1, 3, 1, 1, 1, 1], baseFret: 2, barres: [1] }] },
    ],
  },
}

describe('importeur chords-db', () => {
  it('résout les suffixes et les accords à basse', () => {
    expect(formatChordSymbol(resolveChordsDbSymbol('C', 'major')!)).toBe('C')
    expect(formatChordSymbol(resolveChordsDbSymbol('A', 'm/G')!)).toBe('Am/G')
    expect(formatChordSymbol(resolveChordsDbSymbol('Eb', 'mmaj7')!)).toBe('Ebm(maj7)')
    expect(resolveChordsDbSymbol('C', 'inconnu')).toBeNull()
  })
  it('convertit les frettes relatives en frettes absolues', () => {
    expect(convertChordsDbPosition({ frets: [-1, 1, 3, 3, 3, 1], baseFret: 3 })!.frets).toEqual([null, 3, 5, 5, 5, 3])
  })
  it('valide, rejette et reclasse les positions', () => {
    const { file, report } = importChordsDb(fixture, '2026-01-01T00:00:00Z')
    expect(report.positionsRead).toBe(5)
    expect(report.positionsAccepted).toBe(4)
    expect(report.rejected).toHaveLength(1)
    expect(report.rejected[0]!.frets).toBe('x-3-2-2-1-0')
    expect(report.reclassifiedAsInversion).toBe(1)
    expect(report.unknownSuffixes['weird-suffix']).toBe(1)
    const symbols = file.chords.map((c) => c.symbol).sort()
    expect(symbols).toEqual(['C', 'C/E', 'F#m7'])
    expect(file.source.status).toBe('verified')
    const fsm7 = file.chords.find((c) => c.symbol === 'F#m7')!
    expect(fsm7.positions[0]!.frets).toEqual([2, 4, 2, 2, 2, 2])
    expect(fsm7.notes).toEqual(['F#', 'A', 'C#', 'E'])
  })
})

describe('importeur Uberchord', () => {
  it('détecte le sens des cordes et valide', () => {
    const { file, report } = importUberchord([
      { strings: 'X 3 2 0 1 0', fingering: 'X 3 2 X 1 X', chordName: 'C,,,' },
      // Même accord, cordes listées de l'aigu vers le grave
      { strings: '3 0 0 0 2 3', fingering: '4 X X X 1 2', chordName: 'G,,,' },
      { strings: 'X 0 2 2 2 0', chordName: 'A,m,,' }, // faux : c'est La majeur
    ])
    expect(report.positionsAccepted).toBe(2)
    expect(report.rejected).toHaveLength(1)
    const g = file.chords.find((c) => c.symbol === 'G')!
    expect(g.positions[0]!.frets).toEqual([3, 2, 0, 0, 0, 3])
  })
})

describe('dépôt d’accords', () => {
  const { file } = importChordsDb(fixture, '2026-01-01T00:00:00Z')
  const repo = new ChordRepository([file])

  it('place les positions vérifiées avant les positions générées', () => {
    const entry = repo.getEntry(parseChord('C')!)
    expect(entry.availability).toBe('verified')
    expect(entry.positions[0]!.status).toBe('verified')
    expect(entry.positions.some((p) => p.status === 'generated')).toBe(true)
    // Pas de doublon entre une position vérifiée et la même position générée
    const keys = entry.positions.map((p) => positionKey(p.frets))
    expect(new Set(keys).size).toBe(keys.length)
  })
  it('trouve un accord par équivalence enharmonique (Gbm7 = F#m7)', () => {
    const entry = repo.getEntry(parseChord('Gbm7')!)
    expect(entry.availability).toBe('verified')
  })
  it('accords sans données importées : positions générées', () => {
    expect(repo.getEntry(parseChord('Bb13')!).availability).toBe('generated')
  })
  it('rejette au chargement une position altérée à la main', () => {
    const tampered = structuredClone(file)
    tampered.chords[0]!.positions[0]!.frets = [null, 3, 2, 2, 1, 0]
    const r = new ChordRepository([tampered])
    expect(r.report.rejected.length).toBeGreaterThan(0)
  })
  it('liste et filtre la bibliothèque', () => {
    const all = repo.listSummaries()
    expect(all.length).toBe(12 * CHORD_FORMULAS.length)
    const minors = repo.filter(all, { families: ['minor'], roots: [9] })
    expect(minors.map((s) => formatChordSymbol(s.symbol))).toContain('Am')
    expect(repo.filter(all, { verifiedOnly: true }).length).toBe(2)
    expect(repo.filter(all, { difficulty: 'beginner' }).length).toBeGreaterThan(10)
  })
})
