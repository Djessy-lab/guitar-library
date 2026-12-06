import { reactive, watch } from 'vue'
import type { AccidentalPreference, Notation, Note } from '@/types/music'
import type { ChordSymbol } from '@/types/chord'
import { formatChordName, formatChordSymbol } from '@/services/theory/chords'
import { formatNote } from '@/services/theory/notes'
import { isRecord, readJson, writeJson } from '@/utils/storage'

export interface Preferences {
  notation: Notation
  accidentals: AccidentalPreference
  /** Afficher les noms de notes sur les diagrammes. */
  showNotes: boolean
}

const DEFAULTS: Preferences = { notation: 'fr', accidentals: 'auto', showNotes: true }
const KEY = 'preferences:v1'

function isPreferences(v: unknown): v is Preferences {
  return (
    isRecord(v) &&
    (v.notation === 'fr' || v.notation === 'en') &&
    (v.accidentals === 'auto' || v.accidentals === 'sharp' || v.accidentals === 'flat') &&
    typeof v.showNotes === 'boolean'
  )
}

// État partagé (singleton) : une seule source de vérité pour toute l'application.
const state = reactive<Preferences>({ ...DEFAULTS, ...readJson<Preferences>(KEY, DEFAULTS, isPreferences) })
watch(state, (value) => writeJson(KEY, value), { deep: true })

export function usePreferences() {
  const chord = (symbol: ChordSymbol) => formatChordSymbol(symbol, { notation: state.notation })
  const chordAlt = (symbol: ChordSymbol) => formatChordSymbol(symbol, { notation: state.notation === 'fr' ? 'en' : 'fr' })
  const chordName = (symbol: ChordSymbol) => formatChordName(symbol, state.notation)
  const note = (n: Note) => formatNote(n, { notation: state.notation })
  return { prefs: state, formatChord: chord, formatChordAlt: chordAlt, formatChordName: chordName, formatNote: note }
}
