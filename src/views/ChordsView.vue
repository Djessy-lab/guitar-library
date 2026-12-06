<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import { SlidersHorizontal, ArrowRight } from 'lucide-vue-next'
import type { ChordFamilyId, Difficulty } from '@/types/chord'
import ChordSearch from '@/components/chords/ChordSearch.vue'
import ChordCard from '@/components/chords/ChordCard.vue'
import StateMessage from '@/components/common/StateMessage.vue'
import { useChordLibrary } from '@/composables/useChordLibrary'
import { usePreferences } from '@/composables/usePreferences'
import { CHORD_FAMILIES, formatChordSymbol } from '@/services/theory/chords'
import { searchChords, chordKeysInKey } from '@/services/library/search'
import { allKeys, formatKey, type Key } from '@/services/theory/scales'
import { formatNote, spellPitchClass } from '@/services/theory/notes'

const route = useRoute()
const router = useRouter()
const { repository, loading, error, reload } = useChordLibrary()
const { prefs, formatChord } = usePreferences()

// --- Filtres (synchronisés avec l'URL pour pouvoir partager/revenir) -----
const first = (v: unknown) => (Array.isArray(v) ? v[0] : v)
const query = ref(String(first(route.query.q) ?? ''))
const families = ref<ChordFamilyId[]>(
  String(first(route.query.famille) ?? '')
    .split(',')
    .filter((f): f is ChordFamilyId => CHORD_FAMILIES.some((x) => x.id === f)),
)
const root = ref<number | null>(route.query.fondamentale !== undefined ? Number(first(route.query.fondamentale)) : null)
const keyIndex = ref<number | null>(route.query.tonalite !== undefined ? Number(first(route.query.tonalite)) : null)
const difficulty = ref<Difficulty | ''>((String(first(route.query.difficulte) ?? '') as Difficulty | '') || '')
const minPositions = ref<number>(Number(first(route.query.min) ?? 0) || 0)
const verifiedOnly = ref(first(route.query.verifie) === '1')
const showFilters = ref(families.value.length > 0 || root.value !== null || keyIndex.value !== null)

const PAGE = 36
const limit = ref(PAGE)

const KEYS = allKeys()
const keyOptions = KEYS.map((k, i) => ({ index: i, key: k }))
const selectedKey = computed<Key | null>(() => (keyIndex.value !== null ? (KEYS[keyIndex.value] ?? null) : null))

watch([query, families, root, keyIndex, difficulty, minPositions, verifiedOnly], () => {
  const q: Record<string, string> = {}
  if (query.value.trim()) q.q = query.value.trim()
  if (families.value.length) q.famille = families.value.join(',')
  if (root.value !== null) q.fondamentale = String(root.value)
  if (keyIndex.value !== null) q.tonalite = String(keyIndex.value)
  if (difficulty.value) q.difficulte = difficulty.value
  if (minPositions.value) q.min = String(minPositions.value)
  if (verifiedOnly.value) q.verifie = '1'
  router.replace({ query: q })
  limit.value = PAGE
}, { deep: true })

// --- Résultats -------------------------------------------------------------
const summaries = computed(() => repository.value?.listSummaries(prefs.accidentals) ?? [])
const search = computed(() => searchChords(query.value, summaries.value))
const results = computed(() => {
  const repo = repository.value
  if (!repo) return []
  let list = repo.filter(search.value.matches, {
    families: families.value,
    roots: root.value !== null ? [root.value] : [],
    difficulty: difficulty.value || null,
    minPositions: minPositions.value,
    verifiedOnly: verifiedOnly.value,
  })
  if (selectedKey.value) {
    const keys = chordKeysInKey(selectedKey.value)
    list = list.filter((s) => keys.has(s.key))
  }
  return list
})

const visible = computed(() => results.value.slice(0, limit.value))
const firstPosition = (key: string) => {
  const s = results.value.find((r) => r.key === key)
  return s && repository.value ? (repository.value.getEntry(s.symbol).positions[0] ?? null) : null
}

const activeFilterCount = computed(
  () => families.value.length + (root.value !== null ? 1 : 0) + (keyIndex.value !== null ? 1 : 0) + (difficulty.value ? 1 : 0) + (minPositions.value ? 1 : 0) + (verifiedOnly.value ? 1 : 0),
)

function toggleFamily(id: ChordFamilyId) {
  families.value = families.value.includes(id) ? families.value.filter((f) => f !== id) : [...families.value, id]
}
function resetFilters() {
  families.value = []
  root.value = null
  keyIndex.value = null
  difficulty.value = ''
  minPositions.value = 0
  verifiedOnly.value = false
}
const rootLabel = (pc: number) => formatNote(spellPitchClass(pc, prefs.accidentals), { notation: prefs.notation })
const exactLabel = computed(() => (search.value.exact ? formatChord(search.value.exact) : ''))
</script>

<template>
  <div class="page">
    <header class="mb-6">
      <h1 class="text-2xl font-semibold tracking-tight sm:text-3xl">Bibliothèque d’accords</h1>
      <p class="mt-1 text-sm text-ink-500">
        {{ summaries.length }} accords (12 fondamentales × {{ summaries.length / 12 || 0 }} formules), chacun calculé par le moteur théorique.
      </p>
    </header>

    <div class="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start">
      <div class="flex-1">
        <ChordSearch v-model="query" placeholder="Filtrer : Sol, Fa#m7, mineur 7, Sib…" />
      </div>
      <button
        type="button"
        class="btn-secondary shrink-0"
        :aria-expanded="showFilters"
        aria-controls="filters"
        @click="showFilters = !showFilters"
      >
        <SlidersHorizontal class="h-4 w-4" aria-hidden="true" />
        Filtres
        <span v-if="activeFilterCount" class="rounded-full bg-accent-700 px-1.5 text-[11px] text-white">{{ activeFilterCount }}</span>
      </button>
    </div>

    <!-- Bandeau : la requête est un accord, même s'il n'est pas dans la grille (ex. slash chord) -->
    <RouterLink
      v-if="search.exact"
      :to="{ name: 'chord', params: { name: formatChordSymbol(search.exact) } }"
      class="mb-6 flex items-center justify-between rounded-2xl border border-accent-200 bg-accent-50 px-4 py-3 text-accent-900 hover:bg-accent-100"
    >
      <span>Ouvrir la fiche <strong>{{ exactLabel }}</strong></span>
      <ArrowRight class="h-4 w-4" aria-hidden="true" />
    </RouterLink>

    <section v-show="showFilters" id="filters" class="card mb-6 space-y-5 p-5" aria-label="Filtres">
      <div>
        <span class="label">Famille</span>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="f in CHORD_FAMILIES"
            :key="f.id"
            type="button"
            class="chip"
            :class="families.includes(f.id) ? 'chip-active' : ''"
            :aria-pressed="families.includes(f.id)"
            @click="toggleFamily(f.id)"
          >
            {{ prefs.notation === 'fr' ? f.nameFr : f.nameEn }}
          </button>
        </div>
      </div>
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label for="f-root" class="label">Fondamentale</label>
          <select id="f-root" v-model="root" class="select">
            <option :value="null">Toutes</option>
            <option v-for="pc in 12" :key="pc" :value="pc - 1">{{ rootLabel(pc - 1) }}</option>
          </select>
        </div>
        <div>
          <label for="f-key" class="label">Tonalité</label>
          <select id="f-key" v-model="keyIndex" class="select">
            <option :value="null">Toutes</option>
            <option v-for="k in keyOptions" :key="k.index" :value="k.index">{{ formatKey(k.key, prefs.notation) }}</option>
          </select>
        </div>
        <div>
          <label for="f-diff" class="label">Difficulté (au moins une position)</label>
          <select id="f-diff" v-model="difficulty" class="select">
            <option value="">Toutes</option>
            <option value="beginner">Débutant</option>
            <option value="intermediate">Intermédiaire ou plus facile</option>
            <option value="advanced">Avancé ou plus facile</option>
          </select>
        </div>
        <div>
          <label for="f-min" class="label">Positions disponibles</label>
          <select id="f-min" v-model.number="minPositions" class="select">
            <option :value="0">Peu importe</option>
            <option :value="3">3 ou plus</option>
            <option :value="6">6 ou plus</option>
            <option :value="9">9 ou plus</option>
          </select>
        </div>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-3">
        <label class="flex items-center gap-2 text-sm text-ink-700">
          <input v-model="verifiedOnly" type="checkbox" class="h-4 w-4 rounded border-ink-300 text-accent-700 focus:ring-accent-500" />
          Uniquement les accords ayant une position vérifiée
        </label>
        <button v-if="activeFilterCount" type="button" class="btn-ghost text-sm" @click="resetFilters">Réinitialiser</button>
      </div>
    </section>

    <StateMessage v-if="loading && !repository" kind="loading" title="Chargement de la bibliothèque…" />
    <StateMessage v-else-if="error" kind="error" title="La bibliothèque n’a pas pu être chargée" :description="error">
      <button type="button" class="btn-secondary" @click="reload">Réessayer</button>
    </StateMessage>
    <template v-else-if="repository">
      <p class="mb-4 text-sm text-ink-500" aria-live="polite">
        {{ results.length }} résultat{{ results.length > 1 ? 's' : '' }}
        <template v-if="selectedKey"> dans la tonalité de {{ formatKey(selectedKey, prefs.notation) }}</template>
      </p>
      <StateMessage
        v-if="!results.length"
        kind="empty"
        title="Aucun accord ne correspond"
        description="Essayez une autre orthographe (Sib ou Bb), ou retirez un filtre."
      >
        <button v-if="activeFilterCount" type="button" class="btn-secondary" @click="resetFilters">Réinitialiser les filtres</button>
      </StateMessage>
      <ul v-else class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <li v-for="s in visible" :key="s.key">
          <ChordCard :symbol="s.symbol" :position="firstPosition(s.key)" :availability="s.availability" :position-count="s.positionCount" />
        </li>
      </ul>
      <div v-if="visible.length < results.length" class="mt-8 flex justify-center">
        <button type="button" class="btn-secondary" @click="limit += PAGE">
          Afficher plus ({{ results.length - visible.length }} restants)
        </button>
      </div>
    </template>
  </div>
</template>
