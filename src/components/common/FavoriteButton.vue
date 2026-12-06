<script setup lang="ts">
import { Heart } from 'lucide-vue-next'

defineProps<{ active: boolean; label: string }>()
defineEmits<{ toggle: [] }>()
</script>

<template>
  <button
    type="button"
    class="icon-btn"
    :class="active ? 'text-rose-600 hover:text-rose-700' : ''"
    :aria-pressed="active"
    :aria-label="active ? `Retirer ${label} des favoris` : `Ajouter ${label} aux favoris`"
    :title="active ? 'Retirer des favoris' : 'Ajouter aux favoris'"
    @click.stop.prevent="$emit('toggle')"
  >
    <Heart class="h-5 w-5" :fill="active ? 'currentColor' : 'none'" aria-hidden="true" />
  </button>
</template>
