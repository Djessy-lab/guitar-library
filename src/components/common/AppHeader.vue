<script setup lang="ts">
import { RouterLink, useRoute } from 'vue-router'
import { NAV_ITEMS } from './navigation'
import NotationToggle from './NotationToggle.vue'

const route = useRoute()
const isActive = (name: string) => route.name === name || (name === 'chords' && route.name === 'chord')
</script>

<template>
  <header class="sticky top-0 z-30 border-b border-ink-200/70 bg-ink-50/85 backdrop-blur">
    <div class="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
      <RouterLink to="/" class="flex items-center gap-2.5 font-semibold tracking-tight text-ink-900" aria-label="Guitar Library, accueil">
        <svg viewBox="0 0 32 32" class="h-8 w-8" aria-hidden="true">
          <rect width="32" height="32" rx="8" fill="#1e5e52" />
          <g stroke="#effaf7" stroke-width="1.5"><path d="M7 10h18M7 14h18M7 18h18M7 22h18" /></g>
          <circle cx="13" cy="14" r="2.6" fill="#effaf7" />
          <circle cx="19" cy="18" r="2.6" fill="#effaf7" />
        </svg>
        <span class="hidden sm:inline">Guitar Library</span>
      </RouterLink>

      <nav class="ml-4 hidden items-center gap-1 md:flex" aria-label="Navigation principale">
        <RouterLink
          v-for="item in NAV_ITEMS"
          :key="item.to"
          :to="item.to"
          class="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors"
          :class="isActive(item.name) ? 'bg-white text-ink-900 shadow-card' : 'text-ink-600 hover:bg-ink-100 hover:text-ink-900'"
          :aria-current="isActive(item.name) ? 'page' : undefined"
        >
          <component :is="item.icon" class="h-4 w-4" aria-hidden="true" />
          {{ item.label }}
        </RouterLink>
      </nav>

      <div class="ml-auto">
        <NotationToggle />
      </div>
    </div>
  </header>
</template>
