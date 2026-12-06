<script setup lang="ts">
import { computed, useId } from 'vue'
import { useRouter } from 'vue-router'
import { CornerDownLeft, Search } from 'lucide-vue-next'
import { formatChordSymbol, parseChord } from '@/services/theory/chords'
import { usePreferences } from '@/composables/usePreferences'

/**
 * Champ de recherche d'accords. Accepte la notation française et
 * internationale (« Fa dièse mineur 7 », « F#m7 », « Sib », « Bb »…).
 * - `navigate` : Entrée ouvre directement la page de l'accord reconnu ;
 * - sinon, le texte est simplement émis (filtre de la bibliothèque).
 */
const props = withDefaults(defineProps<{ navigate?: boolean; large?: boolean; placeholder?: string; autofocus?: boolean }>(), {
  navigate: false,
  large: false,
  placeholder: 'Rechercher un accord : Do majeur 7, F#m7, Sib…',
  autofocus: false,
})
const model = defineModel<string>({ default: '' })
const emit = defineEmits<{ submit: [value: string] }>()

const router = useRouter()
const { formatChord, formatChordName } = usePreferences()
const hintId = useId()
const parsed = computed(() => parseChord(model.value))

function onInput(e: Event) {
  model.value = (e.target as HTMLInputElement).value
}

function submit() {
  if (props.navigate && parsed.value) {
    router.push({ name: 'chord', params: { name: formatChordSymbol(parsed.value) } })
    return
  }
  emit('submit', model.value)
}
</script>

<template>
  <form role="search" @submit.prevent="submit">
    <label :for="`${hintId}-input`" class="sr-only">Rechercher un accord</label>
    <div class="relative">
    <Search
      class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-400"
      :class="large ? 'h-5 w-5' : 'h-4 w-4'"
      aria-hidden="true"
    />
    <input
      :id="`${hintId}-input`"
      :value="model"
      type="search"
      inputmode="search"
      autocomplete="off"
      autocapitalize="off"
      spellcheck="false"
      :autofocus="autofocus"
      :placeholder="placeholder"
      :aria-describedby="hintId"
      class="input pl-11"
      :class="large ? 'h-14 rounded-2xl text-lg shadow-card' : ''"
      @input="onInput"
    />
    </div>
    <p :id="hintId" class="mt-2 min-h-[1.25rem] text-sm" aria-live="polite">
      <template v-if="model.trim() && parsed">
        <span class="text-ink-500">Reconnu :</span>
        <strong class="font-semibold text-ink-900">{{ formatChord(parsed) }}</strong>
        <span class="text-ink-500"> — {{ formatChordName(parsed) }}</span>
        <span v-if="navigate" class="ml-2 hidden items-center gap-1 text-xs text-ink-400 sm:inline-flex">
          <CornerDownLeft class="h-3 w-3" aria-hidden="true" /> Entrée pour ouvrir
        </span>
      </template>
    </p>
  </form>
</template>
