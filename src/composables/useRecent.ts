import { ref, watch } from 'vue'
import { readJson, writeJson } from '@/utils/storage'

const KEY = 'recent-chords:v1'
const MAX = 12
const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string')

const recent = ref<string[]>(readJson(KEY, [], isStringArray))
watch(recent, (v) => writeJson(KEY, v), { deep: true })

/** Accords récemment consultés (symboles internationaux). */
export function useRecent() {
  const push = (symbol: string) => {
    recent.value = [symbol, ...recent.value.filter((s) => s !== symbol)].slice(0, MAX)
  }
  const clear = () => {
    recent.value = []
  }
  return { recent, push, clear }
}
