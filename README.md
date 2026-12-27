# PoutreCuisine

Application web mobile qui génère des repas et leur liste de courses sans dépasser un budget, selon le magasin (Lidl, E.Leclerc, Carrefour, Auchan). Tout se passe dans le navigateur : pas de compte, pas de serveur, sauvegarde en `localStorage`.

## Lancer en local

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # tests de l'algorithme et des données
npm run build    # version de production dans dist/
```

## Comment le budget est calculé

- Les recettes sont écrites pour une portion, puis multipliées par le nombre de personnes.
- Les quantités sont additionnées entre toutes les recettes, **puis** arrondies au conditionnement vendu : trois recettes à 100 g de pâtes demandent un seul paquet de 500 g.
- Le budget porte sur ce panier réel, paquets entiers compris. Le sel et le poivre ne sont pas comptés.
- « Économie estimée » : différence avec le prix des mêmes repas si on faisait les courses recette par recette.
- Si le budget est trop bas, l'app calcule le panier le moins cher possible et l'affiche.
- Une recette ne revient plusieurs fois que si les filtres laissent moins de recettes que de repas demandés.

## Modifier les données

- `src/data/ingredients.json` : prix par magasin, rayon et conditionnement (`pack.size` est exprimé dans l'unité `unit`).
- `src/data/recipes.json` : quantités **pour une portion**, dans l'unité de l'ingrédient. L'étiquette `rapide` est réservée aux recettes de moins de 20 minutes, `proteine` à celles d'environ 30 g de protéines ou plus par portion.

Les prix sont des estimations, à ajuster avec tes tickets de caisse. `npm test` signale un ingrédient inconnu, un prix manquant ou une étiquette incohérente.

## Déploiement

Chaque push sur `main` lance `.github/workflows/deploy.yml` : tests, build, puis mise en ligne sur GitHub Pages. Le chemin de base est déduit du nom du dépôt dans `vite.config.js`.
