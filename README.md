# PoutreCuisine

Application web mobile qui génère des repas et leur liste de courses sans dépasser un budget, selon le magasin (Lidl, E.Leclerc, Carrefour, Auchan). Tout se passe dans le navigateur : pas de compte, pas de serveur, sauvegarde en `localStorage`. Après une première visite, l'app s'ouvre aussi sans réseau.

## Fonctions

- **Jours et repas** : de 1 à 14 jours, à partir d'aujourd'hui, de demain ou de lundi, avec petit-déjeuner, déjeuner, collation et dîner au choix. Le menu porte les vrais jours et s'ouvre sur celui d'aujourd'hui. Deux repas peuvent s'échanger.
- **Deux façons de composer** : selon le budget seul, ou avec le **coach**. Un bilan (objectif, âge, taille, poids, activité) donne les besoins du jour, puis l'app choisit les plats et règle chaque assiette au gramme. On peut aussi entrer directement ses calories et ses protéines.
- **Façons de cuisiner** : plaques, four, airfryer, micro-ondes. Seules les recettes faisables avec les appareils cochés sont proposées, et la fiche recette adapte le temps et les étapes.
- **Goûts** : aliments à éviter, un par un ou par famille, et filtres (riche en protéines, végétarien, rapide). Un ingrédient facultatif que l'on n'aime pas est retiré de la recette au lieu de l'écarter. Si un repas déjà prévu contient un aliment écarté ensuite, le menu le signale.
- **Ton assiette** : dans une recette, on règle les protéines et les calories, et les quantités suivent. S'il y a du monde à table, une deuxième colonne donne le total à cuisiner.
- **Frigo** : on coche ce que l'on a, et l'app propose les recettes possibles tout de suite, des plats inventés avec ces ingrédients, puis ceux auxquels il ne manque presque rien. Un plat peut prendre la place d'un repas du menu. Les ingrédients cochés sortent du budget et passent en premier dans les menus.
- **Livre de recettes** : 193 plats à parcourir, avec recherche par nom ou par ingrédient et filtres. Un plat mis en **favori** revient plus souvent dans les menus, un plat **écarté** n'est plus proposé. Les plats du menu précédent passent après les autres.
- **En cuisine** : toucher une durée dans une étape lance un minuteur, et l'écran reste allumé tant que la recette est ouverte.
- **Prix corrigés** : toucher un prix dans la liste l'enregistre pour ce magasin ; il remplace l'estimation dans les plans suivants.
- **Articles hors repas** (lessive, eau…) avec prix facultatif et rayon. Leur prix est compté dans le budget.
- **Partage** par le menu du téléphone, ou copie de la liste.
- **Finir ma semaine** : on coche ce qu'il reste des courses, qui va dans le frigo. Les repas, les articles ajoutés et les cases cochées sont ensuite effacés ; les réglages, le bilan, les favoris et les prix corrigés restent.
- **Animations** : elles suivent le réglage de l'appareil, avec un interrupteur en bas de l'accueil.

## Lancer en local

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # tests de l'algorithme et des données
npm run build    # version de production dans dist/
npm run preview  # http://localhost:4173/PoutreCuisine/ (avec le mode hors ligne)
```

## Comment le budget est calculé

- Les recettes sont écrites pour une assiette. Celle de l'utilisateur est réglée sur ses besoins ; chaque autre convive en a une ordinaire.
- Les quantités sont additionnées entre toutes les recettes, **puis** arrondies au conditionnement vendu : trois recettes à 100 g de pâtes demandent un seul paquet de 500 g.
- Le budget porte sur ce panier réel, paquets entiers compris, plus les articles hors repas. Ce que l'on a déjà, le sel et le poivre ne sont pas comptés.
- Le **prix d'un repas** et sa moyenne ne comptent que ce qui est mangé dans une assiette. La valeur des paquets entamés est affichée à part (« Restera dans tes placards »).
- « Économisés en partageant les paquets » : différence avec le prix des mêmes repas si on faisait les courses recette par recette.
- `composeMenu` (`src/utils/planner.js`) part d'un menu au hasard et l'améliore par petits changements : tenir le budget d'abord, puis les besoins de chaque jour, puis la variété. Un plat peut revenir une deuxième fois quand le budget est serré (une troisième au petit-déjeuner et en collation), et plus souvent seulement si tes choix laissent trop peu de recettes. Le calcul tourne dans un fil séparé (`src/compose.worker.js`) pour que l'écran reste fluide.
- Si le budget est trop bas, l'app affiche le menu le moins cher qu'elle a trouvé.

## Comment le coach calcule

`src/utils/coach.js` estime la dépense du jour avec la formule de Mifflin-St Jeor, multipliée par le niveau d'activité, puis l'ajuste à l'objectif. Une perte de poids n'est jamais proposée à une personne déjà mince, et l'apport ne descend pas sous un minimum. Si on ne prévoit pas les quatre repas de la journée, le menu vise la part correspondante.

Dans une assiette (`src/utils/catalog.js`), la viande, le poisson, les œufs ou les légumineuses suivent les protéines voulues et l'accompagnement suit les calories. Les légumes ne diminuent jamais, et chaque aliment a un maximum pour que le plat reste un vrai plat. L'app s'approche donc des chiffres demandés sans toujours tomber juste.

C'est une estimation pour un adulte en bonne santé, pas un avis médical. Le bilan reste dans le navigateur.

## Modifier les données

- `src/data/ingredients.json` : prix par magasin, rayon, conditionnement (`pack.size` est exprimé dans l'unité `unit`), famille éventuelle (`family`), rôle dans l'assiette (`role` : `proteine`, `legume`, ou rien pour l'accompagnement) et valeurs nutritionnelles (`nutrition`, pour 100 g ou 100 ml ; pour **une unité** si l'ingrédient se compte en pièces, tranches, gousses ou cubes).
- `src/data/recipes.json` :
  - `ingredients` : quantités **pour une assiette**, dans l'unité de l'ingrédient ; `optional` : ceux que l'on peut retirer ;
  - dans les étapes, `[la tomate|oignon=l'oignon]` est une énumération et `{citron: et arroser de citron}` un bout de phrase : ce qui porte le nom d'un ingrédient facultatif disparaît avec lui ;
  - `slot` : `petit_dejeuner` ou `collation` ; sans lui, la recette sert au déjeuner et au dîner ;
  - `methods` : une entrée par façon de cuisiner, avec les appareils nécessaires (`with`), le temps et les étapes ;
  - `plate` : les couches du dessin de l'assiette, de bas en haut. Elles sont définies dans `src/components/food.jsx`.
- `src/utils/improvise.js` : modèles des plats inventés avec le frigo (poêlée, omelette, salade, wrap, soupe, gratin, bol du matin). L'identifiant d'un tel plat, `maison:<modèle>:<ingrédients>`, suffit à le recréer.

« Végétarien », « riche en protéines » (au moins 30 g par repas, 18 g au petit-déjeuner, 10 g en collation) et « rapide » (moins de 20 minutes) sont déduits de ces données. Les prix et les valeurs nutritionnelles sont des estimations. `npm test` signale un ingrédient inconnu, un prix manquant ou une couche de dessin qui n'existe pas.

## Hors ligne

`service-worker.config.js` écrit `dist/sw.js` à chaque build, avec la liste et l'empreinte des fichiers. Une nouvelle version publiée est téléchargée en arrière-plan et s'affiche à l'ouverture suivante.

## Déploiement

Chaque push sur `main` lance `.github/workflows/deploy.yml` : tests, build, puis mise en ligne sur GitHub Pages. Le chemin de base est déduit du nom du dépôt dans `vite.config.js`.
