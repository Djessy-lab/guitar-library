<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { Download, Trash2, Upload, ArrowLeftRight } from 'lucide-vue-next'
import ChordDiagram from '@/components/chords/ChordDiagram.vue'
import StateMessage from '@/components/common/StateMessage.vue'
import SegmentedControl from '@/components/common/SegmentedControl.vue'
import { useFavorites } from '@/composables/useFavorites'
import { usePreferences } from '@/composables/usePreferences'
import { buildChord, formatChordSymbol, parseChord } from '@/services/theory/chords'
import { assignFingers, baseFretFor, difficultyFromScore, positionEffort } from '@/services/guitar/chordGenerator'
import { getScaleFormula } from '@/services/theory/scales'
import { formatNote, parseNote } from '@/services/theory/notes'
import type { ChordPosition } from '@/types/chord'

const { favorites, count, toggleChord, togglePosition, toggleScale, removeProgression, exportJson, importJson } = useFavorites()
const { prefs, formatChord, formatChordName } = usePreferences()

type Tab = 'chords' | 'positions' | 'scales' | 'progressions'
const tab = ref<Tab>('chords')
const tabs = computed(() => [
  { value: 'chords' as const, label: `Accords (${favorites.chords.length})` },
  { value: 'positions' as const, label: `Positions (${favorites.positions.length})` },
  { value: 'scales' as const, label: `Gammes (${favorites.scales.length})` },
  { value: 'progressions' as const, label: `Grilles (${favorites.progressions.length})` },
])

const chords = computed(() =>
  favorites.chords.flatMap((c) => {
    const s = parseChord(c.symbol)
    return s ? [{ raw: c.symbol, symbol: s }] : []
  }),
)

/** Les positions favorites sont reconstruites (doigts, barrés) à partir des frettes enregistrées. */
const positions = computed(() =>
  favorites.positions.flatMap((p) => {
    const symbol = parseChord(p.chord)
    if (!symbol) return []
    const fingering = assignFingers(p.frets)
    const position: ChordPosition = {
      id: `fav-${p.chord}-${p.frets.join('-')}`,
      frets: p.frets,
      fingers: fingering?.fingers ?? [0, 0, 0, 0, 0, 0],
      barres: fingering?.barres ?? [],
      baseFret: baseFretFor(p.frets),
      difficulty: fingering ? difficultyFromScore(positionEffort(p.frets, fingering.fingers, fingering.barres)) : 'advanced',
      status: 'generated',
      source: 'favorites',
    }
    return [{ raw: p, symbol, chord: buildChord(symbol), position }]
  }),
)

const scales = computed(() =>
  favorites.scales.flatMap((s) => {
    const tonic = parseNote(s.tonic)
    try {
      const formula = getScaleFormula(s.scaleId)
      return tonic ? [{ raw: s, label: `${formatNote(tonic, { notation: prefs.notation })} ${prefs.notation === 'fr' ? formula.nameFr.toLowerCase() : formula.nameEn}` }] : []
    } catch {
      return []
    }
  }),
)

// Export / import (sauvegarde manuelle, aucune donnée envoyée sur un serveur)
const message = ref('')
function download() {
  const blob = new Blob([exportJson()], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'guitar-library-favoris.json'
  a.click()
  URL.revokeObjectURL(url)
}
async function upload(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  const ok = importJson(await file.text())
  message.value = ok ? 'Favoris importés.' : 'Fichier invalide : aucun favori importé.'
  ;(e.target as HTMLInputElement).value = ''
}
</script>

<template>
  <div class="page">
    <header class="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 class="text-2xl font-semibold tracking-tight sm:text-3xl">Favoris</h1>
        <p class="mt-1 text-sm text-ink-500">Enregistrés sur cet appareil uniquement (stockage local du navigateur).</p>
      </div>
      <div class="flex gap-2">
        <button type="button" class="btn-secondary text-xs" :disabled="!count" @click="download">
          <Download class="h-4 w-4" aria-hidden="true" /> Exporter
        </button>
        <label class="btn-secondary cursor-pointer text-xs">
          <Upload class="h-4 w-4" aria-hidden="true" /> Importer
          <input type="file" accept="application/json,.json" class="sr-only" @change="upload" />
        </label>
      </div>
    </header>
    <p v-if="message" class="mb-4 text-sm text-ink-600" role="status">{{ message }}</p>

    <div class="mb-6 overflow-x-auto">
      <SegmentedControl v-model="tab" :options="tabs" label="Catégorie de favoris" />
    </div>

    <!-- Accords -->
    <template v-if="tab === 'chords'">
      <StateMessage v-if="!chords.length" kind="empty" title="Aucun accord favori" description="Touchez le cœur sur une fiche d’accord pour l’ajouter ici.">
        <RouterLink to="/accords" class="btn-secondary">Parcourir les accords</RouterLink>
      </StateMessage>
      <ul v-else class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <li v-for="c in chords" :key="c.raw" class="card flex items-center justify-between p-4">
          <RouterLink :to="{ name: 'chord', params: { name: c.raw } }" class="min-w-0">
            <span class="block text-xl font-semibold">{{ formatChord(c.symbol) }}</span>
            <span class="block truncate text-xs text-ink-500">{{ formatChordName(c.symbol) }}</span>
          </RouterLink>
          <button type="button" class="icon-btn" :aria-label="`Retirer ${formatChord(c.symbol)}`" @click="toggleChord(c.raw)">
            <Trash2 class="h-4 w-4" aria-hidden="true" />
          </button>
        </li>
      </ul>
    </template>

    <!-- Positions -->
    <template v-else-if="tab === 'positions'">
      <StateMessage v-if="!positions.length" kind="empty" title="Aucune position favorite" description="Sur une fiche d’accord, ajoutez une position précise à vos favoris." />
      <ul v-else class="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 lg:grid-cols-3">
        <li v-for="p in positions" :key="p.position.id" class="card p-4">
          <div class="mb-2 flex items-center justify-between">
            <RouterLink :to="{ name: 'chord', params: { name: formatChordSymbol(p.symbol) } }" class="text-lg font-semibold hover:text-accent-700">
              {{ formatChord(p.symbol) }}
            </RouterLink>
            <button type="button" class="icon-btn" :aria-label="`Retirer cette position de ${formatChord(p.symbol)}`" @click="togglePosition(p.raw.chord, p.raw.frets)">
              <Trash2 class="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <ChordDiagram :position="p.position" :chord="p.chord" :notation="prefs.notation" :show-notes="prefs.showNotes" :title="`${formatChord(p.symbol)}, position favorite`" />
        </li>
      </ul>
    </template>

    <!-- Gammes -->
    <template v-else-if="tab === 'scales'">
      <StateMessage v-if="!scales.length" kind="empty" title="Aucune gamme favorite">
        <RouterLink to="/gammes" class="btn-secondary">Explorer les gammes</RouterLink>
      </StateMessage>
      <ul v-else class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <li v-for="s in scales" :key="s.raw.tonic + s.raw.scaleId" class="card flex items-center justify-between p-4">
          <RouterLink :to="{ name: 'scales', query: { tonique: s.raw.tonic, gamme: s.raw.scaleId } }" class="font-semibold first-letter:uppercase hover:text-accent-700">
            {{ s.label }}
          </RouterLink>
          <button type="button" class="icon-btn" :aria-label="`Retirer ${s.label}`" @click="toggleScale(s.raw.tonic, s.raw.scaleId)">
            <Trash2 class="h-4 w-4" aria-hidden="true" />
          </button>
        </li>
      </ul>
    </template>

    <!-- Progressions -->
    <template v-else>
      <StateMessage v-if="!favorites.progressions.length" kind="empty" title="Aucune grille enregistrée" description="Dans l’outil de transposition, utilisez « Enregistrer ».">
        <RouterLink to="/transposition" class="btn-secondary">Ouvrir la transposition</RouterLink>
      </StateMessage>
      <ul v-else class="space-y-2">
        <li v-for="p in favorites.progressions" :key="p.id" class="card flex items-center justify-between gap-3 p-4">
          <div class="min-w-0">
            <p class="font-semibold">{{ p.name }}</p>
            <p class="truncate text-sm text-ink-500">{{ p.text }}</p>
          </div>
          <div class="flex shrink-0 gap-1">
            <RouterLink :to="{ name: 'transposer', query: { p: p.text } }" class="icon-btn" :aria-label="`Transposer ${p.name}`">
              <ArrowLeftRight class="h-4 w-4" aria-hidden="true" />
            </RouterLink>
            <button type="button" class="icon-btn" :aria-label="`Supprimer ${p.name}`" @click="removeProgression(p.id)">
              <Trash2 class="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </li>
      </ul>
    </template>
  </div>
</template>
