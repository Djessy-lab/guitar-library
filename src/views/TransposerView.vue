<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import { Check, Copy, Heart, Minus, Plus, RotateCcw, TriangleAlert } from 'lucide-vue-next'
import SegmentedControl from '@/components/common/SegmentedControl.vue'
import StatusBadge from '@/components/common/StatusBadge.vue'
import ChordDiagram from '@/components/chords/ChordDiagram.vue'
import StateMessage from '@/components/common/StateMessage.vue'
import { useChordLibrary } from '@/composables/useChordLibrary'
import { usePreferences } from '@/composables/usePreferences'
import { useFavorites } from '@/composables/useFavorites'
import { useTransposer, type TransposeMode } from '@/composables/useTransposer'
import { formatChordSymbol } from '@/services/theory/chords'
import { allKeys, formatKey, type Key } from '@/services/theory/scales'
import { pitchClass } from '@/services/theory/notes'
import type { AccidentalPreference, Notation } from '@/types/music'

const route = useRoute()
const router = useRouter()
const { repository, loading, error, reload } = useChordLibrary()
const { prefs, formatChord } = usePreferences()
const { saveProgression } = useFavorites()

const initial = typeof route.query.p === 'string' && route.query.p.trim() ? route.query.p : 'Do - Sol - Lam - Fa'
const t = useTransposer(repository, initial)
if (typeof route.query.t === 'string') t.semitones.value = Math.max(-11, Math.min(11, Number(route.query.t) || 0))

// L'URL reflète la progression et le décalage (partage, retour arrière)
watch([t.input, t.semitones], ([p, s]) => {
  router.replace({ query: { p, ...(s ? { t: String(s) } : {}) } })
})

const KEYS = allKeys()
const sameMode = (k: Key | null) => (k ? KEYS.filter((x) => x.mode === k.mode) : KEYS)
const keyId = (k: Key | null) => (k ? `${pitchClass(k.tonic)}-${k.mode}-${k.tonic.letter}` : '')
const sourceKeyId = computed({
  get: () => (t.sourceKeyOverride.value ? keyId(t.sourceKeyOverride.value) : ''),
  set: (id: string) => {
    t.sourceKeyOverride.value = KEYS.find((k) => keyId(k) === id) ?? null
  },
})
const targetKeyId = computed({
  get: () => keyId(t.targetKey.value),
  set: (id: string) => {
    t.targetKey.value = KEYS.find((k) => keyId(k) === id) ?? null
  },
})

const modeOptions = [
  { value: 'semitones', label: 'Demi-tons' },
  { value: 'key', label: 'Tonalité cible' },
] as const satisfies ReadonlyArray<{ value: TransposeMode; label: string }>
const notationOptions = [
  { value: 'fr', label: 'Français' },
  { value: 'en', label: 'International' },
] as const satisfies ReadonlyArray<{ value: Notation; label: string }>
const accidentalOptions = [
  { value: 'auto', label: 'Auto' },
  { value: 'sharp', label: '♯ Dièses' },
  { value: 'flat', label: '♭ Bémols' },
] as const satisfies ReadonlyArray<{ value: AccidentalPreference; label: string }>

const EXAMPLES = ['Do - Sol - Lam - Fa', 'Am | F | C | G', 'Cmaj7 Am7 Dm7 G7', 'Ré mineur 7 - Sol 7 - Do majeur 7', 'E7#9 A7 B7 | C/E F#m7b5']

const copied = ref(false)
async function copyResult() {
  try {
    await navigator.clipboard.writeText(t.resultText.value)
    copied.value = true
    setTimeout(() => (copied.value = false), 1500)
  } catch {
    copied.value = false
  }
}
const saved = ref(false)
function save() {
  const name = window.prompt('Nom de la progression', t.input.value.slice(0, 40))
  if (name === null) return
  saveProgression(name.trim() || t.input.value.slice(0, 40), t.input.value)
  saved.value = true
  setTimeout(() => (saved.value = false), 1500)
}

const shiftLabel = computed(() => {
  const s = t.effectiveSemitones.value
  if (s === 0) return 'Aucune transposition'
  const n = Math.abs(s)
  return `${s > 0 ? '+' : '−'}${n} demi-ton${n > 1 ? 's' : ''}`
})
const chordCount = computed(() => t.tokens.value.filter((x) => x.kind === 'chord').length)
</script>

<template>
  <div class="page">
    <header class="mb-6">
      <h1 class="text-2xl font-semibold tracking-tight sm:text-3xl">Transposition</h1>
      <p class="mt-1 text-sm text-ink-500">
        Saisissez une grille en notation française ou internationale. Le moteur recalcule chaque accord (fondamentale, qualité, basse)
        et recherche ses doigtés.
      </p>
    </header>

    <div class="grid gap-6 lg:grid-cols-5">
      <!-- Saisie et réglages -->
      <section class="card space-y-5 p-5 lg:col-span-2" aria-label="Réglages de transposition">
        <div>
          <label for="prog" class="label">Progression</label>
          <textarea id="prog" v-model="t.input.value" rows="3" class="input resize-y font-medium" spellcheck="false" autocapitalize="off" />
          <div class="mt-2 flex flex-wrap gap-1.5">
            <button v-for="ex in EXAMPLES" :key="ex" type="button" class="chip px-2.5 py-1 text-xs" @click="t.input.value = ex">{{ ex }}</button>
          </div>
          <p v-if="t.unknown.value.length" class="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900" role="alert">
            <TriangleAlert class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            Non reconnu{{ t.unknown.value.length > 1 ? 's' : '' }} (laissé{{ t.unknown.value.length > 1 ? 's' : '' }} tel{{ t.unknown.value.length > 1 ? 's' : '' }} quel{{ t.unknown.value.length > 1 ? 's' : '' }}) :
            {{ t.unknown.value.join(', ') }}
          </p>
        </div>

        <div>
          <span class="label">Mode</span>
          <SegmentedControl v-model="t.mode.value" :options="modeOptions" label="Mode de transposition" />
        </div>

        <div v-if="t.mode.value === 'semitones'">
          <span class="label">Décalage</span>
          <div class="flex items-center gap-2">
            <button type="button" class="icon-btn border border-ink-200" aria-label="Un demi-ton plus bas" @click="t.shift(-1)">
              <Minus class="h-4 w-4" aria-hidden="true" />
            </button>
            <output class="w-16 text-center text-2xl font-semibold tabular-nums" aria-live="polite">
              {{ t.semitones.value > 0 ? '+' : '' }}{{ t.semitones.value }}
            </output>
            <button type="button" class="icon-btn border border-ink-200" aria-label="Un demi-ton plus haut" @click="t.shift(1)">
              <Plus class="h-4 w-4" aria-hidden="true" />
            </button>
            <button v-if="t.semitones.value" type="button" class="btn-ghost ml-auto px-2 py-1 text-xs" @click="t.semitones.value = 0">
              <RotateCcw class="h-3.5 w-3.5" aria-hidden="true" /> Zéro
            </button>
          </div>
          <input
            v-model.number="t.semitones.value"
            type="range"
            min="-11"
            max="11"
            step="1"
            class="mt-3 w-full accent-accent-700"
            aria-label="Décalage en demi-tons"
          />
        </div>

        <div v-else class="grid grid-cols-2 gap-3">
          <div>
            <label for="src-key" class="label">Tonalité d’origine</label>
            <select id="src-key" v-model="sourceKeyId" class="select">
              <option value="">Auto{{ t.guessedKey.value ? ` (${formatKey(t.guessedKey.value, prefs.notation)})` : '' }}</option>
              <option v-for="k in KEYS" :key="keyId(k)" :value="keyId(k)">{{ formatKey(k, prefs.notation) }}</option>
            </select>
          </div>
          <div>
            <label for="dst-key" class="label">Tonalité cible</label>
            <select id="dst-key" v-model="targetKeyId" class="select">
              <option value="" disabled>Choisir…</option>
              <option v-for="k in sameMode(t.sourceKey.value)" :key="keyId(k)" :value="keyId(k)">{{ formatKey(k, prefs.notation) }}</option>
            </select>
          </div>
        </div>

        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <div>
            <span class="label">Notation</span>
            <SegmentedControl v-model="prefs.notation" :options="notationOptions" label="Notation" size="sm" />
          </div>
          <div>
            <span class="label">Altérations</span>
            <SegmentedControl v-model="prefs.accidentals" :options="accidentalOptions" label="Dièses ou bémols" size="sm" />
          </div>
        </div>
      </section>

      <!-- Résultat -->
      <section class="lg:col-span-3" aria-labelledby="result-title">
        <div class="card p-5">
          <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="result-title" class="text-sm font-medium text-ink-500">
              {{ shiftLabel }}
              <template v-if="t.sourceKey.value && t.resultKey.value">
                · {{ formatKey(t.sourceKey.value, prefs.notation) }} → <strong class="text-ink-800">{{ formatKey(t.resultKey.value, prefs.notation) }}</strong>
              </template>
            </h2>
            <div class="flex gap-1">
              <button type="button" class="btn-ghost px-2.5 py-1.5 text-xs" :disabled="!chordCount" @click="copyResult">
                <component :is="copied ? Check : Copy" class="h-3.5 w-3.5" aria-hidden="true" /> {{ copied ? 'Copié' : 'Copier' }}
              </button>
              <button type="button" class="btn-ghost px-2.5 py-1.5 text-xs" :disabled="!chordCount" @click="save">
                <component :is="saved ? Check : Heart" class="h-3.5 w-3.5" aria-hidden="true" /> {{ saved ? 'Enregistrée' : 'Enregistrer' }}
              </button>
            </div>
          </div>
          <p class="whitespace-pre-wrap break-words text-2xl font-semibold leading-relaxed tracking-tight sm:text-3xl" aria-live="polite">
            <template v-for="(tok, i) in t.result.value" :key="i">
              <RouterLink
                v-if="tok.kind === 'chord' && tok.transposed"
                :to="{ name: 'chord', params: { name: formatChordSymbol(tok.transposed) } }"
                class="rounded-md hover:bg-accent-50 hover:text-accent-800"
              >{{ tok.text }}</RouterLink>
              <span v-else-if="tok.kind === 'unknown'" class="text-amber-700 underline decoration-wavy decoration-amber-400">{{ tok.text }}</span>
              <span v-else class="text-ink-300">{{ tok.text }}</span>
            </template>
          </p>
          <p class="mt-3 text-sm text-ink-400">Original : {{ t.input.value }}</p>
        </div>

        <h3 class="section-title mb-3 mt-8">Doigtés</h3>
        <StateMessage v-if="loading && !repository" kind="loading" title="Chargement des doigtés…" />
        <StateMessage v-else-if="error" kind="error" title="Les doigtés n’ont pas pu être chargés" :description="error">
          <button type="button" class="btn-secondary" @click="reload">Réessayer</button>
        </StateMessage>
        <ul v-else class="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <li v-for="e in t.entries.value" :key="e.key" class="card flex flex-col p-3">
            <div class="mb-1 flex items-center justify-between gap-2 px-1">
              <RouterLink :to="{ name: 'chord', params: { name: formatChordSymbol(e.symbol) } }" class="text-lg font-semibold hover:text-accent-700">
                {{ formatChord(e.symbol) }}
              </RouterLink>
              <StatusBadge :status="e.availability" compact />
            </div>
            <ChordDiagram
              v-if="e.positions[0]"
              :position="e.positions[0]"
              :chord="e.chord"
              :notation="prefs.notation"
              :show-notes="false"
              compact
              :title="`${formatChord(e.symbol)}, première position`"
            />
            <p v-else class="flex flex-1 items-center rounded-lg bg-ink-50 p-3 text-xs text-ink-600">
              Accord reconnu par le moteur théorique, mais doigté non disponible.
            </p>
            <p v-if="e.positions.length > 1" class="mt-1 px-1 text-xs text-ink-400">+{{ e.positions.length - 1 }} autres positions</p>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>
