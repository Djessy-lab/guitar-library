<script setup lang="ts">
import { usePreferences } from '@/composables/usePreferences'
import SegmentedControl from './SegmentedControl.vue'

const { prefs } = usePreferences()
const options = [
  { value: 'fr', label: 'Do Ré Mi', short: 'Do' },
  { value: 'en', label: 'C D E', short: 'C' },
] as const
</script>

<template>
  <SegmentedControl v-model="prefs.notation" :options="options" label="Notation des notes" size="sm" />
</template>
