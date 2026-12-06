<script setup lang="ts">
import { RouterLink } from 'vue-router'
import StateMessage from '@/components/common/StateMessage.vue'
</script>

<template>
  <div class="page">
    <StateMessage kind="empty" title="Page introuvable" description="Le lien est peut-être incomplet.">
      <RouterLink to="/" class="btn-secondary">Retour à l’accueil</RouterLink>
    </StateMessage>
  </div>
</template>
