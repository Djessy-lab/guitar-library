import { shallowRef, ref } from 'vue'
import type { ChordDataFile } from '@/types/chord'
import { ChordRepository } from '@/services/library/chordRepository'

/**
 * Chargement (paresseux, une seule fois) des fichiers JSON de la bibliothèque :
 *  - src/data/chords/generated.json : positions calculées par le moteur ;
 *  - src/data/chords/imported/*.json : positions importées et vérifiées.
 * Vite les découpe en fichiers séparés, chargés à la première utilisation.
 */
const loaders = import.meta.glob<ChordDataFile>('../data/chords/**/*.json', { import: 'default' })

const repository = shallowRef<ChordRepository | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
let pending: Promise<ChordRepository> | null = null

async function load(): Promise<ChordRepository> {
  if (repository.value) return repository.value
  if (pending) return pending
  loading.value = true
  error.value = null
  pending = Promise.all(Object.values(loaders).map((l) => l()))
    .then((files) => {
      const repo = new ChordRepository(files)
      if (repo.report.rejected.length) {
        console.warn(`[Guitar Library] ${repo.report.rejected.length} position(s) ignorée(s) au chargement`, repo.report.rejected)
      }
      repository.value = repo
      return repo
    })
    .catch((e: unknown) => {
      error.value = e instanceof Error ? e.message : 'Erreur inconnue'
      pending = null
      throw e
    })
    .finally(() => {
      loading.value = false
    })
  return pending
}

export function useChordLibrary() {
  if (!repository.value && !pending) load().catch(() => undefined)
  return {
    repository,
    loading,
    error,
    reload: () => load().catch(() => undefined),
  }
}
