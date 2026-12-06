import { createRouter, createWebHashHistory } from 'vue-router'
import HomeView from '@/views/HomeView.vue'

/**
 * Historique « hash » (#/accords/C) : l'application fonctionne sur n'importe
 * quel hébergement statique, sans réécriture d'URL côté serveur.
 */
export const router = createRouter({
  history: createWebHashHistory(),
  scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
  routes: [
    { path: '/', name: 'home', component: HomeView, meta: { title: 'Accueil' } },
    { path: '/accords', name: 'chords', component: () => import('@/views/ChordsView.vue'), meta: { title: 'Accords' } },
    {
      path: '/accords/:name',
      name: 'chord',
      component: () => import('@/views/ChordDetailView.vue'),
      props: true,
      meta: { title: 'Accord' },
    },
    { path: '/transposition', name: 'transposer', component: () => import('@/views/TransposerView.vue'), meta: { title: 'Transposition' } },
    { path: '/gammes', name: 'scales', component: () => import('@/views/ScalesView.vue'), meta: { title: 'Gammes' } },
    { path: '/favoris', name: 'favorites', component: () => import('@/views/FavoritesView.vue'), meta: { title: 'Favoris' } },
    { path: '/a-propos', name: 'about', component: () => import('@/views/AboutView.vue'), meta: { title: 'Données et sources' } },
    { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('@/views/NotFoundView.vue'), meta: { title: 'Page introuvable' } },
  ],
})

router.afterEach((to) => {
  const title = typeof to.meta.title === 'string' ? to.meta.title : ''
  document.title = title && to.name !== 'home' ? `${title} · Guitar Library` : 'Guitar Library'
})
