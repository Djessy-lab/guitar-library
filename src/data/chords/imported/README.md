# Données importées

Ce dossier reçoit les fichiers produits par `npm run data:import`.
Chaque fichier `<source>.json` suit le format commun (`ChordDataFile`, voir `src/types/chord.ts`)
et ne contient que des positions **validées par le moteur** (notes de l'accord uniquement,
notes obligatoires présentes, basse correcte).

Il est vide par défaut : aucune donnée externe n'est livrée sans que vous ayez
vérifié vous-même la licence de la source (voir `docs/DATA_SOURCES.md`).
