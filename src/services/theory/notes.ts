import type { AccidentalPreference, Letter, Note, Notation, PitchClass } from '../../types/music'

export const LETTERS: readonly Letter[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B']

/** Classe de hauteur des notes naturelles. */
export const LETTER_PC: Readonly<Record<Letter, PitchClass>> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
}

/** Noms français des notes naturelles (solfège fixe). */
export const FRENCH_NAMES: Readonly<Record<Letter, string>> = {
  C: 'Do',
  D: 'Ré',
  E: 'Mi',
  F: 'Fa',
  G: 'Sol',
  A: 'La',
  B: 'Si',
}

/** Modulo positif (JS renvoie un reste négatif pour les nombres négatifs). */
export function mod(n: number, m: number): number {
  return ((n % m) + m) % m
}

export function pitchClass(note: Note): PitchClass {
  return mod(LETTER_PC[note.letter] + note.accidental, 12)
}

export function noteEquals(a: Note, b: Note): boolean {
  return a.letter === b.letter && a.accidental === b.accidental
}

export function isEnharmonic(a: Note, b: Note): boolean {
  return pitchClass(a) === pitchClass(b)
}

/** Lettre située `steps` degrés diatoniques au-dessus de `letter`. */
export function letterAt(letter: Letter, steps: number): Letter {
  const idx = LETTERS.indexOf(letter)
  return LETTERS[mod(idx + steps, 7)] as Letter
}

/**
 * Altération nécessaire pour que `letter` sonne la classe de hauteur `pc`.
 * Résultat dans l'intervalle [-6, 5] ; au-delà de ±2, l'orthographe n'est
 * pas réaliste et l'appelant doit choisir une autre lettre.
 */
export function accidentalFor(letter: Letter, pc: PitchClass): number {
  return mod(pc - LETTER_PC[letter] + 6, 12) - 6
}

/** Orthographes « usuelles » des touches noires, sans contexte de tonalité. */
const COMMON_SPELLING: Readonly<Record<number, Note>> = {
  1: { letter: 'C', accidental: 1 }, // C#
  3: { letter: 'E', accidental: -1 }, // Eb
  6: { letter: 'F', accidental: 1 }, // F#
  8: { letter: 'A', accidental: -1 }, // Ab
  10: { letter: 'B', accidental: -1 }, // Bb
}

const NATURAL_BY_PC: Readonly<Record<number, Letter>> = {
  0: 'C',
  2: 'D',
  4: 'E',
  5: 'F',
  7: 'G',
  9: 'A',
  11: 'B',
}

/**
 * Orthographie une classe de hauteur selon une préférence.
 * Les notes naturelles restent toujours naturelles (on n'écrit jamais Mi# pour Fa
 * sans contexte).
 */
export function spellPitchClass(pc: PitchClass, preference: AccidentalPreference = 'auto'): Note {
  const p = mod(pc, 12)
  const natural = NATURAL_BY_PC[p]
  if (natural) return { letter: natural, accidental: 0 }
  if (preference === 'sharp') {
    return { letter: NATURAL_BY_PC[p - 1] as Letter, accidental: 1 }
  }
  if (preference === 'flat') {
    return { letter: NATURAL_BY_PC[mod(p + 1, 12)] as Letter, accidental: -1 }
  }
  return { ...(COMMON_SPELLING[p] as Note) }
}

/** Toutes les orthographes possibles d'une note (altérations de -2 à +2). */
export function enharmonics(note: Note): Note[] {
  const pc = pitchClass(note)
  const result: Note[] = []
  for (const letter of LETTERS) {
    const acc = accidentalFor(letter, pc)
    if (Math.abs(acc) <= 2) result.push({ letter, accidental: acc })
  }
  return result
}

/** Version simplifiée d'une note (Mi# → Fa, Dob → Si, Sib reste Sib). */
export function simplify(note: Note, preference: AccidentalPreference = 'auto'): Note {
  if (Math.abs(note.accidental) <= 1 && !isAwkward(note)) return note
  return spellPitchClass(pitchClass(note), preference === 'auto' ? (note.accidental > 0 ? 'sharp' : 'flat') : preference)
}

/** Mi#, Si#, Fab, Dob : orthographes correctes en théorie mais rares en grille d'accords. */
export function isAwkward(note: Note): boolean {
  return (
    Math.abs(note.accidental) >= 2 ||
    (note.accidental === 1 && (note.letter === 'E' || note.letter === 'B')) ||
    (note.accidental === -1 && (note.letter === 'F' || note.letter === 'C'))
  )
}

export interface FormatOptions {
  notation?: Notation
  /** Utiliser ♯ et ♭ au lieu de # et b. */
  unicode?: boolean
  /** Forme longue française : « Fa dièse » au lieu de « Fa# ». */
  long?: boolean
}

export function formatAccidental(accidental: number, unicode = false): string {
  if (accidental === 0) return ''
  const sharp = unicode ? '♯' : '#'
  const flat = unicode ? '♭' : 'b'
  if (accidental === 2) return unicode ? '𝄪' : '##'
  if (accidental === -2) return unicode ? '𝄫' : 'bb'
  return accidental > 0 ? sharp.repeat(accidental) : flat.repeat(-accidental)
}

export function formatNote(note: Note, options: FormatOptions = {}): string {
  const { notation = 'en', unicode = false, long = false } = options
  if (notation === 'fr') {
    const base = FRENCH_NAMES[note.letter]
    if (long && note.accidental !== 0) {
      const word = note.accidental > 0 ? 'dièse' : 'bémol'
      const prefix = Math.abs(note.accidental) === 2 ? 'double ' : ''
      return `${base} ${prefix}${word}`
    }
    return base + formatAccidental(note.accidental, unicode)
  }
  return note.letter + formatAccidental(note.accidental, unicode)
}

// ---------------------------------------------------------------------------
// Analyse (parsing) d'un nom de note en notation française ou internationale.
// ---------------------------------------------------------------------------

/** Supprime les accents et normalise les symboles d'altération Unicode. */
export function normalizeText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/♯/g, '#')
    .replace(/♭/g, 'b')
    .replace(/𝄪/g, '##')
    .replace(/𝄫/g, 'bb')
    .replace(/[−–—]/g, '-')
}

const FRENCH_ROOTS: ReadonlyArray<[string, Letter]> = [
  ['sol', 'G'],
  ['do', 'C'],
  ['re', 'D'],
  ['mi', 'E'],
  ['fa', 'F'],
  ['la', 'A'],
  ['si', 'B'],
]

export interface ParsedNote {
  note: Note
  /** Texte restant après la note (qualité d'accord, basse…). */
  rest: string
  notation: Notation
}

/** Analyse les altérations en tête de `text`. */
function parseAccidentals(text: string, notation: Notation): { accidental: number; length: number } {
  // Formes verbales françaises : « dièse », « diese », « bémol » (accents déjà retirés)
  const verbal = /^\s*(double\s+)?(diese|bemol)(?![a-z])/i.exec(text)
  if (verbal) {
    const sign = verbal[2]!.toLowerCase() === 'diese' ? 1 : -1
    return { accidental: sign * (verbal[1] ? 2 : 1), length: verbal[0].length }
  }
  const symbolic = /^(##|#|x|bb|b)/.exec(text)
  if (!symbolic) return { accidental: 0, length: 0 }
  const s = symbolic[1]!
  // « x » (double dièse) n'est accepté qu'en notation internationale, et jamais
  // devant une lettre (évite de confondre avec un éventuel mot).
  if (s === 'x' && (notation !== 'en' || /^x[a-z]/i.test(text))) return { accidental: 0, length: 0 }
  // « bb » suivi de « 5 »/« 7 »… est ambigu (Cbb7 ?). On ne prend un double bémol
  // que s'il n'est pas suivi d'un chiffre (bb7 = septième diminuée dans un suffixe).
  if (s === 'bb' && /^bb\d/.test(text)) return { accidental: -1, length: 1 }
  const map: Record<string, number> = { '##': 2, '#': 1, x: 2, bb: -2, b: -1 }
  return { accidental: map[s] ?? 0, length: s.length }
}

/**
 * Renvoie toutes les interprétations possibles du début de `input` comme une
 * note. Plusieurs lectures sont possibles : « Fadd9 » peut commencer par « Fa »
 * (français) ou « F » (international) ; c'est l'analyseur d'accords qui choisira
 * celle dont le suffixe est valide.
 */
export function parseNoteCandidates(input: string): ParsedNote[] {
  const text = normalizeText(input).trimStart()
  const candidates: ParsedNote[] = []

  // 1. Notation française (insensible à la casse).
  const lower = text.toLowerCase()
  for (const [name, letter] of FRENCH_ROOTS) {
    if (lower.startsWith(name)) {
      const after = text.slice(name.length)
      const acc = parseAccidentals(after, 'fr')
      candidates.push({
        note: { letter, accidental: acc.accidental },
        rest: after.slice(acc.length),
        notation: 'fr',
      })
      break
    }
  }

  // 2. Notation internationale : une lettre A–G (la minuscule est tolérée pour
  //    la saisie rapide : « am », « f#m7 » ; la lecture française reste prioritaire).
  const first = text.charAt(0)
  if (/^[A-Ga-g]$/.test(first)) {
    const letter = first.toUpperCase() as Letter
    const after = text.slice(1)
    const acc = parseAccidentals(after, 'en')
    candidates.push({
      note: { letter, accidental: acc.accidental },
      rest: after.slice(acc.length),
      notation: 'en',
    })
    // Lecture alternative sans altération « b » (ex. « Cb5 » → C + « b5 » ?).
    // On ne l'ajoute pas : « Cb5 » est lu comme Dob5, conformément à l'usage.
  }
  return candidates
}

/** Analyse une note isolée (ex. « Fa# », « Sib », « Eb », « Ré bémol »). */
export function parseNote(input: string): Note | null {
  for (const c of parseNoteCandidates(input)) {
    if (c.rest.trim() === '') return c.note
  }
  return null
}
