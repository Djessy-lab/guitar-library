<script setup lang="ts">
import { computed } from 'vue'
import { BadgeCheck, Cpu, BookOpen } from 'lucide-vue-next'
import type { ChordAvailability, PositionStatus } from '@/types/chord'

/**
 * Badge de provenance — distingue clairement :
 *  - position importée et vérifiée ;
 *  - position générée par le moteur ;
 *  - accord reconnu sans doigté disponible.
 */
const props = defineProps<{ status: PositionStatus | ChordAvailability; compact?: boolean }>()

const config = computed(() => {
  switch (props.status) {
    case 'verified':
      return {
        icon: BadgeCheck,
        label: 'Vérifiée',
        title: 'Position importée d’une source documentée et validée par le moteur',
        cls: 'bg-accent-50 text-accent-800 ring-accent-200',
      }
    case 'generated':
      return {
        icon: Cpu,
        label: 'Générée',
        title: 'Position calculée par le moteur : notes justes et jouable, mais non vérifiée par un guitariste',
        cls: 'bg-amber-50 text-amber-800 ring-amber-200',
      }
    default:
      return {
        icon: BookOpen,
        label: 'Théorique',
        title: 'Accord reconnu par le moteur, aucun doigté disponible',
        cls: 'bg-ink-100 text-ink-600 ring-ink-200',
      }
  }
})
</script>

<template>
  <span
    class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset"
    :class="config.cls"
    :title="config.title"
  >
    <component :is="config.icon" class="h-3 w-3" aria-hidden="true" />
    <span :class="compact ? 'sr-only' : ''">{{ config.label }}</span>
  </span>
</template>
