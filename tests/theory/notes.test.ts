import { describe, expect, it } from 'vitest'
import {
  enharmonics,
  formatNote,
  isEnharmonic,
  parseNote,
  pitchClass,
  spellPitchClass,
} from '../../src/services/theory/notes'
import { intervalBetween, intervalNameFr, parseInterval, transposeNote } from '../../src/services/theory/intervals'

const n = (s: string) => {
  const note = parseNote(s)
  if (!note) throw new Error(`note invalide dans le test : ${s}`)
  return note
}

describe('conversion notation française ↔ internationale', () => {
  const pairs: Array<[string, string]> = [
    ['Do', 'C'],
    ['Ré', 'D'],
    ['Re', 'D'],
    ['Mi', 'E'],
    ['Fa', 'F'],
    ['Sol', 'G'],
    ['La', 'A'],
    ['Si', 'B'],
    ['Sib', 'Bb'],
    ['Fa#', 'F#'],
    ['Do dièse', 'C#'],
    ['Mi bémol', 'Eb'],
    ['Ré♭', 'Db'],
    ['sol#', 'G#'],
  ]
  it.each(pairs)('%s = %s', (fr, en) => {
    expect(parseNote(fr)).toEqual(parseNote(en))
    expect(formatNote(n(fr), { notation: 'en' })).toBe(en)
  })

  it('formate en français court et long', () => {
    expect(formatNote(n('F#'), { notation: 'fr' })).toBe('Fa#')
    expect(formatNote(n('Bb'), { notation: 'fr' })).toBe('Sib')
    expect(formatNote(n('F#'), { notation: 'fr', long: true })).toBe('Fa dièse')
    expect(formatNote(n('Eb'), { notation: 'fr', long: true })).toBe('Mi bémol')
    expect(formatNote(n('Bb'), { notation: 'en', unicode: true })).toBe('B♭')
  })

  it('rejette les noms invalides', () => {
    expect(parseNote('H')).toBeNull()
    expect(parseNote('Dox')).toBeNull()
    expect(parseNote('')).toBeNull()
  })
})

describe('classes de hauteur et enharmonie', () => {
  it('calcule les classes de hauteur', () => {
    expect(pitchClass(n('C'))).toBe(0)
    expect(pitchClass(n('B#'))).toBe(0)
    expect(pitchClass(n('Cb'))).toBe(11)
    expect(pitchClass(n('F##'))).toBe(7)
  })

  it('reconnaît les équivalences enharmoniques', () => {
    expect(isEnharmonic(n('C#'), n('Db'))).toBe(true)
    expect(isEnharmonic(n('Fa#'), n('Solb'))).toBe(true)
    expect(isEnharmonic(n('E#'), n('F'))).toBe(true)
    expect(isEnharmonic(n('C'), n('C#'))).toBe(false)
    const names = enharmonics(n('C#')).map((x) => formatNote(x))
    expect(names).toContain('C#')
    expect(names).toContain('Db')
    expect(names).toContain('B##')
  })

  it('orthographie selon la préférence', () => {
    expect(formatNote(spellPitchClass(1, 'sharp'))).toBe('C#')
    expect(formatNote(spellPitchClass(1, 'flat'))).toBe('Db')
    expect(formatNote(spellPitchClass(10, 'auto'))).toBe('Bb')
    expect(formatNote(spellPitchClass(6, 'auto'))).toBe('F#')
    expect(formatNote(spellPitchClass(4, 'flat'))).toBe('E')
  })
})

describe('intervalles', () => {
  it('analyse les jetons de formule', () => {
    expect(parseInterval('b3').semitones).toBe(3)
    expect(parseInterval('5').semitones).toBe(7)
    expect(parseInterval('b7').semitones).toBe(10)
    expect(parseInterval('bb7').semitones).toBe(9)
    expect(parseInterval('9').semitones).toBe(14)
    expect(parseInterval('#11').semitones).toBe(18)
    expect(parseInterval('13').semitones).toBe(21)
    expect(() => parseInterval('x3')).toThrow()
  })

  it('orthographie correctement par degré (lettres)', () => {
    expect(formatNote(transposeNote(n('F#'), parseInterval('b3')))).toBe('A')
    expect(formatNote(transposeNote(n('Bb'), parseInterval('3')))).toBe('D')
    expect(formatNote(transposeNote(n('Eb'), parseInterval('b7')))).toBe('Db')
    expect(formatNote(transposeNote(n('G#'), parseInterval('3')))).toBe('B#')
    expect(formatNote(transposeNote(n('C'), parseInterval('bb7')))).toBe('Bbb')
  })

  it('calcule l’intervalle entre deux notes', () => {
    expect(intervalBetween(n('C'), n('Eb')).token).toBe('b3')
    expect(intervalBetween(n('C'), n('D#')).token).toBe('#2')
    expect(intervalBetween(n('C'), n('G')).token).toBe('5')
    expect(intervalBetween(n('E'), n('C')).token).toBe('b6')
    expect(intervalNameFr(parseInterval('b3'))).toBe('tierce mineure')
    expect(intervalNameFr(parseInterval('5'))).toBe('quinte juste')
    expect(intervalNameFr(parseInterval('b5'))).toBe('quinte diminuée')
    expect(intervalNameFr(parseInterval('#4'))).toBe('quarte augmentée')
  })
})
