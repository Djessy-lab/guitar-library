<script setup lang="ts">
import { computed, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowLeft, ArrowLeftRight, Info } from 'lucide-vue-next'
import ChordPositions from '@/components/chords/ChordPositions.vue'
import StatusBadge from '@/components/common/StatusBadge.vue'
import FavoriteButton from '@/components/common/FavoriteButton.vue'
import StateMessage from '@/components/common/StateMessage.vue'
import { useChordLibrary } from '@/composables/useChordLibrary'
import { usePreferences } from '@/composables/usePreferences'
import { useFavorites } from '@/composables/useFavorites'
import { useRecent } from '@/composables/useRecent'
import { formatChordSymbol, parseChord, respell, similarFormulas } from '@/services/theory/chords'
import { chordToneList } from '@/services/guitar/positionDescription'
import { enharmonics, formatNote, isAwkward, pitchClass } from '@/services/theory/notes'
import { formatKey, keysContainingChord } from '@/services/theory/scales'
import type { ChordSymbol } from '@/types/chord'

const props = defineProps<{ name: string }>()

const { repository, loading, error, reload } = useChordLibrary()
const { prefs, formatChord, formatChordAlt, formatChordName } = usePreferences()
const { hasChord, toggleChord } = useFavorites()
const { push } = useRecent()

const symbol = computed<ChordSymbol | null>(() => parseChord(props.name))
const symbolEn = computed(() => (symbol.value ? formatChordSymbol(symbol.value) : ''))
const entry = computed(() => (symbol.value && repository.value ? repository.value.getEntry(symbol.value) : null))
const tones = computed(() => (entry.value ? chordToneList(entry.value.chord, prefs.notation) : []))

/** Autre orthographe de la même fondamentale (Do# ↔ Réb). */
const enharmonic = computed<ChordSymbol | null>(() => {
  const s = symbol.value
  if (!s || s.root.accidental === 0) return null
  const other = enharmonics(s.root).find((n) => n.letter !== s.root.letter && Math.abs(n.accidental) === 1 && !isAwkward(n))
  if (!other) return null
  return respell(s, other.accidental > 0 ? 'sharp' : 'flat')
})

const similar = computed(() =>
  symbol.value ? similarFormulas(symbol.value.formula, 8).map((f) => ({ ...symbol.value!, formula: f, bass: undefined })) : [],
)

const keys = computed(() => (symbol.value && !symbol.value.bass ? keysContainingChord(pitchClass(symbol.value.root), symbol.value.formula.id) : []))

const sourceNames = computed(() => entry.value?.sources.filter((s) => s.status === 'verified').map((s) => s.name) ?? [])

watch(
  symbolEn,
  (s) => {
    if (s) push(s)
    if (symbol.value) document.title = `${formatChord(symbol.value)} · Guitar Library`
  },
  { immediate: true },
)
</script>

<template>
  <div class="page">
    <RouterLink to="/accords" class="mb-6 inline-flex items-center gap-1 text-sm text-ink-500 hover:text-ink-800">
      <ArrowLeft class="h-4 w-4" aria-hidden="true" /> Bibliothèque
    </RouterLink>

    <StateMessage
      v-if="!symbol"
      kind="empty"
      :title="`« ${name} » n’est pas un accord reconnu`"
      description="Exemples acceptés : C, Do majeur, Cmaj7, Do majeur 7, Dm, Ré mineur, F#m7, Sib, Bb, C/E."
    >
      <RouterLink to="/accords" class="btn-secondary">Parcourir la bibliothèque</RouterLink>
    </StateMessage>

    <template v-else>
      <header class="mb-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div class="flex items-center gap-3">
            <h1 class="text-4xl font-semibold tracking-tight sm:text-5xl">{{ formatChord(symbol) }}</h1>
            <FavoriteButton :active="hasChord(symbolEn)" :label="formatChord(symbol)" @toggle="toggleChord(symbolEn)" />
          </div>
          <p class="mt-1 text-lg text-ink-600">{{ formatChordName(symbol) }}</p>
          <p class="mt-1 text-sm text-ink-400">
            {{ prefs.notation === 'fr' ? 'Notation internationale' : 'Notation française' }} : {{ formatChordAlt(symbol) }}
            <template v-if="enharmonic">
              · Équivalent :
              <RouterLink :to="{ name: 'chord', params: { name: formatChordSymbol(enharmonic) } }" class="font-medium text-accent-700 hover:underline">
                {{ formatChord(enharmonic) }}
              </RouterLink>
            </template>
          </p>
        </div>
        <RouterLink :to="{ name: 'transposer', query: { p: formatChord(symbol) } }" class="btn-secondary self-start">
          <ArrowLeftRight class="h-4 w-4" aria-hidden="true" /> Transposer
        </RouterLink>
      </header>

      <!-- Notes de l'accord -->
      <section class="mb-10" aria-labelledby="tones-title">
        <h2 id="tones-title" class="section-title mb-3">Notes de l’accord</h2>
        <ul class="flex flex-wrap gap-2">
          <li
            v-for="t in tones"
            :key="t.token"
            class="flex min-w-[5.5rem] flex-col rounded-xl border px-3.5 py-2.5"
            :class="t.isRoot ? 'border-accent-200 bg-accent-50' : 'border-ink-200/70 bg-white'"
          >
            <span class="text-lg font-semibold" :class="t.isRoot ? 'text-accent-800' : 'text-ink-900'">{{ t.note }}</span>
            <span class="text-xs text-ink-500">{{ t.isRoot ? 'fondamentale' : t.name }}</span>
            <span class="font-mono text-[11px] text-ink-400">{{ t.token }}</span>
          </li>
          <li v-if="symbol.bass" class="flex flex-col justify-center rounded-xl border border-dashed border-ink-300 px-3.5 py-2.5 text-sm text-ink-600">
            Basse : <strong>{{ formatNote(symbol.bass, { notation: prefs.notation }) }}</strong>
          </li>
        </ul>
        <p v-if="symbol.formula.optional.length" class="mt-3 flex items-start gap-2 text-xs text-ink-500">
          <Info class="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Sur guitare, {{ symbol.formula.optional.length > 1 ? 'les intervalles' : 'l’intervalle' }}
          {{ symbol.formula.optional.join(', ') }} {{ symbol.formula.optional.length > 1 ? 'peuvent' : 'peut' }} être omis dans un doigté.
        </p>
      </section>

      <!-- Positions -->
      <section class="mb-12" aria-labelledby="positions-title">
        <div class="mb-4 flex flex-wrap items-center gap-3">
          <h2 id="positions-title" class="section-title">Positions</h2>
          <StatusBadge v-if="entry" :status="entry.availability" />
        </div>

        <StateMessage v-if="loading && !repository" kind="loading" title="Chargement des doigtés…" />
        <StateMessage v-else-if="error" kind="error" title="Les doigtés n’ont pas pu être chargés" :description="error">
          <button type="button" class="btn-secondary" @click="reload">Réessayer</button>
        </StateMessage>
        <template v-else-if="entry">
          <div
            v-if="entry.availability === 'theory-only'"
            class="rounded-2xl border border-ink-200 bg-white p-6 text-ink-700"
            role="status"
          >
            <p class="font-medium">Accord reconnu par le moteur théorique, doigté non disponible.</p>
            <p class="mt-1 text-sm text-ink-500">
              Ses notes sont listées ci-dessus, mais aucune position jouable (4 doigts, écart de 4 cases maximum) n’a été trouvée
              ni importée pour cet accord.
            </p>
          </div>
          <template v-else>
            <p v-if="entry.availability === 'generated'" class="mb-4 text-sm text-ink-500">
              Aucune position importée pour cet accord : les positions ci-dessous sont calculées par le moteur.
            </p>
            <p v-else-if="sourceNames.length" class="mb-4 text-sm text-ink-500">Positions vérifiées issues de : {{ sourceNames.join(', ') }}.</p>
            <ChordPositions :chord="entry.chord" :positions="entry.positions" />
          </template>
        </template>
      </section>

      <div class="grid gap-6 lg:grid-cols-2">
        <section class="card p-5" aria-labelledby="similar-title">
          <h2 id="similar-title" class="section-title mb-3">Accords similaires</h2>
          <ul class="flex flex-wrap gap-2">
            <li v-for="s in similar" :key="s.formula.id">
              <RouterLink :to="{ name: 'chord', params: { name: formatChordSymbol(s) } }" class="chip font-medium">{{ formatChord(s) }}</RouterLink>
            </li>
          </ul>
        </section>
        <section v-if="keys.length" class="card p-5" aria-labelledby="keys-title">
          <h2 id="keys-title" class="section-title mb-3">Présent dans les tonalités</h2>
          <ul class="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm sm:grid-cols-3">
            <li v-for="k in keys" :key="`${formatKey(k.key)}-${k.roman}`" class="flex items-baseline justify-between gap-2">
              <span class="text-ink-700">{{ formatKey(k.key, prefs.notation) }}</span>
              <span class="font-mono text-xs text-ink-400">{{ k.roman }}</span>
            </li>
          </ul>
        </section>
      </div>
    </template>
  </div>
</template>
