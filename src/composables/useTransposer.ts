import { computed, ref, watch, type Ref } from 'vue'
import type { ChordRepository } from '@/services/library/chordRepository'
import type { ChordEntry } from '@/services/library/chordRepository'
import {
  guessKey,
  parseProgression,
  semitonesBetweenKeys,
  transposeKey,
  transposeProgression,
  type TransposedToken,
} from '@/services/theory/transposition'
import type { Key } from '@/services/theory/scales'
import { chordKey } from '@/services/library/serialization'
import { usePreferences } from './usePreferences'

export type TransposeMode = 'semitones' | 'key'

/**
 * État et calculs de l'outil de transposition. Les calculs sont faits par
 * le moteur (services/theory/transposition.ts) ; ce composable relie
 * l'interface, les préférences et la bibliothèque de doigtés.
 */
export function useTransposer(repository: Ref<ChordRepository | null>, initialText = 'Do - Sol - Lam - Fa') {
  const { prefs } = usePreferences()
  const input = ref(initialText)
  const mode = ref<TransposeMode>('semitones')
  const semitones = ref(0)
  /** Tonalité source forcée par l'utilisateur (sinon devinée). */
  const sourceKeyOverride = ref<Key | null>(null)
  const targetKey = ref<Key | null>(null)

  const tokens = computed(() => parseProgression(input.value))
  const symbols = computed(() => tokens.value.flatMap((t) => (t.kind === 'chord' ? [t.symbol] : [])))
  const unknown = computed(() => tokens.value.filter((t) => t.kind === 'unknown').map((t) => t.raw))
  const guessedKey = computed(() => guessKey(symbols.value))
  const sourceKey = computed(() => sourceKeyOverride.value ?? guessedKey.value)

  /** Demi-tons effectifs (saisis, ou déduits des tonalités source/cible). */
  const effectiveSemitones = computed(() => {
    if (mode.value === 'key' && sourceKey.value && targetKey.value) {
      return semitonesBetweenKeys(sourceKey.value, targetKey.value)
    }
    return semitones.value
  })

  /** Tonalité d'arrivée (affichage + orthographe). */
  const resultKey = computed<Key | null>(() => {
    if (mode.value === 'key' && targetKey.value) return targetKey.value
    return sourceKey.value ? transposeKey(sourceKey.value, effectiveSemitones.value) : null
  })

  const result = computed<TransposedToken[]>(() =>
    transposeProgression(tokens.value, {
      semitones: effectiveSemitones.value,
      notation: prefs.notation,
      preference: prefs.accidentals,
      targetKey: prefs.accidentals === 'auto' ? resultKey.value : null,
    }),
  )

  const resultText = computed(() => result.value.map((t) => t.text).join(''))

  /** Positions recherchées dans la bibliothèque pour chaque accord transposé (sans doublon). */
  const entries = computed<ChordEntry[]>(() => {
    const repo = repository.value
    if (!repo) return []
    const seen = new Set<string>()
    const list: ChordEntry[] = []
    for (const t of result.value) {
      if (!t.transposed) continue
      const k = chordKey(t.transposed)
      if (seen.has(k)) continue
      seen.add(k)
      list.push(repo.getEntry(t.transposed))
    }
    return list
  })

  // Quand on change de mode « tonalité », proposer la tonalité de même mode
  watch(sourceKey, (key) => {
    if (key && targetKey.value && targetKey.value.mode !== key.mode) {
      targetKey.value = { ...targetKey.value, mode: key.mode }
    }
  })

  const shift = (delta: number) => {
    const next = semitones.value + delta
    semitones.value = Math.max(-11, Math.min(11, next))
  }

  return {
    input,
    mode,
    semitones,
    sourceKeyOverride,
    targetKey,
    tokens,
    unknown,
    guessedKey,
    sourceKey,
    effectiveSemitones,
    resultKey,
    result,
    resultText,
    entries,
    shift,
  }
}
