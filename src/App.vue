<script setup lang="ts">
import { RouterView } from 'vue-router'
import AppHeader from '@/components/common/AppHeader.vue'
import AppTabBar from '@/components/common/AppTabBar.vue'
</script>

<template>
  <a
    href="#main"
    class="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow-card"
  >
    Aller au contenu
  </a>
  <div class="flex min-h-screen flex-col">
    <AppHeader />
    <main id="main" class="flex-1" tabindex="-1">
      <RouterView v-slot="{ Component }">
        <Transition name="fade" mode="out-in">
          <component :is="Component" />
        </Transition>
      </RouterView>
    </main>
    <footer class="hidden border-t border-ink-200/70 py-6 text-center text-xs text-ink-500 md:block">
      Guitar Library · fonctionne entièrement hors ligne ·
      <RouterLink to="/a-propos" class="underline decoration-ink-300 underline-offset-2 hover:text-ink-800">
        Données et sources
      </RouterLink>
    </footer>
    <AppTabBar />
  </div>
</template>

<style>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.12s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .fade-enter-active,
  .fade-leave-active {
    transition: none;
  }
}
</style>
