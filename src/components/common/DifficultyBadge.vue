<script setup lang="ts">
import type { Difficulty } from '@/types/chord'

defineProps<{ difficulty: Difficulty }>()
const LABELS: Record<Difficulty, string> = { beginner: 'Débutant', intermediate: 'Intermédiaire', advanced: 'Avancé' }
const LEVEL: Record<Difficulty, number> = { beginner: 1, intermediate: 2, advanced: 3 }
</script>

<template>
  <span class="inline-flex items-center gap-1.5 text-[11px] font-medium text-ink-600" :title="`Difficulté : ${LABELS[difficulty]}`">
    <span class="flex gap-0.5" aria-hidden="true">
      <span
        v-for="i in 3"
        :key="i"
        class="h-1.5 w-1.5 rounded-full"
        :class="i <= LEVEL[difficulty] ? 'bg-ink-700' : 'bg-ink-200'"
      />
    </span>
    {{ LABELS[difficulty] }}
  </span>
</template>
