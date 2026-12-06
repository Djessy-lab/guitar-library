import '@fontsource-variable/inter'
import './assets/main.css'
import { createApp } from 'vue'
import App from './App.vue'
import { router } from './router'

const app = createApp(App)
app.config.errorHandler = (err, _instance, info) => {
  // Les erreurs restent visibles en console ; l'interface affiche un état d'erreur local.
  console.error('[Guitar Library]', info, err)
}
app.use(router).mount('#app')
