import { describe, expect, it } from 'vitest'
import { parseChord, formatChordSymbol } from '../../src/services/theory/chords'
import { formatNote, parseNote } from '../../src/services/theory/notes'
import {
  associatedChords,
  buildScale,
  diatonicChords,
  getScaleFormula,
  keySignature,
  keysContainingChord,
  relativeKey,
  SCALE_FORMULAS,
} from '../../src/services/theory/scales'
import {
  guessKey,
  parseProgression,
  semitonesBetweenKeys,
  transposeChord,
  transposeText,
  type TransposeOptions,
} from '../../src/services/theory/transposition'

const note = (s: string) => parseNote(s)!
const scaleNotes = (tonic: string, id: string) =>
  buildScale(note(tonic), getScaleFormula(id)).notes.map((x) => formatNote(x))

describe('gammes', () => {
  it('gamme majeure', () => {
    expect(scaleNotes('C', 'major')).toEqual(['C', 'D', 'E', 'F', 'G', 'A', 'B'])
    expect(scaleNotes('F#', 'major')).toEqual(['F#', 'G#', 'A#', 'B', 'C#', 'D#', 'E#'])
    expect(scaleNotes('Bb', 'major')).toEqual(['Bb', 'C', 'D', 'Eb', 'F', 'G', 'A'])
  })
  it('gammes mineures', () => {
    expect(scaleNotes('A', 'natural-minor')).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G'])
    expect(scaleNotes('A', 'harmonic-minor')).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G#'])
    expect(scaleNotes('A', 'melodic-minor')).toEqual(['A', 'B', 'C', 'D', 'E', 'F#', 'G#'])
  })
  it('pentatoniques et blues', () => {
    expect(scaleNotes('C', 'major-pentatonic')).toEqual(['C', 'D', 'E', 'G', 'A'])
    expect(scaleNotes('A', 'minor-pentatonic')).toEqual(['A', 'C', 'D', 'E', 'G'])
    expect(scaleNotes('A', 'blues')).toEqual(['A', 'C', 'D', 'Eb', 'E', 'G'])
  })
  it('modes grecs', () => {
    expect(scaleNotes('D', 'dorian')).toEqual(['D', 'E', 'F', 'G', 'A', 'B', 'C'])
    expect(scaleNotes('E', 'phrygian')).toEqual(['E', 'F', 'G', 'A', 'B', 'C', 'D'])
    expect(scaleNotes('F', 'lydian')).toEqual(['F', 'G', 'A', 'B', 'C', 'D', 'E'])
    expect(scaleNotes('G', 'mixolydian')).toEqual(['G', 'A', 'B', 'C', 'D', 'E', 'F'])
    expect(scaleNotes('B', 'locrian')).toEqual(['B', 'C', 'D', 'E', 'F', 'G', 'A'])
  })
  it('toutes les gammes s’écrivent sans lettre répétée (heptatoniques)', () => {
    for (const f of SCALE_FORMULAS.filter((s) => s.intervals.length === 7)) {
      for (const t of ['C', 'Db', 'F#', 'Ab', 'B']) {
        const letters = buildScale(note(t), f).notes.map((n) => n.letter)
        expect(new Set(letters).size).toBe(7)
      }
    }
  })
  it('accords diatoniques de Do majeur', () => {
    const chords = diatonicChords(buildScale(note('C'), getScaleFormula('major')))
    expect(chords.map((c) => formatNote(c.root) + c.formula.suffix)).toEqual(['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim'])
    expect(chords.map((c) => c.roman)).toEqual(['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'])
  })
  it('accords de septième diatoniques', () => {
    const chords = diatonicChords(buildScale(note('C'), getScaleFormula('major')), true)
    expect(chords.map((c) => formatNote(c.root) + c.formula.suffix)).toEqual([
      'Cmaj7',
      'Dm7',
      'Em7',
      'Fmaj7',
      'G7',
      'Am7',
      'Bm7b5',
    ])
  })
  it('mineure harmonique : V majeur et vii°', () => {
    const chords = diatonicChords(buildScale(note('A'), getScaleFormula('harmonic-minor')))
    expect(formatNote(chords[4]!.root) + chords[4]!.formula.suffix).toBe('E')
    expect(chords[6]!.roman).toBe('vii°')
    expect(chords[2]!.formula.id).toBe('aug')
  })
  it('accords associés d’une pentatonique = tonalité parente', () => {
    const { parent, chords } = associatedChords(buildScale(note('A'), getScaleFormula('minor-pentatonic')))
    expect(parent?.mode).toBe('minor')
    expect(chords[0]!.formula.id).toBe('minor')
  })
  it('armures et relatives', () => {
    expect(keySignature({ tonic: note('G'), mode: 'major' }).count).toBe(1)
    expect(keySignature({ tonic: note('F'), mode: 'major' }).count).toBe(-1)
    expect(keySignature({ tonic: note('E'), mode: 'minor' }).count).toBe(1)
    expect(keySignature({ tonic: note('Eb'), mode: 'major' }).accidentals.map((n) => formatNote(n))).toEqual([
      'Bb',
      'Eb',
      'Ab',
    ])
    expect(formatNote(relativeKey({ tonic: note('C'), mode: 'major' }).tonic)).toBe('A')
    expect(formatNote(relativeKey({ tonic: note('C#'), mode: 'minor' }).tonic)).toBe('E')
  })
  it('tonalités contenant un accord', () => {
    const keys = keysContainingChord(7, 'major') // Sol majeur
    const names = keys.map((k) => `${formatNote(k.key.tonic)}-${k.key.mode}-${k.roman}`)
    expect(names).toContain('C-major-V')
    expect(names).toContain('G-major-I')
    expect(names).toContain('D-major-IV')
    expect(names).toContain('E-minor-♭III')
  })
})

const opts = (semitones: number, extra: Partial<TransposeOptions> = {}): TransposeOptions => ({
  semitones,
  notation: 'fr',
  preference: 'auto',
  ...extra,
})

describe('transposition', () => {
  it('exemple du cahier des charges : Do - Sol - Lam - Fa (+2)', () => {
    expect(transposeText('Do - Sol - Lam - Fa', opts(2))).toBe('Ré - La - Sim - Sol')
  })
  it('transpositions négatives', () => {
    expect(transposeText('Do - Sol - Lam - Fa', opts(-2))).toBe('Sib - Fa - Solm - Mib')
    // Do majeur -1 → Si majeur : orthographe en dièses (Fa#, Sol#m)
    expect(transposeText('C G Am F', opts(-1, { notation: 'en' }))).toBe('B F# G#m E')
    // Do majeur +1 → Réb majeur (5 bémols) plutôt que Do# majeur (7 dièses)
    expect(transposeText('C G Am F', opts(1, { notation: 'en' }))).toBe('Db Ab Bbm Gb')
  })
  it('respecte la préférence dièse / bémol', () => {
    expect(transposeText('C G Am F', opts(1, { notation: 'en', preference: 'sharp' }))).toBe('C# G# A#m F#')
    expect(transposeText('C G Am F', opts(1, { notation: 'en', preference: 'flat' }))).toBe('Db Ab Bbm Gb')
  })
  it('orthographie selon la tonalité de destination', () => {
    const targetKey = { tonic: note('E'), mode: 'major' as const }
    expect(transposeText('C G Am F', opts(4, { notation: 'en', targetKey }))).toBe('E B C#m A')
    const flatKey = { tonic: note('Db'), mode: 'major' as const }
    expect(transposeText('C G Am F', opts(1, { notation: 'en', targetKey: flatKey }))).toBe('Db Ab Bbm Gb')
  })
  it('conserve la qualité des accords complexes et la basse', () => {
    expect(transposeText('Cmaj7 | Am7 | Dm9 | G13', opts(3, { notation: 'en' }))).toBe('Ebmaj7 | Cm7 | Fm9 | Bb13')
    expect(transposeText('C/E F#m7b5 B7#9', opts(2, { notation: 'en', preference: 'sharp' }))).toBe('D/F# G#m7b5 C#7#9')
    const t = transposeChord(parseChord('Fa dièse mineur 7')!, 5)
    expect(formatChordSymbol(t)).toBe('Bm7')
  })
  it('un tour complet revient au point de départ', () => {
    for (let s = -11; s <= 11; s++) {
      const there = transposeText('C Dm Em F G Am Bdim', opts(s, { notation: 'en' }))
      const back = transposeText(there, opts(-s, { notation: 'en', preference: 'sharp' }))
      expect(back).toBe('C Dm Em F G Am Bdim')
    }
  })
  it('accepte plusieurs séparateurs et les noms en toutes lettres', () => {
    const tokens = parseProgression('Do majeur 7 - Ré mineur | Sol7, Do')
    expect(tokens.filter((t) => t.kind === 'chord').length).toBe(4)
    expect(parseProgression('Do-Sol-Lam-Fa').filter((t) => t.kind === 'chord').length).toBe(4)
    expect(parseProgression('C xyz G').filter((t) => t.kind === 'unknown').length).toBe(1)
  })
  it('devine la tonalité et calcule l’écart entre tonalités', () => {
    const symbols = ['C', 'G', 'Am', 'F'].map((s) => parseChord(s)!)
    const key = guessKey(symbols)!
    expect(formatNote(key.tonic)).toBe('C')
    expect(key.mode).toBe('major')
    expect(guessKey(['Am', 'Dm', 'E7', 'Am'].map((s) => parseChord(s)!))!.mode).toBe('minor')
    expect(semitonesBetweenKeys({ tonic: note('C'), mode: 'major' }, { tonic: note('D'), mode: 'major' })).toBe(2)
    expect(semitonesBetweenKeys({ tonic: note('C'), mode: 'major' }, { tonic: note('A'), mode: 'major' })).toBe(-3)
  })
})

import { modeParentKey } from '../../src/services/theory/scales'
describe('modes : tonalité parente', () => {
  it('Ré dorien → Do majeur, Fa# phrygien → Ré majeur, Sib lydien → Fa majeur', () => {
    const parent = (t: string, id: string) => formatNote(modeParentKey(buildScale(note(t), getScaleFormula(id)))!.tonic)
    expect(parent('D', 'dorian')).toBe('C')
    expect(parent('F#', 'phrygian')).toBe('D')
    expect(parent('Bb', 'lydian')).toBe('F')
    expect(parent('A', 'natural-minor')).toBe('C')
    expect(modeParentKey(buildScale(note('A'), getScaleFormula('blues')))).toBeNull()
  })
})
