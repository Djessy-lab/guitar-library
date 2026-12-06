# Guitar Library

Encyclopédie interactive des accords de guitare. Elle fonctionne entièrement en local : pas de backend, pas de base de données, aucune API à l'exécution.

Vue 3 (Composition API) · TypeScript strict · Tailwind CSS · Vite · Vue Router · Lucide

## Démarrage

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # tests unitaires (Vitest)
npm run build        # contrôle des types (vue-tsc) + build de production dans dist/
```

`dist/` est un site statique (routes en mode hash). Il s'héberge n'importe où : GitHub Pages, Netlify, un simple dossier.

## Fonctionnalités

- **Accords** : 40 formules couvrant les 17 familles demandées × 12 fondamentales, plus les renversements (C/E). La recherche accepte la notation française et internationale (« Do majeur 7 », « Cmaj7 », « Fa dièse mineur 7 », « Sib », « Lam », « Fadd9 »…). Filtres par famille, tonalité, difficulté, nombre de positions et données vérifiées.
- **Diagrammes SVG** à six cordes : corde grave en haut, cordes numérotées de 6 à 1, frettes verticales, doigts 1–4, cordes à vide et étouffées, barrés, case de départ, notes jouées. Un clic sur une position l'agrandit.
- **Transposition** de progressions complètes : ±11 demi-tons ou tonalité de destination, notation FR/EN, dièses ou bémols, qualité et basse conservées. Les diagrammes sont recalculés pour chaque accord transposé.
- **Gammes** : majeure, mineures naturelle/harmonique/mélodique, pentatoniques, blues et 7 modes. Notes, intervalles, manche SVG avec positions, accords associés (triades et 7es, chiffrage romain), armure et relative.
- **Favoris** : accords, positions, gammes et progressions, conservés dans `localStorage`.

## Données

Chaque position affiche son statut : **vérifiée** (importée et validée), **générée** (calculée par le moteur) ou **théorique** (accord reconnu, sans doigté).

La bibliothèque livrée ne contient que des positions **générées**. Les sources externes n'ont pas pu être téléchargées pendant le développement. Pour ajouter des positions vérifiées :

```bash
# 1. Vérifier la licence (docs/DATA_SOURCES.md)
# 2. Télécharger lib/guitar.json depuis https://github.com/tombatossals/chords-db
npm run data:import -- --chords-db chemin/vers/guitar.json
# → src/data/chords/imported/chords-db.json + data-reports/chords-db-report.json
```

Après une modification du générateur ou des formules : `npm run data:generate`.

## Documentation

- [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md) : analyse des sources, licences, pipeline d'import, limites
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) : architecture, format JSON commun, générateur, transposition

## Ajouter une formule d'accord

Ajoutez une entrée dans `src/data/chord-formulas.json` (intervalles, intervalles optionnels, alias), puis lancez `npm test` et `npm run data:generate`. Le moteur, la recherche, la transposition et le générateur la prennent en compte automatiquement.
