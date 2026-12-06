import formulaData from '../../data/chord-formulas.json'
import type { BuiltChord, ChordFamily, ChordFormula, ChordSymbol } from '../../types/chord'
import type { AccidentalPreference, Note, Notation } from '../../types/music'
import { parseInterval, transposeNote } from './intervals'
import { formatNote, mod, normalizeText, parseNoteCandidates, pitchClass, simplify, spellPitchClass } from './notes'

// ---------------------------------------------------------------------------
// Catalogue des formules
// ---------------------------------------------------------------------------

export const CHORD_FAMILIES: readonly ChordFamily[] = formulaData.families as ChordFamily[]
export const CHORD_FORMULAS: readonly ChordFormula[] = (formulaData.formulas as ChordFormula[]).map((f) => ({
  ...f,
  optional: f.optional ?? [],
}))

const FORMULA_BY_ID = new Map(CHORD_FORMULAS.map((f) => [f.id, f]))

/** Index des suffixes, sensible à la casse (M7 ≠ m7). */
const SUFFIX_EXACT = new Map<string, ChordFormula>()
/** Index insensible à la casse, limité aux clés sans collision. */
const SUFFIX_LOWER = new Map<string, ChordFormula | null>()

for (const formula of CHORD_FORMULAS) {
  for (const alias of [formula.suffix, ...formula.aliases]) {
    const key = alias.replace(/\s+/g, '')
    if (SUFFIX_EXACT.has(key) && SUFFIX_EXACT.get(key) !== formula) {
      throw new Error(`Alias d'accord en double : « ${alias} »`)
    }
    SUFFIX_EXACT.set(key, formula)
    const lower = key.toLowerCase()
    const existing = SUFFIX_LOWER.get(lower)
    SUFFIX_LOWER.set(lower, existing === undefined || existing === formula ? formula : null)
  }
}

export function getFormula(id: string): ChordFormula {
  const f = FORMULA_BY_ID.get(id)
  if (!f) throw new Error(`Formule inconnue : ${id}`)
  return f
}

export function findFormula(id: string): ChordFormula | undefined {
  return FORMULA_BY_ID.get(id)
}

// ---------------------------------------------------------------------------
// Vocabulaire français → suffixes
// ---------------------------------------------------------------------------

/**
 * Remplacements appliqués aux suffixes écrits en toutes lettres
 * (« majeur 7 », « mineur septième », « semi-diminué »…). L'ordre compte :
 * les expressions longues d'abord. Le texte est déjà sans accents ni majuscules.
 */
const FRENCH_WORDS: ReadonlyArray<[RegExp, string]> = [
  [/\b(semi|demi)[\s-]*diminue(e)?\b/g, 'm7b5'],
  [/\bseptieme\s+diminuee\b/g, 'dim7'],
  [/\bseptieme\s+majeure\b/g, 'maj7'],
  [/\bpower\s*chord\b|\baccord\s+de\s+puissance\b|\bpuissance\b|\bquinte\s+a\s+vide\b/g, '5'],
  [/\bmineur(e)?\b/g, 'm'],
  [/\bmajeur(e)?\b/g, 'maj'],
  [/\bseptieme\b|\bsept\b/g, '7'],
  [/\bsixte\b|\bsixieme\b/g, '6'],
  [/\bneuvieme\b|\bneuf\b/g, '9'],
  [/\bonzieme\b|\bonze\b/g, '11'],
  [/\btreizieme\b|\btreize\b/g, '13'],
  [/\bdiminue(e)?\b/g, 'dim'],
  [/\baugmente(e)?\b/g, 'aug'],
  [/\bsuspendu(e)?\s*(\d)\b/g, 'sus$2'],
  [/\bsus\s+(\d)\b/g, 'sus$1'],
  [/\bajout(e)?\s*9\b/g, 'add9'],
]

const FRENCH_TRIGGER = /(mineur|majeur|septieme|sept\b|sixte|sixieme|neuvieme|onzieme|treizieme|diminue|augmente|suspendu|puissance|power|ajout)/

/**
 * Corrige les combinaisons issues du vocabulaire français :
 * « maj » seul = majeur, « maj » + chiffre = majeur 7/9/13, « m » + « maj7 » = mineur majeur 7.
 */
function frenchToSuffix(text: string): string {
  let s = normalizeText(text).toLowerCase().trim()
  for (const [pattern, replacement] of FRENCH_WORDS) s = s.replace(pattern, replacement)
  s = s.replace(/\s+/g, '')
  // « maj7m » / « mmaj7 » → mineur majeur 7
  if (/^mmaj7$|^maj7m$/.test(s)) return 'mMaj7'
  // « 7maj » (« septième majeur ») → maj7
  if (s === '7maj') return 'maj7'
  // « m7maj » → mineur majeur 7 (« mineur septième majeure »)
  if (s === 'm7maj') return 'mMaj7'
  return s
}

/** Résout un suffixe (international ou français) vers une formule. */
export function resolveSuffix(raw: string): ChordFormula | null {
  const cleaned = normalizeText(raw).trim()
  const compact = cleaned.replace(/\s+/g, '')
  const exact = SUFFIX_EXACT.get(compact)
  if (exact) return exact
  const lower = SUFFIX_LOWER.get(compact.toLowerCase())
  if (lower) return lower
  if (FRENCH_TRIGGER.test(cleaned.toLowerCase())) {
    const fr = frenchToSuffix(cleaned)
    return SUFFIX_EXACT.get(fr) ?? SUFFIX_LOWER.get(fr.toLowerCase()) ?? null
  }
  return null
}

// ---------------------------------------------------------------------------
// Analyse d'un symbole d'accord
// ---------------------------------------------------------------------------

export class ChordParseError extends Error {
  constructor(public readonly input: string) {
    super(`Accord non reconnu : « ${input} »`)
    this.name = 'ChordParseError'
  }
}

/**
 * Analyse un symbole d'accord en notation française ou internationale.
 * Exemples acceptés : « C », « Do majeur », « Cmaj7 », « Do majeur 7 »,
 * « Ré mineur », « Dm », « F#m7 », « Fa dièse mineur 7 », « Sib », « Bb »,
 * « Lam », « C/E », « Do/Mi », « C6/9 », « Fadd9 ».
 * Renvoie `null` si le texte n'est pas un accord.
 */
export function parseChord(input: string): ChordSymbol | null {
  const text = input.trim()
  if (!text) return null

  for (const candidate of parseNoteCandidates(text)) {
    let rest = candidate.rest
    let bass: Note | undefined

    // Basse : la partie après le dernier « / », si c'est une note (« 6/9 » n'en est pas une).
    const slash = rest.lastIndexOf('/')
    if (slash >= 0) {
      const after = rest.slice(slash + 1).trim()
      const bassNote = parseBassNote(after)
      if (bassNote) {
        bass = bassNote
        rest = rest.slice(0, slash)
      }
    }

    const formula = resolveSuffix(rest)
    if (formula) {
      const symbol: ChordSymbol = { root: candidate.note, formula }
      if (bass && pitchClass(bass) !== pitchClass(candidate.note)) symbol.bass = bass
      return symbol
    }
  }
  return null
}

function parseBassNote(text: string): Note | null {
  for (const c of parseNoteCandidates(text)) {
    if (c.rest.trim() === '') return c.note
  }
  return null
}

/** Comme `parseChord`, mais lève une erreur explicite. */
export function parseChordStrict(input: string): ChordSymbol {
  const result = parseChord(input)
  if (!result) throw new ChordParseError(input)
  return result
}

// ---------------------------------------------------------------------------
// Construction
// ---------------------------------------------------------------------------

/** Calcule les notes d'un accord à partir de sa fondamentale et de sa formule. */
export function buildChord(symbol: ChordSymbol): BuiltChord {
  const intervals = symbol.formula.intervals.map(parseInterval)
  const notes = intervals.map((iv) => transposeNote(symbol.root, iv))
  const pitchClasses = notes.map(pitchClass)
  const optional = new Set(symbol.formula.optional)
  const requiredPitchClasses = intervals.filter((iv) => !optional.has(iv.token)).map((iv) => mod(pitchClass(symbol.root) + iv.semitones, 12))
  const rootPitchClass = pitchClass(symbol.root)
  return {
    symbol,
    notes,
    intervals,
    pitchClasses,
    requiredPitchClasses: [...new Set(requiredPitchClasses)],
    rootPitchClass,
    bassPitchClass: symbol.bass ? pitchClass(symbol.bass) : rootPitchClass,
  }
}

/** Raccourci : construit un accord directement depuis son nom. */
export function chordFromName(input: string): BuiltChord {
  return buildChord(parseChordStrict(input))
}

// ---------------------------------------------------------------------------
// Formatage
// ---------------------------------------------------------------------------

export interface ChordFormatOptions {
  notation?: Notation
  unicode?: boolean
}

/** Symbole court : « F#m7 », « Fa#m7 », « Sib », « C/E », « Do/Mi ». */
export function formatChordSymbol(symbol: ChordSymbol, options: ChordFormatOptions = {}): string {
  const { notation = 'en', unicode = false } = options
  const root = formatNote(symbol.root, { notation, unicode })
  const bass = symbol.bass ? `/${formatNote(symbol.bass, { notation, unicode })}` : ''
  return `${root}${symbol.formula.suffix}${bass}`
}

/** Nom long : « Fa dièse mineur 7 », « C# minor seventh ». */
export function formatChordName(symbol: ChordSymbol, notation: Notation = 'fr'): string {
  const root = formatNote(symbol.root, { notation, long: true })
  const quality = notation === 'fr' ? symbol.formula.nameFr : symbol.formula.nameEn
  const bass = symbol.bass
    ? notation === 'fr'
      ? ` (basse ${formatNote(symbol.bass, { notation, long: true })})`
      : ` over ${formatNote(symbol.bass, { notation })}`
    : ''
  return `${root} ${quality}${bass}`
}

/** Identifiant stable pour les URL et le stockage : « c-sharp-m7 », « b-flat-maj7-over-d ». */
export function chordSlug(symbol: ChordSymbol): string {
  const noteSlug = (n: Note) => {
    const acc = n.accidental === 0 ? '' : n.accidental > 0 ? '-sharp'.repeat(n.accidental) : '-flat'.repeat(-n.accidental)
    return n.letter.toLowerCase() + acc
  }
  const formulaSlug = symbol.formula.id
    .replace(/#/g, 's')
    .replace(/\//g, '-')
    .replace(/[^a-zA-Z0-9-]/g, '')
    .toLowerCase()
  return `${noteSlug(symbol.root)}-${formulaSlug}${symbol.bass ? `-over-${noteSlug(symbol.bass)}` : ''}`
}

/** Change l'orthographe de la fondamentale (Do# ↔ Réb) sans changer l'accord. */
export function respell(symbol: ChordSymbol, preference: AccidentalPreference): ChordSymbol {
  const fix = (n: Note): Note => (preference === 'auto' ? simplify(n) : spellPitchClass(pitchClass(n), preference))
  const result: ChordSymbol = { ...symbol, root: fix(symbol.root) }
  if (symbol.bass) result.bass = fix(symbol.bass)
  else delete result.bass
  return result
}

// ---------------------------------------------------------------------------
// Identification (notes → accord)
// ---------------------------------------------------------------------------

/** Ensemble des classes de hauteur relatives (0–11) d'une formule. */
export function formulaPitchSet(formula: ChordFormula): number[] {
  return [...new Set(formula.intervals.map((t) => mod(parseInterval(t).semitones, 12)))].sort((a, b) => a - b)
}

/**
 * Identifie les formules correspondant exactement à un ensemble de classes de
 * hauteur, pour une fondamentale donnée. Utilisé pour nommer les accords
 * diatoniques d'une gamme et vérifier les positions importées.
 */
export function identifyChord(pitchClasses: Iterable<number>, rootPc: number): ChordFormula[] {
  const relative = [...new Set([...pitchClasses].map((pc) => mod(pc - rootPc, 12)))].sort((a, b) => a - b)
  const key = relative.join(',')
  return CHORD_FORMULAS.filter((f) => formulaPitchSet(f).join(',') === key)
}

/** Accords « similaires » : même fondamentale, famille voisine ou notes communes. */
export function similarFormulas(formula: ChordFormula, limit = 6): ChordFormula[] {
  const base = new Set(formulaPitchSet(formula))
  return CHORD_FORMULAS.filter((f) => f.id !== formula.id)
    .map((f) => {
      const set = formulaPitchSet(f)
      const common = set.filter((pc) => base.has(pc)).length
      const score = common / Math.max(set.length, base.size) + (f.family === formula.family ? 0.3 : 0)
      return { f, score }
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.f)
}
