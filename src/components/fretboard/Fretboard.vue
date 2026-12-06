<script setup lang="ts">
import { computed, useId } from 'vue'
import type { NeckMark } from '@/services/guitar/scaleNeck'

/**
 * Manche de guitare SVG (vue d'ensemble) pour les gammes.
 * Cordes horizontales (corde 6 en haut), frettes verticales, case 0 = cordes à vide.
 * Les notes hors de la fenêtre sélectionnée sont atténuées.
 */
const props = withDefaults(
  defineProps<{
    marks: NeckMark[]
    frets?: number
    /** Fenêtre mise en avant (position de jeu), ou null pour tout le manche. */
    window?: { from: number; to: number } | null
    labelMode?: 'note' | 'interval'
    title?: string
  }>(),
  { frets: 15, window: null, labelMode: 'note', title: 'Manche de guitare' },
)

const uid = useId()
const TOP = 22
const SPACING = 26
const OPEN_COL = 34
const LEFT = 22
const FRET_W = 52
const width = computed(() => LEFT + OPEN_COL + props.frets * FRET_W + 12)
const height = TOP + SPACING * 5 + 30
const yOf = (s: number) => TOP + (5 - s) * SPACING
/** Centre horizontal d'une case (0 = à vide, à gauche du sillet). */
const xOf = (fret: number) => (fret === 0 ? LEFT + OPEN_COL / 2 : LEFT + OPEN_COL + (fret - 0.5) * FRET_W)
const nutX = LEFT + OPEN_COL
const INLAYS = [3, 5, 7, 9, 15, 17, 19, 21]

const inWindow = (fret: number) => !props.window || (fret >= props.window.from && fret <= props.window.to)
const visibleMarks = computed(() => props.marks.filter((m) => m.fret <= props.frets))
const windowRect = computed(() => {
  if (!props.window) return null
  const x1 = props.window.from === 0 ? LEFT : nutX + (props.window.from - 1) * FRET_W
  const x2 = nutX + Math.min(props.window.to, props.frets) * FRET_W
  return { x: x1, width: x2 - x1 }
})
const description = computed(
  () =>
    `${visibleMarks.value.length} notes affichées` +
    (props.window ? `, position mise en avant de la case ${props.window.from} à ${props.window.to}` : ''),
)
</script>

<template>
  <div class="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0" tabindex="0" :aria-label="`${title} (défilement horizontal)`">
    <svg
      :viewBox="`0 0 ${width} ${height}`"
      class="h-auto min-w-[760px] max-w-none sm:min-w-0 sm:w-full"
      role="img"
      :aria-labelledby="`${uid}-t ${uid}-d`"
      font-family="Inter Variable, Inter, system-ui, sans-serif"
    >
      <title :id="`${uid}-t`">{{ title }}</title>
      <desc :id="`${uid}-d`">{{ description }}</desc>

      <rect v-if="windowRect" :x="windowRect.x" :y="TOP - 14" :width="windowRect.width" :height="SPACING * 5 + 28" rx="10" fill="#effaf7" />

      <!-- Repères -->
      <g fill="#e3e0da">
        <circle v-for="f in INLAYS.filter((i) => i <= frets)" :key="`in${f}`" :cx="xOf(f)" :cy="yOf(2.5)" r="4" />
        <template v-if="frets >= 12">
          <circle :cx="xOf(12)" :cy="yOf(1.5)" r="4" />
          <circle :cx="xOf(12)" :cy="yOf(3.5)" r="4" />
        </template>
      </g>

      <!-- Frettes -->
      <line
        v-for="f in frets + 1"
        :key="`f${f}`"
        :x1="nutX + (f - 1) * FRET_W"
        :x2="nutX + (f - 1) * FRET_W"
        :y1="yOf(0)"
        :y2="yOf(5)"
        :stroke="f === 1 ? '#2f2c28' : '#cdc8bf'"
        :stroke-width="f === 1 ? 4 : 1.25"
      />
      <!-- Cordes -->
      <line
        v-for="s in 6"
        :key="`s${s}`"
        :x1="LEFT"
        :x2="nutX + frets * FRET_W"
        :y1="yOf(s - 1)"
        :y2="yOf(s - 1)"
        stroke="#7a7368"
        :stroke-width="0.8 + (6 - s) * 0.18"
      />
      <!-- Numéros de cordes -->
      <text v-for="s in 6" :key="`sn${s}`" x="4" :y="yOf(s - 1)" dominant-baseline="central" font-size="10" fill="#a29b8f">{{ 7 - s }}</text>
      <!-- Numéros de cases -->
      <text
        v-for="f in frets"
        :key="`fn${f}`"
        :x="xOf(f)"
        :y="height - 8"
        text-anchor="middle"
        font-size="10"
        :fill="[3, 5, 7, 9, 12, 15].includes(f) ? '#5e5850' : '#cdc8bf'"
      >
        {{ f }}
      </text>

      <!-- Notes de la gamme -->
      <g v-for="m in visibleMarks" :key="`m${m.string}-${m.fret}`" :opacity="inWindow(m.fret) ? 1 : 0.28">
        <circle :cx="xOf(m.fret)" :cy="yOf(m.string)" r="10.5" :fill="m.isRoot ? '#1e5e52' : 'white'" :stroke="m.isRoot ? '#1e5e52' : '#48433d'" stroke-width="1.25" />
        <text
          :x="xOf(m.fret)"
          :y="yOf(m.string)"
          text-anchor="middle"
          dominant-baseline="central"
          :font-size="labelMode === 'note' && m.label.length > 3 ? 7.5 : 9"
          font-weight="600"
          :fill="m.isRoot ? 'white' : '#2f2c28'"
        >
          {{ labelMode === 'note' ? m.label : m.interval }}
        </text>
      </g>
    </svg>
  </div>
</template>
