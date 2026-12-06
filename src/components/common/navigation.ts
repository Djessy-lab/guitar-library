import { ArrowLeftRight, Heart, Music2, Waves } from 'lucide-vue-next'
import type { Component } from 'vue'

export interface NavItem {
  to: string
  label: string
  icon: Component
  name: string
}

/** Navigation principale (ordre imposé : Accords, Transposition, Gammes, Favoris). */
export const NAV_ITEMS: NavItem[] = [
  { to: '/accords', name: 'chords', label: 'Accords', icon: Music2 },
  { to: '/transposition', name: 'transposer', label: 'Transposition', icon: ArrowLeftRight },
  { to: '/gammes', name: 'scales', label: 'Gammes', icon: Waves },
  { to: '/favoris', name: 'favorites', label: 'Favoris', icon: Heart },
]
