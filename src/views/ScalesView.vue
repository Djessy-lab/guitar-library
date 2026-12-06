<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import Fretboard from '@/components/fretboard/Fretboard.vue'
import SegmentedControl from '@/components/common/SegmentedControl.vue'
import FavoriteButton from '@/components/common/FavoriteButton.vue'
import { usePreferences } from '@/composables/usePreferences'
import { useFavorites } from '@/composables/useFavorites'
import {
  SCALE_FORMULAS,
  associatedChords,
  buildScale,
  getScaleFormula,
  keySignature,
  modeParentKey,
  relativeKey,
  formatKey,
  type Key,
} from '@/services/theory/scales'
import { intervalNameFr } from '@/services/theory/intervals'
import { formatNote, parseNote, spellPitchClass } from '@/services/theory/notes'
import { scaleMarks, scaleSteps, scaleWindows } from '@/services/guitar/scaleNeck'
import { formatChordSymbol } from '@/services/theory/chords'
import type { ScaleGroup } from '@/types/scale'

const route = useRoute()
const router = useRouter()
const { prefs, formatChord } = usePreferences()
const { hasScale, toggleScale } = useFavorites()

/** Toniques proposées : les 12 sons, avec les deux orthographes pour les touches noires. */
const TONICS = ['C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B']
const tonicName = ref(typeof route.query.tonique === 'string' && parseNote(route.query.tonique) ? route.query.tonique : 'A')
const scaleId = ref(
  typeof route.query.gamme === 'string' && SCALE_FORMULAS.some((s) => s.id === route.query.gamme) ? route.query.gamme : 'minor-pentatonic',
)
watch([tonicName, scaleId], ([tonique, gamme]) => router.replace({ query: { tonique, gamme } }))

const GROUPS: Array<{ id: ScaleGroup; label: string }> = [
  { id: 'major', label: 'Majeure' },
  { id: 'minor', label: 'Mineures' },
  { id: 'pentatonic', label: 'Pentatoniques et blues' },
  { id: 'mode', label: 'Modes grecs' },
]

const tonic = computed(() => parseNote(tonicName.value) ?? spellPitchClass(9))
const formula = computed(() => getScaleFormula(scaleId.value))
const scale = computed(() => buildScale(tonic.value, formula.value))
const steps = computed(() => scaleSteps(scale.value))
const degrees = computed(() =>
  scale.value.notes.map((n, i) => ({
    note: formatNote(n, { notation: prefs.notation }),
    token: scale.value.intervals[i]!.token,
    name: i === 0 ? 'tonique' : intervalNameFr(scale.value.intervals[i]!),
    step: steps.value[i]!,
  })),
)

// Manche
const labelMode = ref<'note' | 'interval'>('note')
const windowId = ref(0)
const windows = computed(() => scaleWindows(scale.value))
const activeWindow = computed(() => windows.value.find((w) => w.id === windowId.value) ?? null)
watch(scale, () => (windowId.value = 0))
const marks = computed(() => scaleMarks(scale.value, prefs.notation, 0, 15))

// Accords associés
const chordType = ref<'triads' | 'sevenths'>('triads')
const CHORD_TYPES = [
  { value: 'triads', label: 'Triades' },
  { value: 'sevenths', label: 'Septièmes' },
] as const
const LABEL_MODES = [
  { value: 'note', label: 'Notes' },
  { value: 'interval', label: 'Intervalles' },
] as const
const associated = computed(() => associatedChords(scale.value, chordType.value === 'sevenths'))

// Tonalités
const keyInfo = computed(() => {
  const id = formula.value.id
  const result: Array<{ label: string; value: string }> = []
  const asKey = (mode: Key['mode']): Key => ({ tonic: tonic.value, mode })
  const sig = (k: Key) => {
    const s = keySignature(k)
    if (s.count === 0) return 'aucune altération'
    const n = Math.abs(s.count)
    const list = s.accidentals.map((a) => formatNote(a, { notation: prefs.notation })).join(' ')
    return `${n} ${s.count > 0 ? 'dièse' : 'bémol'}${n > 1 ? 's' : ''} (${list})`
  }
  if (id === 'major' || id === 'ionian' || id === 'major-pentatonic') {
    const k = asKey('major')
    result.push({ label: 'Tonalité', value: formatKey(k, prefs.notation) })
    result.push({ label: 'Armure', value: sig(k) })
    result.push({ label: 'Relative mineure', value: formatKey(relativeKey(k), prefs.notation) })
  } else if (['natural-minor', 'aeolian', 'harmonic-minor', 'melodic-minor', 'minor-pentatonic', 'blues'].includes(id)) {
    const k = asKey('minor')
    result.push({ label: 'Tonalité', value: formatKey(k, prefs.notation) })
    result.push({ label: 'Armure', value: sig(k) })
    result.push({ label: 'Relative majeure', value: formatKey(relativeKey(k), prefs.notation) })
  }
  const parent = modeParentKey(scale.value)
  if (parent && formula.value.group === 'mode' && id !== 'ionian') {
    result.push({ label: 'Gamme parente', value: `${formatKey(parent, prefs.notation)} (mêmes notes)` })
    result.push({ label: 'Armure', value: sig(parent) })
  }
  return result
})

const scaleTitle = computed(() => `${formatNote(tonic.value, { notation: prefs.notation })} ${prefs.notation === 'fr' ? formula.value.nameFr.toLowerCase() : formula.value.nameEn}`)
const tonicLabel = (t: string) => formatNote(parseNote(t)!, { notation: prefs.notation })
</script>

<template>
  <div class="page">
    <header class="mb-6 flex items-start justify-between gap-4">
      <div>
        <h1 class="text-2xl font-semibold tracking-tight sm:text-3xl">Gammes</h1>
        <p class="mt-1 text-sm text-ink-500">Notes, intervalles, positions sur le manche, accords associés et tonalités.</p>
      </div>
    </header>

    <section class="card mb-6 grid gap-4 p-5 sm:grid-cols-2" aria-label="Choix de la gamme">
      <div>
        <label for="tonic" class="label">Tonique</label>
        <select id="tonic" v-model="tonicName" class="select">
          <option v-for="t in TONICS" :key="t" :value="t">{{ tonicLabel(t) }}</option>
        </select>
      </div>
      <div>
        <label for="scale" class="label">Gamme</label>
        <select id="scale" v-model="scaleId" class="select">
          <optgroup v-for="g in GROUPS" :key="g.id" :label="g.label">
            <option v-for="s in SCALE_FORMULAS.filter((x) => x.group === g.id)" :key="s.id" :value="s.id">
              {{ prefs.notation === 'fr' ? s.nameFr : s.nameEn }}
            </option>
          </optgroup>
        </select>
      </div>
    </section>

    <div class="mb-4 flex items-center gap-2">
      <h2 class="text-3xl font-semibold tracking-tight first-letter:uppercase">{{ scaleTitle }}</h2>
      <FavoriteButton :active="hasScale(tonicName, scaleId)" :label="scaleTitle" @toggle="toggleScale(tonicName, scaleId)" />
    </div>

    <!-- Notes et intervalles -->
    <section class="mb-8" aria-label="Notes et intervalles">
      <ol class="flex flex-wrap items-stretch gap-2">
        <li v-for="(d, i) in degrees" :key="d.token" class="flex items-center gap-2">
          <div
            class="flex min-w-[5rem] flex-col rounded-xl border px-3 py-2"
            :class="i === 0 ? 'border-accent-200 bg-accent-50' : 'border-ink-200/70 bg-white'"
          >
            <span class="text-lg font-semibold" :class="i === 0 ? 'text-accent-800' : ''">{{ d.note }}</span>
            <span class="text-[11px] text-ink-500">{{ d.name }}</span>
            <span class="font-mono text-[11px] text-ink-400">{{ d.token }}</span>
          </div>
          <span v-if="i < degrees.length - 1" class="text-[11px] font-medium text-ink-400" :title="`${d.step} demi-ton(s)`">
            {{ d.step === 2 ? 'T' : d.step === 1 ? '½' : `${d.step / 2}T` }}
          </span>
        </li>
      </ol>
    </section>

    <!-- Manche -->
    <section class="card mb-8 p-5" aria-labelledby="neck-title">
      <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 id="neck-title" class="section-title">Sur le manche</h3>
        <SegmentedControl
          v-model="labelMode"
          :options="LABEL_MODES"
          label="Libellés"
          size="sm"
        />
      </div>
      <div class="mb-4 flex flex-wrap gap-2" role="group" aria-label="Position sur le manche">
        <button type="button" class="chip" :class="windowId === 0 ? 'chip-active' : ''" :aria-pressed="windowId === 0" @click="windowId = 0">Tout le manche</button>
        <button
          v-for="w in windows"
          :key="w.id"
          type="button"
          class="chip"
          :class="windowId === w.id ? 'chip-active' : ''"
          :aria-pressed="windowId === w.id"
          @click="windowId = w.id"
        >
          Position {{ w.id }} <span class="text-xs text-ink-400">cases {{ w.from }}–{{ w.to }}</span>
        </button>
      </div>
      <Fretboard :marks="marks" :window="activeWindow" :label-mode="labelMode" :title="`${scaleTitle} sur le manche`" />
    </section>

    <div class="grid gap-6 lg:grid-cols-5">
      <section class="card p-5 lg:col-span-3" aria-labelledby="chords-title">
        <div class="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h3 id="chords-title" class="section-title">Accords associés</h3>
          <SegmentedControl
            v-model="chordType"
            :options="CHORD_TYPES"
            label="Type d’accords"
            size="sm"
          />
        </div>
        <p v-if="associated.parent" class="mb-3 text-xs text-ink-500">
          Gamme à {{ scale.notes.length }} notes : accords de la tonalité de {{ formatKey(associated.parent, prefs.notation) }}.
        </p>
        <ul class="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <li v-for="c in associated.chords" :key="c.degree">
            <RouterLink
              :to="{ name: 'chord', params: { name: formatChordSymbol({ root: c.root, formula: c.formula }) } }"
              class="flex flex-col rounded-xl border border-ink-200/70 bg-white px-3 py-2 hover:border-ink-300 hover:bg-ink-50"
            >
              <span class="font-mono text-xs text-ink-400">{{ c.roman }}</span>
              <span class="text-lg font-semibold">{{ formatChord({ root: c.root, formula: c.formula }) }}</span>
            </RouterLink>
          </li>
        </ul>
      </section>
      <section v-if="keyInfo.length" class="card p-5 lg:col-span-2" aria-labelledby="keys-title">
        <h3 id="keys-title" class="section-title mb-3">Tonalité</h3>
        <dl class="space-y-2 text-sm">
          <div v-for="k in keyInfo" :key="k.label + k.value" class="flex justify-between gap-4">
            <dt class="text-ink-500">{{ k.label }}</dt>
            <dd class="text-right font-medium text-ink-800">{{ k.value }}</dd>
          </div>
        </dl>
      </section>
    </div>
  </div>
</template>
