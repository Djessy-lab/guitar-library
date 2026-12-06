<script setup lang="ts">
import { RouterLink, useRoute } from 'vue-router'
import { NAV_ITEMS } from './navigation'

const route = useRoute()
const isActive = (name: string) => route.name === name || (name === 'chords' && route.name === 'chord')
</script>

<template>
  <!-- Barre d'onglets mobile, accessible au pouce -->
  <nav
    class="fixed inset-x-0 bottom-0 z-30 border-t border-ink-200/70 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    aria-label="Navigation principale"
  >
    <ul class="mx-auto grid max-w-md grid-cols-4">
      <li v-for="item in NAV_ITEMS" :key="item.to">
        <RouterLink
          :to="item.to"
          class="flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium"
          :class="isActive(item.name) ? 'text-accent-700' : 'text-ink-500'"
          :aria-current="isActive(item.name) ? 'page' : undefined"
        >
          <component :is="item.icon" class="h-5 w-5" aria-hidden="true" />
          {{ item.label }}
        </RouterLink>
      </li>
    </ul>
  </nav>
</template>
