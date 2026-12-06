# Sources de données : analyse et faisabilité

Analyse réalisée le 5 décembre 2026. Les licences peuvent évoluer : **revérifiez-les avant chaque import**.

## Synthèse

| Source demandée | Statut | Format | Licence | Intégration |
|---|---|---|---|---|
| Open Guitar Chords (`openguitarchords.com/data`) | **Introuvable**. Aucun résultat de recherche, page non indexée | — | — | Impossible |
| GuitarTheory (`guitartheory.com/how-to-use`) | **Introuvable**. Aucun dataset ni API trouvés | — | — | Impossible |
| Fretwork Guitar Dataset (`guitarfretwork.com/data/`) | **Introuvable** | — | — | Impossible |
| chords-db (lien `findanapi.com/apis/chords-db`) | Disponible sur GitHub et npm (`@tombatossals/chords-db`) | JSON (`lib/guitar.json`) | MIT d'après le dépôt (à confirmer dans le fichier `LICENSE`) | **Importeur fourni** |
| Uberchord API (`api.uberchord.com`) | Documentation en ligne, disponibilité du service non garantie | REST/JSON | **Aucune licence publiée** | Importeur fourni, **usage personnel uniquement** |
| UCI « Guitar Chords finger positions » (découverte pendant l'analyse) | Disponible | CSV, 2 633 accords | CC BY 4.0 | **Inexploitable pour les diagrammes** (voir ci-dessous) |

Note : le lien « Uberchord » du cahier des charges pointe en réalité vers la fiche de **chords-db**. Les deux sources sont traitées séparément.

## Détail

### chords-db (recommandée)
- Dépôt : https://github.com/tombatossals/chords-db, fichier `lib/guitar.json`.
- Structure : `chords[clé][]` → `{ key, suffix, positions: [{ frets, fingers, baseFret, barres, capo, midi }] }`.
- Points d'attention gérés par l'importeur :
  - les frettes sont **relatives** à `baseFret`. Elles sont converties en frettes absolues (`absolue = baseFret + f − 1`) ;
  - `-1` signifie une corde étouffée (`null` dans notre format) ;
  - les suffixes sont mappés vers nos formules (`CHORDS_DB_SUFFIXES`). Les suffixes inconnus sont comptés dans le rapport, jamais devinés ;
  - les accords à basse (`/E`, `m/B`) sont pris en charge.
- Attribution à conserver : « Données de doigtés issues de chords-db, © contributeurs de chords-db, licence MIT ». Elle est affichée dans la page *Données et sources* de l'application.

### Uberchord
- Format : `{ strings: "X 3 2 0 1 0", fingering: "X 3 2 X 1 X", chordName: "C,,," }`.
- L'ordre des cordes n'est pas formellement documenté. L'importeur teste les deux sens et ne garde que celui que le moteur valide.
- **Pas de licence publiée** : les données sont marquées « licence inconnue ». Ne les redistribuez pas sans accord écrit de l'éditeur. L'application n'appelle jamais l'API à l'exécution.

### UCI « Guitar Chords finger positions » (DOI 10.24432/C5RG8K)
- La colonne `FINGER_POSITIONS` contient les **numéros de doigts** (x, 0, 1–4), pas les numéros de frettes.
- On ne peut pas reconstruire un diagramme fiable sans les frettes. La source n'est donc pas importée, pour ne pas inventer de positions.

## Pipeline d'import

```
fichier source ──► importeur (chordsDb.ts / uberchord.ts)
                    │  conversion vers le format commun
                    │  validation par le moteur (analyzePosition) :
                    │    · notes jouées ⊂ notes de l'accord
                    │    · notes obligatoires présentes
                    │    · basse = fondamentale (sinon reclassé en renversement C → C/E)
                    │    · doigté plausible (sinon recalculé)
                    ▼
src/data/chords/imported/<source>.json   (positions « verified »)
data-reports/<source>-report.json        (rejets, suffixes inconnus, statistiques)
```

Le dépôt d'accords revalide aussi chaque position **au chargement**. Un fichier modifié à la main ne peut pas injecter de doigté faux.

## Statuts affichés dans l'application

| Statut | Signification |
|---|---|
| **Vérifiée** | Importée d'une source documentée et validée par le moteur |
| **Générée** | Calculée par le générateur du projet : juste sur le plan harmonique et jouable à 4 doigts, mais pas relue par un guitariste |
| **Théorique** | Accord reconnu par le moteur, sans aucun doigté disponible |

## Limites actuelles

- Aucune source externe n'a pu être téléchargée depuis l'environnement de développement (pas d'accès réseau). La bibliothèque livrée contient donc **uniquement des positions générées** (480 accords, environ 4 700 positions). Les positions vérifiées apparaissent dès que vous lancez `npm run data:import`.
- Seul l'accordage standard est pris en charge.
