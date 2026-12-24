# Larder

Le garde-manger qui évite le gaspillage : on note ce qu'on a, Larder signale ce qui va se perdre, propose une recette et repère les promos utiles. Site web, Android et iPhone. Gratuit, sans compte, sans IA, sans publicité.

- **Frigo** rangé par urgence, dates estimées à l'ajout, scan de codes-barres
- **87 recettes** triées selon ce qui presse, avec remplacements, régimes et allergies
- **Courses** par rayon, rangées au frigo en un bouton
- **Promos** relevées chaque matin
- Fonctionne hors connexion ; les données restent sur l'appareil

## Démarrer

Il faut [Node.js](https://nodejs.org) 24 ou plus récent.

```bash
npm install
npm run dev        # le site, avec mise à jour en direct
npm run verif      # types, tests et construction, à lancer avant chaque push
```

## Ajouter une recette

Dans [`donnees/recettes.json`](donnees/recettes.json), copiez une recette et changez-la :

```json
{
  "id": "salade-riz",
  "nom": "Salade de riz",
  "type": "salade",
  "preparation": 10,
  "cuisson": 12,
  "portions": 2,
  "saison": "ete",
  "ingredients": ["riz 150 g", "thon/jambon 140 g", "mais 100 g ?", "sel"],
  "etapes": ["Faites cuire le riz.", "Coupez le reste en dés.", "Mélangez et servez frais."]
}
```

- `type` : `plat`, `soupe`, `salade`, `petit-dejeuner`, `dessert` ou `apero`
- `saison` (facultatif) : `printemps`, `ete`, `automne` ou `hiver`
- Un ingrédient s'écrit `identifiant quantité unité`. `/` donne un remplacement possible, ` ?` à la fin le rend facultatif
- Unités : `g`, `cl`, `cs`, `cc`, `gousse`, `tranche`, `bouquet`, `sachet`, ou rien pour des pièces
- Écrivez l'ingrédient principal en premier : il pèse plus dans le classement
- Les identifiants sont dans [`donnees/ingredients.json`](donnees/ingredients.json), où l'on peut aussi en ajouter

Les allergènes et régimes se calculent seuls à partir des ingrédients. `npm test` signale toute erreur.

## D'où viennent les promos

[`scripts/promos.mjs`](scripts/promos.mjs) tourne chaque matin sur GitHub, sans IA, et écrit `promos.json` sur la branche `donnees`. Le site et les apps lisent ce fichier.

| Source | Contenu |
| --- | --- |
| Site d'Aldi | Offres officielles de la semaine, avec dates |
| [Open Prices](https://prices.openfoodfacts.org) (ODbL) | Prix en promotion relevés en magasin par des bénévoles, toutes enseignes |
| Autres enseignes | Lien vers leur catalogue officiel |

Lidl et Picard interdisent la réutilisation de leur site ; Carrefour, Intermarché, U et Netto bloquent les robots. On ne contourne pas. Pour les couvrir, il faut un accord ou un partenaire (programme d'affiliation par exemple). Avant une diffusion large, demandez aussi l'accord d'Aldi.

Une page qui change peut casser la collecte : l'app garde alors les offres encore valables, et l'onglet Actions affiche un avertissement.

## Mise en ligne

**Site.** Une seule fois : *Settings > Pages > Source : GitHub Actions*. Ensuite, chaque push sur `master` le met à jour.

**Android.** Chaque push sur `master` construit `larder.apk`, à télécharger depuis [la page de la version de test](https://github.com/Debierre-Florian/MyApp/releases/tag/android-test).

**iPhone.** Sans compte Apple : ouvrir le site dans Safari, puis Partager > Sur l'écran d'accueil (pas de rappels). Pour une vraie app, il faut un compte Apple Developer payant et un Mac ou un service de construction : `npm run mobile -- ios`, puis ouvrir `ios/App/App.xcodeproj`.

**Avant les stores.** Vérifier le nom et l'identifiant `com.debierreflorian.larder` (définitif après la première publication), créer une clé de signature privée à ne jamais mettre dans le dépôt, rédiger une politique de confidentialité et compléter le manifeste de confidentialité iOS (`UserDefaults`).

## Organisation

| Dossier | Rôle |
| --- | --- |
| `donnees/` | Recettes et ingrédients |
| `src/domaine/` | Règles : fraîcheur, choix des recettes, promos |
| `src/etat.ts` | Données de l'utilisateur, enregistrées sur l'appareil |
| `src/ecrans/`, `src/composants/`, `src/styles/` | Interface |
| `src/natif/` | Stockage et rappels des apps |
| `android/`, `ios/` | Projets natifs (Capacitor) |

L'ancienne version, avec Expo et IA, est sous l'étiquette `v1-expo`.
