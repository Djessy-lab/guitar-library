import { describe, expect, it } from 'vitest'
import {
  CHORD_FAMILIES,
  CHORD_FORMULAS,
  buildChord,
  chordFromName,
  chordSlug,
  formatChordName,
  formatChordSymbol,
  identifyChord,
  parseChord,
  respell,
} from '../../src/services/theory/chords'
import { formatNote } from '../../src/services/theory/notes'

const notesOf = (name: string, notation: 'fr' | 'en' = 'en') =>
  chordFromName(name).notes.map((x) => formatNote(x, { notation }))

describe('analyse des symboles d’accords', () => {
  const cases: Array<[string, string]> = [
    ['Do majeur', 'C'],
    ['C', 'C'],
    ['Cmaj7', 'Cmaj7'],
    ['Do majeur 7', 'Cmaj7'],
    ['Do7M', 'Cmaj7'],
    ['CM7', 'Cmaj7'],
    ['Ré mineur', 'Dm'],
    ['Dm', 'Dm'],
    ['F#m7', 'F#m7'],
    ['Fa dièse mineur 7', 'F#m7'],
    ['Sib', 'Bb'],
    ['Bb', 'Bb'],
    ['Lam', 'Am'],
    ['am', 'Am'],
    ['Fadd9', 'Fadd9'],
    ['Faug', 'Faug'],
    ['Fa', 'F'],
    ['Solsus4', 'Gsus4'],
    ['Sol septième', 'G7'],
    ['Si semi-diminué', 'Bm7b5'],
    ['Bø', 'Bm7b5'],
    ['C°7', 'Cdim7'],
    ['Mi bémol majeur 7', 'Ebmaj7'],
    ['C6/9', 'C6/9'],
    ['C/E', 'C/E'],
    ['Do/Mi', 'C/E'],
    ['Am/G', 'Am/G'],
    ['E5', 'E5'],
    ['Mi puissance', 'E5'],
    ['G13', 'G13'],
    ['C7#9', 'C7#9'],
    ['Cm(maj7)', 'Cm(maj7)'],
    ['La mineur majeur 7', 'Am(maj7)'],
    ['D-7', 'Dm7'],
  ]
  it.each(cases)('« %s » → %s', (input, expected) => {
    const parsed = parseChord(input)
    expect(parsed).not.toBeNull()
    expect(formatChordSymbol(parsed!)).toBe(expected)
  })

  it('distingue M (majeur) et m (mineur)', () => {
    expect(parseChord('CM7')!.formula.id).toBe('maj7')
    expect(parseChord('Cm7')!.formula.id).toBe('m7')
  })

  it('rejette les textes qui ne sont pas des accords', () => {
    expect(parseChord('bonjour')).toBeNull()
    expect(parseChord('Cxyz')).toBeNull()
    expect(parseChord('')).toBeNull()
  })
})

describe('construction des accords (exemples du cahier des charges)', () => {
  it('Do majeur = Do + Mi + Sol', () => {
    expect(notesOf('Do majeur', 'fr')).toEqual(['Do', 'Mi', 'Sol'])
  })
  it('Ré mineur = Ré + Fa + La', () => {
    expect(notesOf('Ré mineur', 'fr')).toEqual(['Ré', 'Fa', 'La'])
  })
  it('Do majeur 7 = Do + Mi + Sol + Si', () => {
    expect(notesOf('Do majeur 7', 'fr')).toEqual(['Do', 'Mi', 'Sol', 'Si'])
  })
  it('Fa dièse mineur 7 = Fa# + La + Do# + Mi', () => {
    expect(notesOf('Fa dièse mineur 7', 'fr')).toEqual(['Fa#', 'La', 'Do#', 'Mi'])
  })
})

describe('accords majeurs, mineurs et complexes', () => {
  it('orthographie correctement les tonalités à bémols et dièses', () => {
    expect(notesOf('Bb')).toEqual(['Bb', 'D', 'F'])
    expect(notesOf('Ebm')).toEqual(['Eb', 'Gb', 'Bb'])
    expect(notesOf('G#')).toEqual(['G#', 'B#', 'D#'])
    expect(notesOf('Db7')).toEqual(['Db', 'F', 'Ab', 'Cb'])
  })
  it('accords de septième et dérivés', () => {
    expect(notesOf('G7')).toEqual(['G', 'B', 'D', 'F'])
    expect(notesOf('Bm7b5')).toEqual(['B', 'D', 'F', 'A'])
    expect(notesOf('Cdim7')).toEqual(['C', 'Eb', 'Gb', 'Bbb'])
    expect(notesOf('Caug')).toEqual(['C', 'E', 'G#'])
    expect(notesOf('Csus2')).toEqual(['C', 'D', 'G'])
    expect(notesOf('Csus4')).toEqual(['C', 'F', 'G'])
    expect(notesOf('C5')).toEqual(['C', 'G'])
  })
  it('accords étendus et altérés', () => {
    expect(notesOf('C9')).toEqual(['C', 'E', 'G', 'Bb', 'D'])
    expect(notesOf('Cm11')).toEqual(['C', 'Eb', 'G', 'Bb', 'D', 'F'])
    expect(notesOf('C13')).toEqual(['C', 'E', 'G', 'Bb', 'D', 'A'])
    expect(notesOf('C7#9')).toEqual(['C', 'E', 'G', 'Bb', 'D#'])
    expect(notesOf('C7b9')).toEqual(['C', 'E', 'G', 'Bb', 'Db'])
    expect(notesOf('Cmaj7#11')).toEqual(['C', 'E', 'G', 'B', 'F#'])
    expect(notesOf('Cadd9')).toEqual(['C', 'E', 'G', 'D'])
    expect(notesOf('A6/9')).toEqual(['A', 'C#', 'E', 'F#', 'B'])
  })
  it('gère la basse des accords renversés', () => {
    const c = chordFromName('C/E')
    expect(c.bassPitchClass).toBe(4)
    expect(c.rootPitchClass).toBe(0)
  })
  it('notes obligatoires : la quinte est optionnelle dans un accord de 7e', () => {
    const c = chordFromName('C7')
    expect(c.requiredPitchClasses.sort()).toEqual([0, 10, 4].sort())
  })
})

describe('formatage et identification', () => {
  it('formate en français', () => {
    const s = parseChord('F#m7')!
    expect(formatChordSymbol(s, { notation: 'fr' })).toBe('Fa#m7')
    expect(formatChordName(s, 'fr')).toBe('Fa dièse mineur 7')
    expect(formatChordSymbol(parseChord('Bb')!, { notation: 'fr' })).toBe('Sib')
    expect(formatChordSymbol(parseChord('Am')!, { notation: 'fr' })).toBe('Lam')
  })
  it('produit des identifiants stables', () => {
    expect(chordSlug(parseChord('C#m7')!)).toBe('c-sharp-m7')
    expect(chordSlug(parseChord('Bb/D')!)).toBe('b-flat-major-over-d')
  })
  it('change d’orthographe sans changer l’accord', () => {
    const s = respell(parseChord('C#m')!, 'flat')
    expect(formatChordSymbol(s)).toBe('Dbm')
  })
  it('identifie un accord à partir de ses classes de hauteur', () => {
    expect(identifyChord([0, 4, 7], 0).map((f) => f.id)).toEqual(['major'])
    expect(identifyChord([9, 0, 4], 9).map((f) => f.id)).toEqual(['minor'])
    expect(identifyChord([7, 11, 2, 5], 7).map((f) => f.id)).toContain('7')
  })
  it('chaque formule est valide et appartient à une famille déclarée', () => {
    const families = new Set(CHORD_FAMILIES.map((f) => f.id))
    for (const f of CHORD_FORMULAS) {
      expect(families.has(f.family)).toBe(true)
      expect(() => buildChord({ root: { letter: 'C', accidental: 0 }, formula: f })).not.toThrow()
      for (const opt of f.optional) expect(f.intervals).toContain(opt)
    }
  })
  it('couvre les 17 familles demandées', () => {
    const used = new Set(CHORD_FORMULAS.map((f) => f.family))
    expect(used.size).toBe(17)
  })
})
