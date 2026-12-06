<script setup lang="ts">
import { computed, ref } from 'vue'
import { Maximize2 } from 'lucide-vue-next'
import type { BuiltChord, ChordPosition, Difficulty } from '@/types/chord'
import { formatChordSymbol } from '@/services/theory/chords'
import { usePreferences } from '@/composables/usePreferences'
import { useFavorites } from '@/composables/useFavorites'
import ChordDiagram from './ChordDiagram.vue'
import StatusBadge from '@/components/common/StatusBadge.vue'
import DifficultyBadge from '@/components/common/DifficultyBadge.vue'
import FavoriteButton from '@/components/common/FavoriteButton.vue'
import BaseModal from '@/components/common/BaseModal.vue'

/** Grille des positions d'un accord ; un clic agrandit la position. */
const props = defineProps<{ chord: BuiltChord; positions: ChordPosition[] }>()

const { prefs, formatChord } = usePreferences()
const { hasPosition, togglePosition } = useFavorites()

const difficultyFilter = ref<Difficulty | 'all'>('all')
const filtered = computed(() =>
  difficultyFilter.value === 'all' ? props.positions : props.positions.filter((p) => p.difficulty === difficultyFilter.value),
)
const selected = ref<ChordPosition | null>(null)
const selectedIndex = computed(() => (selected.value ? props.positions.indexOf(selected.value) + 1 : 0))
const symbolEn = computed(() => formatChordSymbol(props.chord.symbol))
const label = computed(() => formatChord(props.chord.symbol))

const FILTERS: Array<{ value: Difficulty | 'all'; label: string }> = [
  { value: 'all', label: 'Toutes' },
  { value: 'beginner', label: 'Débutant' },
  { value: 'intermediate', label: 'Intermédiaire' },
  { value: 'advanced', label: 'Avancé' },
]
const countFor = (d: Difficulty | 'all') => (d === 'all' ? props.positions.length : props.positions.filter((p) => p.difficulty === d).length)

function positionTitle(p: ChordPosition, index: number) {
  return `${label.value}, position ${index + 1}${p.baseFret > 1 ? `, case ${p.baseFret}` : ', position ouverte'}`
}
</script>

<template>
  <div>
    <div class="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filtrer par difficulté">
      <button
        v-for="f in FILTERS"
        :key="f.value"
        type="button"
        class="chip"
        :class="difficultyFilter === f.value ? 'chip-active' : ''"
        :aria-pressed="difficultyFilter === f.value"
        :disabled="countFor(f.value) === 0"
        @click="difficultyFilter = f.value"
      >
        {{ f.label }}
        <span class="text-xs text-ink-400">{{ countFor(f.value) }}</span>
      </button>
    </div>

    <ul class="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 lg:grid-cols-3">
      <li v-for="p in filtered" :key="p.id" class="card group relative p-4 transition-shadow hover:shadow-md">
        <div class="mb-2 flex items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <StatusBadge :status="p.status" />
            <DifficultyBadge :difficulty="p.difficulty" />
          </div>
          <FavoriteButton :active="hasPosition(symbolEn, p.frets)" :label="`cette position de ${label}`" @toggle="togglePosition(symbolEn, p.frets)" />
        </div>
        <button
          type="button"
          class="block w-full rounded-xl text-left"
          :aria-label="`Agrandir : ${positionTitle(p, positions.indexOf(p))}`"
          @click="selected = p"
        >
          <ChordDiagram :position="p" :chord="chord" :notation="prefs.notation" :show-notes="prefs.showNotes" :title="positionTitle(p, positions.indexOf(p))" />
          <span class="mt-2 flex items-center justify-between text-xs text-ink-500">
            <span>{{ p.baseFret > 1 ? `À partir de la case ${p.baseFret}` : 'Position ouverte' }}</span>
            <Maximize2 class="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
          </span>
        </button>
      </li>
    </ul>

    <BaseModal :open="selected !== null" :title="selected ? `${label} — position ${selectedIndex}` : ''" @close="selected = null">
      <template v-if="selected">
        <div class="mb-4 flex flex-wrap items-center gap-2">
          <StatusBadge :status="selected.status" />
          <DifficultyBadge :difficulty="selected.difficulty" />
          <span class="text-xs text-ink-500">Source : {{ selected.source === 'generator' ? 'moteur de génération' : selected.source }}</span>
        </div>
        <ChordDiagram :position="selected" :chord="chord" :notation="prefs.notation" show-notes :title="positionTitle(selected, selectedIndex - 1)" />
        <p v-if="selected.status === 'generated'" class="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Position calculée par le moteur : toutes les notes appartiennent à l’accord et le doigté tient en 4 doigts,
          mais elle n’a pas été vérifiée par un guitariste.
        </p>
        <div class="mt-5 flex justify-end">
          <button type="button" class="btn-secondary" @click="togglePosition(symbolEn, selected.frets)">
            {{ hasPosition(symbolEn, selected.frets) ? 'Retirer des favoris' : 'Ajouter aux favoris' }}
          </button>
        </div>
      </template>
    </BaseModal>
  </div>
</template>
