<script setup lang="ts" generic="T extends string | number">
/**
 * Contrôle segmenté accessible (groupe de boutons radio).
 * Navigation clavier : flèches gauche/droite.
 */
const props = withDefaults(
  defineProps<{
    options: ReadonlyArray<{ value: T; label: string; short?: string }>
    label: string
    size?: 'sm' | 'md'
  }>(),
  { size: 'md' },
)
const model = defineModel<T>({ required: true })

function onKey(e: KeyboardEvent, index: number) {
  const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  if (!delta) return
  e.preventDefault()
  const next = props.options[(index + delta + props.options.length) % props.options.length]
  if (next) {
    model.value = next.value
    const target = (e.currentTarget as HTMLElement).parentElement?.children[(index + delta + props.options.length) % props.options.length]
    ;(target as HTMLElement | undefined)?.focus()
  }
}
</script>

<template>
  <div role="radiogroup" :aria-label="label" class="inline-flex rounded-xl border border-ink-200 bg-ink-100/60 p-0.5">
    <button
      v-for="(opt, i) in options"
      :key="String(opt.value)"
      type="button"
      role="radio"
      :aria-checked="model === opt.value"
      :tabindex="model === opt.value ? 0 : -1"
      class="rounded-[10px] font-medium transition-colors"
      :class="[
        size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-sm',
        model === opt.value ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500 hover:text-ink-800',
      ]"
      @click="model = opt.value"
      @keydown="onKey($event, i)"
    >
      <span v-if="opt.short" class="sm:hidden">{{ opt.short }}</span>
      <span :class="opt.short ? 'hidden sm:inline' : ''">{{ opt.label }}</span>
    </button>
  </div>
</template>
