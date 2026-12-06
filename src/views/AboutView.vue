<script setup lang="ts">
import { computed } from 'vue'
import StatusBadge from '@/components/common/StatusBadge.vue'
import { useChordLibrary } from '@/composables/useChordLibrary'
import { usePreferences } from '@/composables/usePreferences'
import SegmentedControl from '@/components/common/SegmentedControl.vue'

const { repository } = useChordLibrary()
const { prefs } = usePreferences()
const sources = computed(() => repository.value?.loadedSources ?? [])
const report = computed(() => repository.value?.report ?? null)
const showNotesOptions = [
  { value: 'yes', label: 'Afficher' },
  { value: 'no', label: 'Masquer' },
] as const
const showNotes = computed({
  get: () => (prefs.showNotes ? 'yes' : 'no'),
  set: (v: 'yes' | 'no') => (prefs.showNotes = v === 'yes'),
})
</script>

<template>
  <div class="page max-w-3xl">
    <h1 class="text-2xl font-semibold tracking-tight sm:text-3xl">Données et sources</h1>

    <section class="mt-8 space-y-4" aria-labelledby="status-title">
      <h2 id="status-title" class="section-title">Provenance des positions</h2>
      <ul class="space-y-3 text-sm text-ink-700">
        <li class="flex gap-3"><StatusBadge status="verified" /> Importée d’une source documentée (licence vérifiée), puis validée par le moteur.</li>
        <li class="flex gap-3"><StatusBadge status="generated" /> Calculée par le moteur. Notes justes, doigté jouable à 4 doigts, mais non vérifiée par un guitariste.</li>
        <li class="flex gap-3"><StatusBadge status="theory-only" /> Accord reconnu par le moteur, sans aucun doigté disponible.</li>
      </ul>
    </section>

    <section class="card mt-8 p-5" aria-labelledby="loaded-title">
      <h2 id="loaded-title" class="section-title mb-3">Fichiers chargés</h2>
      <ul class="divide-y divide-ink-100 text-sm">
        <li v-for="s in sources" :key="s.id" class="py-3">
          <div class="flex items-center justify-between gap-2">
            <span class="font-medium">{{ s.name }}</span>
            <StatusBadge :status="s.status" />
          </div>
          <p class="mt-1 text-ink-500">Licence : {{ s.license }}</p>
          <p v-if="s.attribution" class="mt-1 text-ink-500">{{ s.attribution }}</p>
          <p class="mt-1 text-xs text-ink-400">Constitué le {{ new Date(s.importedAt).toLocaleDateString('fr-FR') }}</p>
        </li>
      </ul>
      <p v-if="report" class="mt-3 text-xs text-ink-500">
        {{ report.chords }} accords, {{ report.positions }} positions chargées<template v-if="report.rejected.length">, {{ report.rejected.length }} ignorées (incohérentes avec le moteur)</template>.
      </p>
    </section>

    <section class="mt-8 space-y-3 text-sm leading-relaxed text-ink-700" aria-labelledby="engine-title">
      <h2 id="engine-title" class="section-title">Comment fonctionne le moteur</h2>
      <p>
        Chaque accord est calculé à partir de sa fondamentale et de sa formule d’intervalles (par exemple 1 – ♭3 – 5 – ♭7 pour un accord mineur 7).
        Les notes sont orthographiées degré par degré : Fa# mineur 7 donne Fa# – La – Do# – Mi, jamais Sol♭ – La – Ré♭ – Mi.
      </p>
      <p>
        Toute position, importée ou générée, est contrôlée. Elle ne doit contenir que des notes de l’accord, toutes les notes obligatoires
        doivent être présentes et la basse doit être correcte. Une position qui ne passe pas ce contrôle n’est jamais affichée.
      </p>
      <p>Tout fonctionne hors ligne. Les favoris et préférences restent dans le stockage local de ce navigateur, sans compte ni serveur.</p>
    </section>

    <section class="card mt-8 p-5" aria-labelledby="prefs-title">
      <h2 id="prefs-title" class="section-title mb-3">Préférences d’affichage</h2>
      <div class="flex items-center justify-between gap-4 text-sm">
        <span>Noms des notes à côté des diagrammes</span>
        <SegmentedControl v-model="showNotes" :options="showNotesOptions" label="Noms des notes sur les diagrammes" size="sm" />
      </div>
    </section>
  </div>
</template>
