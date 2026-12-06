import { describe, expect, it } from 'vitest'
import { chordFromName } from '../../src/services/theory/chords'
import { analyzePosition, pitchClassAt, positionPitchClasses } from '../../src/services/guitar/fretboard'
import { assignFingers, generatePositions, positionKey } from '../../src/services/guitar/chordGenerator'
import type { Frets } from '../../src/types/chord'

const keys = (name: string) => generatePositions(chordFromName(name), { limit: 40 }).map((p) => positionKey(p.frets))

describe('manche', () => {
  it('accordage standard : notes à vide Mi La Ré Sol Si Mi', () => {
    expect([0, 1, 2, 3, 4, 5].map((s) => pitchClassAt(s, 0))).toEqual([4, 9, 2, 7, 11, 4])
    expect(pitchClassAt(0, 5)).toBe(9) // La sur la corde de Mi grave, case 5
    expect(pitchClassAt(5, 12)).toBe(4)
  })
  it('notes d’un doigté', () => {
    expect(positionPitchClasses([null, 3, 2, 0, 1, 0])).toEqual([null, 0, 4, 7, 0, 4])
  })
  it('analyse : Do majeur ouvert valide, doigté faux rejeté', () => {
    const c = chordFromName('C')
    expect(analyzePosition([null, 3, 2, 0, 1, 0], c).valid).toBe(true)
    expect(analyzePosition([null, 3, 2, 0, 1, 0], c).correctBass).toBe(true)
    const wrong = analyzePosition([null, 3, 2, 2, 1, 0], c) // La au lieu de Sol
    expect(wrong.valid).toBe(false)
    expect(wrong.foreignPitchClasses).toEqual([9])
  })
})

describe('attribution des doigts', () => {
  it('Do ouvert : 0 3 2 0 1 0', () => {
    expect(assignFingers([null, 3, 2, 0, 1, 0])!.fingers).toEqual([0, 3, 2, 0, 1, 0])
  })
  it('Fa barré : 1 3 4 2 1 1 avec barré sur la case 1', () => {
    const r = assignFingers([1, 3, 3, 2, 1, 1])!
    expect(r.fingers).toEqual([1, 3, 4, 2, 1, 1])
    expect(r.barres).toEqual([{ fret: 1, fromString: 0, toString: 5, finger: 1 }])
  })
  it('Si mineur barré en 2 : x 1 3 4 2 1', () => {
    const r = assignFingers([null, 2, 4, 4, 3, 2])!
    expect(r.fingers).toEqual([0, 1, 3, 4, 2, 1])
    expect(r.barres[0]).toEqual({ fret: 2, fromString: 1, toString: 5, finger: 1 })
  })
  it('refuse un doigté impossible (6 notes sans barré possible)', () => {
    expect(assignFingers([1, 2, 3, 4, 5, 6] as Frets)).toBeNull()
  })
})

describe('génération de positions', () => {
  it('retrouve les doigtés ouverts usuels', () => {
    expect(keys('C')).toContain('x-3-2-0-1-0')
    expect(keys('G')).toContain('3-2-0-0-0-3')
    expect(keys('Am')).toContain('x-0-2-2-1-0')
    expect(keys('E')).toContain('0-2-2-1-0-0')
    expect(keys('D')).toContain('x-x-0-2-3-2')
    expect(keys('Em')).toContain('0-2-2-0-0-0')
  })
  it('retrouve les barrés usuels', () => {
    expect(keys('F')).toContain('1-3-3-2-1-1')
    expect(keys('Bm')).toContain('x-2-4-4-3-2')
    expect(keys('F#m7')).toContain('2-4-2-2-2-2')
  })
  it('chaque position générée ne contient que des notes de l’accord et la bonne basse', () => {
    for (const name of ['C', 'F#m7', 'Bb13', 'Ebmaj7', 'G7#9', 'Dm7b5', 'C/E', 'A5', 'Esus4', 'Cdim7']) {
      const chord = chordFromName(name)
      const positions = generatePositions(chord)
      expect(positions.length).toBeGreaterThan(0)
      for (const p of positions) {
        const a = analyzePosition(p.frets, chord)
        expect(a.valid).toBe(true)
        expect(a.correctBass).toBe(true)
        expect(p.status).toBe('generated')
        const fretted = p.frets.filter((f): f is number => f !== null && f > 0)
        if (fretted.length) expect(Math.max(...fretted) - Math.min(...fretted)).toBeLessThanOrEqual(3)
      }
    }
  })
  it('les positions sont classées du grave vers l’aigu du manche', () => {
    const p = generatePositions(chordFromName('A'))
    for (let i = 1; i < p.length; i++) expect(p[i]!.baseFret).toBeGreaterThanOrEqual(p[i - 1]!.baseFret)
  })
  it('difficulté : Sol ouvert débutant, Fa barré non débutant', () => {
    const g = generatePositions(chordFromName('G'), { limit: 40 }).find((p) => positionKey(p.frets) === '3-2-0-0-0-3')!
    expect(g.difficulty).toBe('beginner')
    const f = generatePositions(chordFromName('F'), { limit: 40 }).find((p) => positionKey(p.frets) === '1-3-3-2-1-1')!
    expect(f.difficulty).not.toBe('beginner')
  })
})
