import { computed, reactive, watch } from 'vue'
import type { Frets } from '@/types/chord'
import { isRecord, onExternalChange, readJson, writeJson } from '@/utils/storage'

/**
 * Favoris stockés localement (localStorage). Les accords sont enregistrés par
 * leur symbole international (« F#m7 »), relu ensuite par le moteur : les
 * favoris restent valides même si la bibliothèque évolue.
 */

export interface FavoritePosition {
  chord: string
  frets: Frets
  addedAt: number
}

export interface FavoriteScale {
  tonic: string
  scaleId: string
  addedAt: number
}

export interface FavoriteProgression {
  id: string
  name: string
  text: string
  addedAt: number
}

export interface FavoritesState {
  version: 1
  chords: Array<{ symbol: string; addedAt: number }>
  positions: FavoritePosition[]
  scales: FavoriteScale[]
  progressions: FavoriteProgression[]
}

const KEY = 'favorites:v1'
const empty = (): FavoritesState => ({ version: 1, chords: [], positions: [], scales: [], progressions: [] })

export function isFavoritesState(v: unknown): v is FavoritesState {
  return (
    isRecord(v) &&
    v.version === 1 &&
    Array.isArray(v.chords) &&
    Array.isArray(v.positions) &&
    Array.isArray(v.scales) &&
    Array.isArray(v.progressions)
  )
}

const state = reactive<FavoritesState>(readJson(KEY, empty(), isFavoritesState))
let saving = false
watch(
  state,
  (value) => {
    saving = true
    writeJson(KEY, value)
    saving = false
  },
  { deep: true },
)
if (typeof window !== 'undefined') {
  // Synchronisation entre onglets
  onExternalChange(KEY, () => {
    if (saving) return
    Object.assign(state, readJson(KEY, empty(), isFavoritesState))
  })
}

const fretsKey = (f: Frets) => f.map((x) => (x === null ? 'x' : x)).join('-')

export function useFavorites() {
  const count = computed(() => state.chords.length + state.positions.length + state.scales.length + state.progressions.length)

  const hasChord = (symbol: string) => state.chords.some((c) => c.symbol === symbol)
  const toggleChord = (symbol: string) => {
    const i = state.chords.findIndex((c) => c.symbol === symbol)
    if (i >= 0) state.chords.splice(i, 1)
    else state.chords.unshift({ symbol, addedAt: Date.now() })
  }

  const hasPosition = (chord: string, frets: Frets) =>
    state.positions.some((p) => p.chord === chord && fretsKey(p.frets) === fretsKey(frets))
  const togglePosition = (chord: string, frets: Frets) => {
    const i = state.positions.findIndex((p) => p.chord === chord && fretsKey(p.frets) === fretsKey(frets))
    if (i >= 0) state.positions.splice(i, 1)
    else state.positions.unshift({ chord, frets: [...frets] as Frets, addedAt: Date.now() })
  }

  const hasScale = (tonic: string, scaleId: string) => state.scales.some((s) => s.tonic === tonic && s.scaleId === scaleId)
  const toggleScale = (tonic: string, scaleId: string) => {
    const i = state.scales.findIndex((s) => s.tonic === tonic && s.scaleId === scaleId)
    if (i >= 0) state.scales.splice(i, 1)
    else state.scales.unshift({ tonic, scaleId, addedAt: Date.now() })
  }

  const saveProgression = (name: string, text: string) => {
    const existing = state.progressions.find((p) => p.text.trim() === text.trim())
    if (existing) {
      existing.name = name
      return existing
    }
    const p: FavoriteProgression = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      name,
      text,
      addedAt: Date.now(),
    }
    state.progressions.unshift(p)
    return p
  }
  const removeProgression = (id: string) => {
    const i = state.progressions.findIndex((p) => p.id === id)
    if (i >= 0) state.progressions.splice(i, 1)
  }

  /** Export JSON (sauvegarde manuelle par l'utilisateur). */
  const exportJson = () => JSON.stringify(state, null, 2)

  /** Import : fusionne avec l'existant. Renvoie false si le fichier est invalide. */
  const importJson = (text: string): boolean => {
    try {
      const data: unknown = JSON.parse(text)
      if (!isFavoritesState(data)) return false
      for (const c of data.chords) if (!hasChord(c.symbol)) state.chords.push(c)
      for (const p of data.positions) if (!hasPosition(p.chord, p.frets)) state.positions.push(p)
      for (const s of data.scales) if (!hasScale(s.tonic, s.scaleId)) state.scales.push(s)
      for (const p of data.progressions) if (!state.progressions.some((x) => x.text === p.text)) state.progressions.push(p)
      return true
    } catch {
      return false
    }
  }

  return {
    favorites: state,
    count,
    hasChord,
    toggleChord,
    hasPosition,
    togglePosition,
    hasScale,
    toggleScale,
    saveProgression,
    removeProgression,
    exportJson,
    importJson,
  }
}
