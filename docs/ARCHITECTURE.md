# Architecture technique

## Principes

1. **Théorie d'abord, texte jamais.** Une note est une lettre et une altération (`{ letter: 'F', accidental: 1 }`). On en déduit une classe de hauteur (0–11). Un accord est une fondamentale avec une formule d'intervalles (`["1","b3","5","b7"]`). L'orthographe se calcule par degré : F#m7 donne Fa# La Do# Mi, jamais Solb.
2. **Logique métier hors des composants.** Tout ce qui est musical vit dans `src/services/` (TypeScript pur, testé). Les composables font le lien avec Vue, et les composants ne font qu'afficher.
3. **Aucune donnée inventée.** Chaque position porte un statut (`verified` / `generated`) et une source. Les accords sans doigté sont signalés comme `theory-only`.
4. **100 % local.** Données JSON dans `src/data/`, chargées à la demande (`import.meta.glob`). Préférences, favoris et historique sont dans `localStorage`.

## Arborescence

```
src/
  types/            music.ts, chord.ts, scale.ts : types et format JSON commun
  data/
    chord-formulas.json   40 formules, 17 familles, alias FR/EN
    scale-formulas.json   14 gammes et modes
    chords/generated.json positions pré-calculées (npm run data:generate)
    chords/imported/      positions vérifiées (npm run data:import)
  services/
    theory/         moteur indépendant de l'UI
      notes.ts          classes de hauteur, enharmonie, parsing et formatage FR/EN
      intervals.ts      intervalles (jetons, noms français, calcul entre notes)
      chords.ts         formules, parseur d'accords FR/EN, construction, identification
      scales.ts         gammes, accords diatoniques, chiffrage romain, armures, tonalités
      transposition.ts  transposition d'accords et de progressions, tonalité devinée
    guitar/
      fretboard.ts          accordage, notes du manche, validation d'un doigté
      chordGenerator.ts     générateur de positions et attribution des doigts
      diagramLayout.ts      géométrie du diagramme SVG (testable sans DOM)
      positionDescription.ts notes et intervalles par corde d'une position
      scaleNeck.ts          notes d'une gamme sur le manche, positions (boîtes)
    library/
      chordRepository.ts    fusion importé + généré, filtres, disponibilité
      search.ts             recherche tolérante (FR/EN, noms partiels)
      serialization.ts      conversion vers et depuis le format JSON commun
      importers/            chords-db, Uberchord, validation commune
  composables/      useChordLibrary, useTransposer, useFavorites, usePreferences, useRecent
  components/
    chords/         ChordDiagram (SVG), ChordCard, ChordPositions, ChordSearch
    fretboard/      Fretboard (manche SVG des gammes)
    common/         en-tête, barre d'onglets mobile, modale, badges, contrôles
  views/            Home, Chords, ChordDetail, Transposer, Scales, Favorites, About, NotFound
  router/           routes en mode hash (hébergement statique sans configuration)
  utils/storage.ts  accès sûr à localStorage (navigation privée, quota)
scripts/            generate-library.ts, import-data.ts
tests/              tests unitaires du moteur, du générateur et des importeurs
```

## Format JSON commun (amélioré par rapport au cahier des charges)

```jsonc
{
  "source": { "id": "chords-db", "name": "…", "url": "…", "license": "MIT",
              "attribution": "…", "importedAt": "2026-…", "status": "verified" },
  "chords": [{
    "id": "c-sharp-m7", "symbol": "C#m7", "root": "C#", "formulaId": "m7",
    "bass": "E",                       // optionnel (renversements)
    "notes": ["C#", "E", "G#", "B"], "intervals": [0, 3, 7, 10],
    "positions": [{
      "frets":   [null, 4, 6, 4, 5, 4],   // ABSOLUES, index 0 = corde 6 (Mi grave)
      "fingers": [0, 1, 3, 1, 2, 1],
      "barres":  [{ "fret": 4, "fromString": 1, "toString": 5, "finger": 1 }],
      "baseFret": 4, "difficulty": "intermediate"
    }]
  }]
}
```

Différences avec l'exemple fourni :
- frettes **absolues** : pas d'ambiguïté avec `baseFret` ;
- barrés explicites, utiles au dessin du diagramme ;
- `source` et `status` au niveau du fichier, pour la traçabilité et les licences ;
- `formulaId` plutôt que `quality` libre : lien direct avec le moteur.

## Générateur de positions

Le générateur parcourt le manche par fenêtres de 4 cases. Pour chaque corde, il essaie trois options : étouffée, à vide, ou une case dont la note appartient à l'accord. Il garde les combinaisons qui :
- contiennent toutes les notes obligatoires de la formule (la quinte, par exemple, est optionnelle dans un accord de 7e) ;
- ont la fondamentale ou la basse demandée au grave ;
- se jouent à 4 doigts, barré d'index compris, avec un écart de 4 cases au plus ;
- ont au plus une corde étouffée au milieu.

Les positions sont ensuite classées par naturel du voicing et réparties par zone du manche. Le générateur retrouve les formes de référence : Do, Sol, Lam, Mi, Ré, Mim ouverts, et les barrés Fa, Sim, Fa#m7 (voir les tests).

## Transposition

`parseProgression` découpe la saisie en conservant les séparateurs (`-`, `|`, `,`, espaces), les noms en toutes lettres (« Do majeur 7 ») et les tirets collés. Chaque accord est transposé par classe de hauteur. La formule et la basse sont conservées. L'orthographe suit, dans l'ordre :
1. la préférence explicite (dièses ou bémols) ;
2. sinon la tonalité de destination choisie ;
3. sinon la tonalité devinée puis transposée. Do majeur −1 donne ainsi Si majeur (Fa#, Sol#m), et +1 donne Réb majeur plutôt que Do# majeur.

Les diagrammes des accords transposés sont recherchés dans le dépôt, qui génère à la volée les accords absents. Si aucune position n'existe, l'interface affiche « reconnu par le moteur théorique, doigté non disponible ».
