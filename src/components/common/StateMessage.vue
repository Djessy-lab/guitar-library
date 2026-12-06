<script setup lang="ts">
import { AlertTriangle, Loader2, SearchX } from 'lucide-vue-next'

/** Message d'état (chargement, vide, erreur), avec action optionnelle. */
defineProps<{ kind: 'loading' | 'empty' | 'error'; title: string; description?: string }>()
</script>

<template>
  <div class="flex flex-col items-center justify-center px-6 py-14 text-center" :role="kind === 'error' ? 'alert' : 'status'">
    <Loader2 v-if="kind === 'loading'" class="mb-3 h-6 w-6 animate-spin text-ink-400" aria-hidden="true" />
    <AlertTriangle v-else-if="kind === 'error'" class="mb-3 h-6 w-6 text-amber-600" aria-hidden="true" />
    <SearchX v-else class="mb-3 h-6 w-6 text-ink-400" aria-hidden="true" />
    <p class="font-medium text-ink-800">{{ title }}</p>
    <p v-if="description" class="mt-1 max-w-md text-sm text-ink-500">{{ description }}</p>
    <div v-if="$slots.default" class="mt-4"><slot /></div>
  </div>
</template>
