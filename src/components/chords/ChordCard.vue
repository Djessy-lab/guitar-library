<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import type { ChordAvailability, ChordPosition, ChordSymbol } from '@/types/chord'
import { buildChord, formatChordSymbol } from '@/services/theory/chords'
import { usePreferences } from '@/composables/usePreferences'
import { useFavorites } from '@/composables/useFavorites'
import ChordDiagram from './ChordDiagram.vue'
import StatusBadge from '@/components/common/StatusBadge.vue'
import FavoriteButton from '@/components/common/FavoriteButton.vue'

/** Carte d'accord : nom, vignette de la première position, provenance. */
const props = defineProps<{
  symbol: ChordSymbol
  position?: ChordPosition | null
  availability: ChordAvailability
  positionCount: number
}>()

const { prefs, formatChord, formatChordName } = usePreferences()
const { hasChord, toggleChord } = useFavorites()
const chord = computed(() => buildChord(props.symbol))
const symbolEn = computed(() => formatChordSymbol(props.symbol))
const label = computed(() => formatChord(props.symbol))
</script>

<template>
  <article class="card group relative flex flex-col p-4 transition-shadow hover:shadow-md">
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <h3 class="text-xl font-semibold tracking-tight">
          <RouterLink :to="{ name: 'chord', params: { name: symbolEn } }" class="after:absolute after:inset-0 after:rounded-2xl">
            {{ label }}
          </RouterLink>
        </h3>
        <p class="truncate text-xs text-ink-500">{{ formatChordName(symbol) }}</p>
      </div>
      <div class="relative z-10 -mr-2 -mt-1">
        <FavoriteButton :active="hasChord(symbolEn)" :label="label" @toggle="toggleChord(symbolEn)" />
      </div>
    </div>
    <div class="my-3 flex-1">
      <ChordDiagram v-if="position" :position="position" :chord="chord" :notation="prefs.notation" :show-notes="false" compact :title="`${label}, première position`" />
      <p v-else class="flex h-full items-center justify-center rounded-xl bg-ink-50 px-3 py-8 text-center text-xs text-ink-500">
        Accord reconnu, doigté non disponible
      </p>
    </div>
    <div class="flex items-center justify-between text-xs text-ink-500">
      <StatusBadge :status="availability" />
      <span>{{ positionCount }} position{{ positionCount > 1 ? 's' : '' }}</span>
    </div>
  </article>
</template>
