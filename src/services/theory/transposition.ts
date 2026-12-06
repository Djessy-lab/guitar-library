import type { ChordSymbol } from '../../types/chord'
import type { AccidentalPreference, Note, Notation } from '../../types/music'
import { formatChordSymbol, parseChord } from './chords'
import { accidentalFor, isAwkward, mod, pitchClass, spellPitchClass } from './notes'
import { type Key, keyScale, keySignature } from './scales'

/**
 * Transposition d'accords et de progressions.
 *
 * Principe : on ne modifie jamais le texte de l'accord. On l'analyse
 * (fondamentale + formule + basse), on déplace les classes de hauteur, puis on
 * choisit une orthographe adaptée (tonalité cible, préférence dièse/bémol).
 * La qualité de l'accord (formule) est conservée telle quelle.
 */

export interface SpellingContext {
  preference: AccidentalPreference
  /** Tonalité cible : si fournie, les notes de la gamme utilisent son orthographe. */
  targetKey?: Key | null
}

/** Orthographie une classe de hauteur dans un contexte de tonalité. */
export function spellInContext(pc: number, ctx: SpellingContext): Note {
  if (ctx.preference === 'sharp' || ctx.preference === 'flat') {
    return spellPitchClass(pc, ctx.preference)
  }
  if (ctx.targetKey) {
    const scale = keyScale(ctx.targetKey)
    const inScale = scale.notes.find((n) => pitchClass(n) === mod(pc, 12))
    if (inScale && !isAwkward(inScale)) return inScale
    // Hors gamme : on suit le « sens » de l'armure (bémols ou dièses).
    const flats = scale.notes.some((n) => n.accidental < 0)
    return spellPitchClass(pc, flats ? 'flat' : scale.notes.some((n) => n.accidental > 0) ? 'sharp' : 'auto')
  }
  return spellPitchClass(pc, 'auto')
}

/** Transpose un accord de `semitones` demi-tons (positif ou négatif). */
export function transposeChord(symbol: ChordSymbol, semitones: number, ctx: SpellingContext = { preference: 'auto' }): ChordSymbol {
  const root = spellInContext(pitchClass(symbol.root) + semitones, ctx)
  const result: ChordSymbol = { root, formula: symbol.formula }
  if (symbol.bass) result.bass = spellInContext(pitchClass(symbol.bass) + semitones, ctx)
  return result
}

// ---------------------------------------------------------------------------
// Progressions
// ---------------------------------------------------------------------------

export type ProgressionToken =
  | { kind: 'chord'; raw: string; symbol: ChordSymbol }
  | { kind: 'separator'; raw: string }
  | { kind: 'unknown'; raw: string }

/**
 * Découpe une progression saisie librement.
 * Séparateurs acceptés : espaces, « - », « – », « | », « , », « ; », retours à la ligne.
 * Attention : « - » est aussi un alias de « mineur » (C-7) ; on ne coupe donc
 * que sur un tiret entouré d'espaces ou en début/fin de saisie.
 * Les noms français en plusieurs mots (« Do majeur 7 ») sont regroupés.
 */
export function parseProgression(input: string): ProgressionToken[] {
  const tokens: ProgressionToken[] = []
  // Découpe en segments en conservant les séparateurs
  const parts = input.split(/(\s+-\s+|\s*[|,;\n]\s*|\s+[–—]\s+)/)
  for (const part of parts) {
    if (part === '') continue
    if (/^(\s+-\s+|\s*[|,;\n]\s*|\s+[–—]\s+)$/.test(part)) {
      tokens.push({ kind: 'separator', raw: part })
      continue
    }
    tokens.push(...parseSegment(part))
  }
  return tokens
}

/**
 * Un segment sans séparateur explicite peut contenir plusieurs accords
 * séparés par des espaces (« C G Am F ») ou un seul accord en toutes lettres
 * (« Fa dièse mineur 7 »). On choisit, de gauche à droite, le plus long
 * groupe de mots reconnu comme un accord.
 */
function parseSegment(segment: string): ProgressionToken[] {
  const tokens: ProgressionToken[] = []
  const leading = /^\s*/.exec(segment)![0]
  const trailing = /\s*$/.exec(segment)![0]
  if (leading) tokens.push({ kind: 'separator', raw: leading })
  const words = segment.trim().split(/(\s+)/) // garde les espaces aux indices impairs
  let i = 0
  while (i < words.length) {
    let matched = false
    for (let j = words.length - 1; j >= i; j -= 2) {
      const raw = words.slice(i, j + 1).join('')
      const symbol = parseChord(raw)
      if (symbol) {
        tokens.push({ kind: 'chord', raw, symbol })
        if (j + 1 < words.length) tokens.push({ kind: 'separator', raw: words[j + 1]! })
        i = j + 2
        matched = true
        break
      }
    }
    if (!matched) {
      const raw = words[i]!
      // « Do-Sol-Lam-Fa » : tirets collés, acceptés si chaque morceau est un accord
      const pieces = raw.split('-')
      const symbols = pieces.length > 1 ? pieces.map((p) => parseChord(p)) : []
      if (symbols.length > 1 && symbols.every((s) => s !== null)) {
        pieces.forEach((p, k) => {
          tokens.push({ kind: 'chord', raw: p, symbol: symbols[k]! })
          if (k < pieces.length - 1) tokens.push({ kind: 'separator', raw: '-' })
        })
      } else if (raw) tokens.push({ kind: 'unknown', raw })
      if (i + 1 < words.length) tokens.push({ kind: 'separator', raw: words[i + 1]! })
      i += 2
    }
  }
  if (trailing && segment.trim()) tokens.push({ kind: 'separator', raw: trailing })
  return tokens
}

export interface TransposeOptions {
  semitones: number
  notation: Notation
  preference: AccidentalPreference
  targetKey?: Key | null
  unicode?: boolean
}

export interface TransposedToken {
  kind: ProgressionToken['kind']
  raw: string
  original?: ChordSymbol
  transposed?: ChordSymbol
  /** Texte affiché (accord transposé formaté, ou séparateur inchangé). */
  text: string
}

/** Transpose une progression complète en conservant sa structure (séparateurs, mesures). */
export function transposeProgression(tokens: ProgressionToken[], options: TransposeOptions): TransposedToken[] {
  let targetKey = options.targetKey ?? null
  // En mode automatique sans tonalité cible, on devine la tonalité d'origine et
  // l'on orthographie selon la tonalité d'arrivée (Do → Si majeur : Fa#, Sol#m…).
  if (!targetKey && options.preference === 'auto') {
    const source = guessKey(tokens.flatMap((t) => (t.kind === 'chord' ? [t.symbol] : [])))
    if (source) targetKey = transposeKey(source, options.semitones)
  }
  const ctx: SpellingContext = { preference: options.preference, targetKey }
  return tokens.map((t) => {
    if (t.kind !== 'chord') return { kind: t.kind, raw: t.raw, text: t.raw }
    const transposed = transposeChord(t.symbol, options.semitones, ctx)
    return {
      kind: 'chord',
      raw: t.raw,
      original: t.symbol,
      transposed,
      text: formatChordSymbol(transposed, { notation: options.notation, unicode: options.unicode ?? false }),
    }
  })
}

/** Transposition « texte → texte », pratique pour les tests et le partage. */
export function transposeText(input: string, options: TransposeOptions, separator?: string): string {
  const result = transposeProgression(parseProgression(input), options)
  if (separator !== undefined) {
    return result
      .filter((t) => t.kind !== 'separator')
      .map((t) => t.text)
      .join(separator)
  }
  return result.map((t) => t.text).join('')
}

// ---------------------------------------------------------------------------
// Tonalités source / destination
// ---------------------------------------------------------------------------

/**
 * Devine la tonalité d'une progression : on teste les 24 tonalités et l'on
 * retient celle qui contient le plus de fondamentales de la progression,
 * en favorisant la tonalité dont la tonique est le premier ou le dernier accord.
 */
export function guessKey(symbols: ChordSymbol[]): Key | null {
  if (symbols.length === 0) return null
  const first = symbols[0]!
  const last = symbols[symbols.length - 1]!
  let best: { key: Key; score: number } | null = null
  const candidates: Key[] = []
  for (let pc = 0; pc < 12; pc++) {
    candidates.push({ tonic: spellPitchClass(pc, 'auto'), mode: 'major' })
    candidates.push({ tonic: spellPitchClass(pc, 'auto'), mode: 'minor' })
  }
  for (const key of candidates) {
    const scalePcs = new Set(keyScale(key).pitchClasses)
    let score = 0
    for (const s of symbols) {
      if (scalePcs.has(pitchClass(s.root))) score += 1
      const isMinor = s.formula.intervals.includes('b3')
      const tonicPc = pitchClass(key.tonic)
      if (pitchClass(s.root) === tonicPc && isMinor === (key.mode === 'minor')) score += 0.5
    }
    const tonicPc = pitchClass(key.tonic)
    const matchesMode = (s: ChordSymbol) => s.formula.intervals.includes('b3') === (key.mode === 'minor')
    if (pitchClass(first.root) === tonicPc && matchesMode(first)) score += 1
    if (pitchClass(last.root) === tonicPc && matchesMode(last)) score += 0.75
    if (!best || score > best.score) best = { key, score }
  }
  if (!best) return null
  // Orthographe de la tonique telle qu'écrite dans la progression si possible
  const written = symbols.find((s) => pitchClass(s.root) === pitchClass(best!.key.tonic))
  return written ? { ...best.key, tonic: written.root } : best.key
}

/**
 * Nombre de demi-tons pour aller d'une tonalité à une autre.
 * Choisit le déplacement le plus court (de -5 à +6).
 */
export function semitonesBetweenKeys(from: Key, to: Key): number {
  // Si les modes diffèrent, on aligne les toniques relatives : Do majeur → Mi mineur
  // revient à transposer vers Sol majeur (relative de Mi mineur).
  let target = pitchClass(to.tonic)
  if (from.mode !== to.mode) target += to.mode === 'minor' ? 3 : -3
  const diff = mod(target - pitchClass(from.tonic), 12)
  return diff > 6 ? diff - 12 : diff
}

/**
 * Orthographe la plus simple d'une tonique (armure la plus courte) :
 * Réb majeur plutôt que Do# majeur, Mib mineur plutôt que Ré# mineur.
 * En cas d'égalité (Fa#/Solb, Ré#m/Mibm), dièses en majeur, bémols en mineur.
 */
export function simplestKey(pc: number, mode: Key['mode']): Key {
  const sharp: Key = { tonic: spellPitchClass(pc, 'sharp'), mode }
  const flat: Key = { tonic: spellPitchClass(pc, 'flat'), mode }
  const a = Math.abs(keySignature(sharp).count)
  const b = Math.abs(keySignature(flat).count)
  if (a !== b) return a < b ? sharp : flat
  return mode === 'major' ? sharp : flat
}

/** Transpose une tonalité en choisissant l'orthographe de tonique la plus simple. */
export function transposeKey(key: Key, semitones: number): Key {
  return simplestKey(pitchClass(key.tonic) + semitones, key.mode)
}

/** Normalise un nombre de demi-tons dans [-11, 11] tout en gardant le signe demandé. */
export function clampSemitones(n: number): number {
  return Math.max(-11, Math.min(11, Math.trunc(n)))
}

/** Utilitaire exposé pour l'UI : la lettre la plus naturelle pour une hauteur donnée. */
export function preferredLetter(pc: number, preference: AccidentalPreference): Note {
  const n = spellPitchClass(pc, preference)
  return { letter: n.letter, accidental: accidentalFor(n.letter, pc) }
}
