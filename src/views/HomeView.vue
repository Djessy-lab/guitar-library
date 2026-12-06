<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowRight, Clock, X } from 'lucide-vue-next'
import ChordSearch from '@/components/chords/ChordSearch.vue'
import ChordDiagram from '@/components/chords/ChordDiagram.vue'
import { useChordLibrary } from '@/composables/useChordLibrary'
import { usePreferences } from '@/composables/usePreferences'
import { useRecent } from '@/composables/useRecent'
import { CHORD_FAMILIES, CHORD_FORMULAS, formatChordSymbol, parseChord } from '@/services/theory/chords'
import { parseProgression, transposeProgression } from '@/services/theory/transposition'

const { repository } = useChordLibrary()
const { prefs, formatChord } = usePreferences()
const { recent, clear } = useRecent()
const query = ref('')

/** Accords les plus joués (grilles pop/folk courantes). */
const POPULAR = ['C', 'G', 'D', 'A', 'E', 'Am', 'Em', 'Dm', 'F', 'G7', 'Cmaj7', 'Bm']
const popular = computed(() => {
  const repo = repository.value
  return POPULAR.map((name) => {
    const symbol = parseChord(name)!
    const entry = repo ? repo.getEntry(symbol) : null
    return { symbol, entry }
  })
})

const familyCounts = computed(() =>
  CHORD_FAMILIES.map((f) => ({ ...f, count: CHORD_FORMULAS.filter((x) => x.family === f.id).length * 12 })),
)

const recentSymbols = computed(() => recent.value.map((s) => parseChord(s)).filter((s): s is NonNullable<typeof s> => s !== null))

// Transposition rapide
const quickInput = ref('Do - Sol - Lam - Fa')
const quickShift = ref(2)
const quickResult = computed(() =>
  transposeProgression(parseProgression(quickInput.value), { semitones: quickShift.value, notation: prefs.notation, preference: prefs.accidentals })
    .map((t) => t.text)
    .join(''),
)
</script>

<template>
  <div class="page">
    <!-- Recherche centrale -->
    <section class="mx-auto max-w-2xl pb-10 pt-4 text-center sm:pt-10">
      <h1 class="text-3xl font-semibold tracking-tight text-ink-900 sm:text-4xl">Tous les accords, sous les doigts.</h1>
      <p class="mx-auto mt-3 max-w-lg text-ink-500">
        Cherchez en notation française ou internationale. Do majeur 7, Cmaj7, Fa#m7 ou Sib, c’est pareil.
      </p>
      <div class="mt-8 text-left">
        <ChordSearch v-model="query" navigate large />
      </div>
      <div class="mt-1 flex flex-wrap justify-center gap-2 text-sm">
        <RouterLink
          v-for="ex in ['Do majeur 7', 'F#m7', 'Sib', 'Ré mineur', 'G13']"
          :key="ex"
          :to="{ name: 'chord', params: { name: formatChordSymbol(parseChord(ex)!) } }"
          class="chip"
        >
          {{ ex }}
        </RouterLink>
      </div>
    </section>

    <!-- Récemment consultés -->
    <section v-if="recentSymbols.length" class="mb-12" aria-labelledby="recent-title">
      <div class="mb-3 flex items-center justify-between">
        <h2 id="recent-title" class="section-title flex items-center gap-2">
          <Clock class="h-4 w-4 text-ink-400" aria-hidden="true" /> Récemment consultés
        </h2>
        <button type="button" class="btn-ghost px-2 py-1 text-xs" @click="clear"><X class="h-3.5 w-3.5" aria-hidden="true" /> Effacer</button>
      </div>
      <div class="flex flex-wrap gap-2">
        <RouterLink v-for="s in recentSymbols" :key="formatChordSymbol(s)" :to="{ name: 'chord', params: { name: formatChordSymbol(s) } }" class="chip font-medium">
          {{ formatChord(s) }}
        </RouterLink>
      </div>
    </section>

    <!-- Accords populaires -->
    <section class="mb-12" aria-labelledby="popular-title">
      <div class="mb-4 flex items-end justify-between">
        <h2 id="popular-title" class="section-title">Accords populaires</h2>
        <RouterLink to="/accords" class="flex items-center gap-1 text-sm font-medium text-accent-700 hover:text-accent-800">
          Toute la bibliothèque <ArrowRight class="h-4 w-4" aria-hidden="true" />
        </RouterLink>
      </div>
      <ul class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <li v-for="p in popular" :key="formatChordSymbol(p.symbol)">
          <RouterLink
            :to="{ name: 'chord', params: { name: formatChordSymbol(p.symbol) } }"
            class="card block p-3 transition-shadow hover:shadow-md"
          >
            <span class="block px-1 text-lg font-semibold">{{ formatChord(p.symbol) }}</span>
            <ChordDiagram
              v-if="p.entry && p.entry.positions[0]"
              :position="p.entry.positions[0]"
              :chord="p.entry.chord"
              :notation="prefs.notation"
              :show-notes="false"
              compact
              :title="`${formatChord(p.symbol)}, première position`"
            />
            <span v-else class="block h-24 animate-pulse rounded-lg bg-ink-100" aria-hidden="true" />
          </RouterLink>
        </li>
      </ul>
    </section>

    <div class="grid gap-6 lg:grid-cols-5">
      <!-- Familles -->
      <section class="lg:col-span-3" aria-labelledby="families-title">
        <h2 id="families-title" class="section-title mb-4">Familles d’accords</h2>
        <ul class="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <li v-for="f in familyCounts" :key="f.id">
            <RouterLink
              :to="{ name: 'chords', query: { famille: f.id } }"
              class="flex items-center justify-between rounded-xl border border-ink-200/70 bg-white px-3.5 py-3 text-sm transition-colors hover:border-ink-300 hover:bg-ink-50"
            >
              <span class="font-medium text-ink-800">{{ f.nameFr }}</span>
              <span class="text-xs text-ink-400">{{ f.count }}</span>
            </RouterLink>
          </li>
        </ul>
      </section>

      <!-- Transposition rapide -->
      <section class="card p-5 lg:col-span-2" aria-labelledby="quick-title">
        <h2 id="quick-title" class="section-title">Transposition rapide</h2>
        <label for="quick-input" class="label mt-4">Progression</label>
        <input id="quick-input" v-model="quickInput" class="input" autocomplete="off" />
        <div class="mt-4 flex items-center justify-between gap-3">
          <span class="label mb-0">Décalage</span>
          <div class="flex items-center gap-1">
            <button type="button" class="icon-btn border border-ink-200" aria-label="Un demi-ton plus bas" @click="quickShift = Math.max(-11, quickShift - 1)">−</button>
            <output class="w-14 text-center font-semibold tabular-nums" aria-live="polite">{{ quickShift > 0 ? '+' : '' }}{{ quickShift }}</output>
            <button type="button" class="icon-btn border border-ink-200" aria-label="Un demi-ton plus haut" @click="quickShift = Math.min(11, quickShift + 1)">+</button>
          </div>
        </div>
        <p class="mt-4 rounded-xl bg-ink-50 px-4 py-3 text-lg font-semibold tracking-tight" aria-live="polite">{{ quickResult || '—' }}</p>
        <RouterLink
          :to="{ name: 'transposer', query: { p: quickInput, t: String(quickShift) } }"
          class="mt-4 flex items-center gap-1 text-sm font-medium text-accent-700 hover:text-accent-800"
        >
          Ouvrir l’outil complet, avec les diagrammes <ArrowRight class="h-4 w-4" aria-hidden="true" />
        </RouterLink>
      </section>
    </div>
  </div>
</template>
