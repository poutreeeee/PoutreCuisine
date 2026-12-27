# PoutreCuisine

Application web mobile qui génère des repas et leur liste de courses sans dépasser un budget, selon le magasin (Lidl, E.Leclerc, Carrefour, Auchan). Tout se passe dans le navigateur : pas de compte, pas de serveur, sauvegarde en `localStorage`. Après une première visite, l'app s'ouvre aussi sans réseau.

## Fonctions

- **Plan de repas** selon le budget, le magasin, le nombre de repas et de personnes, et des filtres (riche en protéines, végétarien, rapide).
- **Portions par recette** : boutons − / + sur chaque carte pour cuisiner un plat en plusieurs repas.
- **Déjà chez moi** : les ingrédients cochés sortent du budget et passent dans « Déjà en stock ».
- **Prix corrigés** : toucher un prix dans la liste l'enregistre pour ce magasin ; il remplace l'estimation dans les plans suivants.
- **Articles hors repas** (lessive, eau…) avec prix facultatif et rayon. Leur prix est compté dans le budget.
- **Macros** facultatives (kcal, protéines, glucides, lipides) par recette, par repas et par jour, avec objectifs.
- **Partage** par le menu du téléphone, ou copie de la liste.
- **Réinitialiser la semaine** efface les repas, les articles ajoutés et les cases cochées, et garde les prix corrigés, les objectifs et le stock.

## Lancer en local

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # tests de l'algorithme et des données
npm run build    # version de production dans dist/
npm run preview  # http://localhost:4173/PoutreCuisine/ (avec le mode hors ligne)
```

## Comment le budget est calculé

- Les recettes sont écrites pour une portion, puis multipliées par le nombre de portions.
- Les quantités sont additionnées entre toutes les recettes, **puis** arrondies au conditionnement vendu : trois recettes à 100 g de pâtes demandent un seul paquet de 500 g.
- Le budget porte sur ce panier réel, paquets entiers compris, plus les articles hors repas. Le stock, le sel et le poivre ne sont pas comptés.
- « Économie estimée » : différence avec le prix des mêmes repas si on faisait les courses recette par recette.
- Si le budget est trop bas, l'app calcule le panier le moins cher possible et l'affiche.
- Une recette ne revient plusieurs fois que si les filtres laissent moins de recettes que de repas demandés.
- Avec un objectif de protéines ou le filtre « Riche en protéines », l'app compare plusieurs plans dans le budget et garde celui qui donne le plus de protéines par euro, en visant l'objectif.

## Modifier les données

- `src/data/ingredients.json` : prix par magasin, rayon, conditionnement (`pack.size` est exprimé dans l'unité `unit`) et valeurs nutritionnelles (`nutrition`, pour 100 g ou 100 ml ; pour **une unité** si l'ingrédient se compte en pièces, tranches, gousses ou cubes).
- `src/data/recipes.json` : quantités **pour une portion**, dans l'unité de l'ingrédient. L'étiquette `rapide` est réservée aux recettes de moins de 20 minutes, `proteine` à celles d'au moins 30 g de protéines par portion.

Les prix et les valeurs nutritionnelles sont des estimations. `npm test` signale un ingrédient inconnu, un prix manquant ou une étiquette incohérente.

## Hors ligne

`service-worker.config.js` écrit `dist/sw.js` à chaque build, avec la liste et l'empreinte des fichiers. Une nouvelle version publiée est téléchargée en arrière-plan et s'affiche à l'ouverture suivante.

## Déploiement

Chaque push sur `main` lance `.github/workflows/deploy.yml` : tests, build, puis mise en ligne sur GitHub Pages. Le chemin de base est déduit du nom du dépôt dans `vite.config.js`.
