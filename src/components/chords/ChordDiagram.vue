<script setup lang="ts">
import { computed, useId } from 'vue'
import type { BuiltChord, ChordPosition } from '@/types/chord'
import type { Notation } from '@/types/music'
import { describePosition, positionToText } from '@/services/guitar/positionDescription'
import { diagramLayout } from '@/services/guitar/diagramLayout'

/**
 * Diagramme d'accord SVG réutilisable.
 * Six cordes horizontales (corde 6 grave en haut, corde 1 aiguë en bas),
 * frettes verticales, doigts numérotés 1–4, cordes à vide (○) et étouffées (×),
 * position sur le manche (numéro de case) et notes jouées à droite.
 */
const props = withDefaults(
  defineProps<{
    position: ChordPosition
    chord?: BuiltChord | null
    notation?: Notation
    showNotes?: boolean
    compact?: boolean
    title?: string
  }>(),
  { chord: null, notation: 'fr', showNotes: true, compact: false, title: '' },
)

const uid = useId()
const strings = computed(() => describePosition(props.position, props.chord, props.notation))
const layout = computed(() => diagramLayout(props.position, strings.value, { showNotes: props.showNotes, compact: props.compact }))
const description = computed(() => positionToText(strings.value))
const fontSize = computed(() => (props.compact ? 9 : 10))
</script>

<template>
  <svg
    :viewBox="`0 0 ${layout.width} ${layout.height}`"
    class="block h-auto w-full select-none"
    role="img"
    :aria-labelledby="`${uid}-t ${uid}-d`"
    font-family="Inter Variable, Inter, system-ui, sans-serif"
  >
    <title :id="`${uid}-t`">{{ title || 'Diagramme d’accord' }}</title>
    <desc :id="`${uid}-d`">{{ description }}</desc>

    <!-- Repères d'incrustation, très discrets -->
    <g fill="#e3e0da">
      <template v-for="inlay in layout.inlays" :key="`i${inlay.x}`">
        <circle v-if="!inlay.double" :cx="inlay.x" :cy="layout.strings[2]!.y + (layout.strings[3]!.y - layout.strings[2]!.y) / 2" r="3" />
        <template v-else>
          <circle :cx="inlay.x" :cy="layout.strings[1]!.y + (layout.strings[2]!.y - layout.strings[1]!.y) / 2" r="3" />
          <circle :cx="inlay.x" :cy="layout.strings[3]!.y + (layout.strings[4]!.y - layout.strings[3]!.y) / 2" r="3" />
        </template>
      </template>
    </g>

    <!-- Frettes (verticales) et sillet -->
    <line
      v-for="(fret, i) in layout.frets"
      :key="`f${i}`"
      :x1="fret.x"
      :x2="fret.x"
      :y1="layout.strings[0]!.y"
      :y2="layout.strings[5]!.y"
      :stroke="fret.isNut ? '#2f2c28' : '#cdc8bf'"
      :stroke-width="fret.isNut ? 4 : 1.25"
      stroke-linecap="round"
    />

    <!-- Cordes (horizontales), plus épaisses côté grave -->
    <g>
      <line
        v-for="s in layout.strings"
        :key="`s${s.number}`"
        :x1="layout.frets[0]!.x"
        :x2="layout.frets[layout.frets.length - 1]!.x"
        :y1="s.y"
        :y2="s.y"
        stroke="#7a7368"
        :stroke-width="0.8 + (s.number - 1) * 0.18"
      />
    </g>

    <!-- Numéros de cordes 6 → 1 -->
    <text
      v-for="s in layout.strings"
      :key="`n${s.number}`"
      :x="layout.stringNumberX"
      :y="s.y"
      dominant-baseline="central"
      :font-size="fontSize - 1"
      fill="#a29b8f"
    >
      {{ s.number }}
    </text>

    <!-- Cordes à vide et étouffées -->
    <circle
      v-for="m in layout.openMarkers"
      :key="`o${m.y}`"
      :cx="m.x"
      :cy="m.y"
      r="4.5"
      fill="white"
      :stroke="m.isRoot ? '#1e5e52' : '#48433d'"
      stroke-width="1.5"
    />
    <g v-for="m in layout.mutedMarkers" :key="`x${m.y}`" stroke="#7a7368" stroke-width="1.5" stroke-linecap="round">
      <line :x1="m.x - 4" :y1="m.y - 4" :x2="m.x + 4" :y2="m.y + 4" />
      <line :x1="m.x - 4" :y1="m.y + 4" :x2="m.x + 4" :y2="m.y - 4" />
    </g>

    <!-- Barrés -->
    <rect
      v-for="(b, i) in layout.barres"
      :key="`b${i}`"
      :x="b.x - layout.dotRadius"
      :y="b.y1 - layout.dotRadius"
      :width="layout.dotRadius * 2"
      :height="b.y2 - b.y1 + layout.dotRadius * 2"
      :rx="layout.dotRadius"
      fill="#2f2c28"
    />

    <!-- Doigts -->
    <g v-for="d in layout.dots" :key="`d${d.string}`">
      <circle :cx="d.x" :cy="d.y" :r="layout.dotRadius" :fill="d.isRoot ? '#1e5e52' : '#2f2c28'" />
      <text
        v-if="d.finger > 0"
        :x="d.x"
        :y="d.y"
        text-anchor="middle"
        dominant-baseline="central"
        :font-size="fontSize + 1"
        font-weight="600"
        fill="white"
      >
        {{ d.finger === 5 ? 'P' : d.finger }}
      </text>
    </g>

    <!-- Position sur le manche -->
    <text
      v-for="l in layout.fretLabels"
      :key="`l${l.x}`"
      :x="l.x"
      :y="layout.height - 6"
      text-anchor="middle"
      :font-size="fontSize"
      :font-weight="position.baseFret > 1 ? 600 : 400"
      :fill="position.baseFret > 1 ? '#2f2c28' : '#a29b8f'"
    >
      {{ position.baseFret > 1 ? `case ${l.label}` : l.label }}
    </text>

    <!-- Notes jouées -->
    <text
      v-for="n in layout.noteLabels"
      :key="`t${n.y}`"
      :x="n.x"
      :y="n.y"
      dominant-baseline="central"
      :font-size="fontSize"
      :font-weight="n.isRoot ? 700 : 500"
      :fill="n.isRoot ? '#1e5e52' : '#5e5850'"
    >
      {{ n.text }}
    </text>
  </svg>
</template>
