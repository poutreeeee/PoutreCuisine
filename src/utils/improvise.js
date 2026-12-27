// Plats improvisés avec ce qu'on a déjà : quelques modèles de cuisine de tous les jours, remplis avec
// les ingrédients du frigo et du placard. Un plat est entièrement décrit par son identifiant
// (« maison:poelee:riz+poulet+courgette+huile_olive »), ce qui suffit à le retrouver plus tard.

const PREFIX = 'maison'

/** « a, b et c » */
const list = (words) => [words.slice(0, -1).join(', '), ...words.slice(-1)].filter(Boolean).join(' et ')

// `le` et `au` : l'article qui va avec ; `cut` : comment le préparer ; `min` : minutes à la poêle ;
// `layer` : sa couche dans le dessin de l'assiette.
const WORDS = {
  // Légumes
  courgette: { le: 'la courgette', au: 'à la courgette', cut: 'en dés', min: 8, layer: 'courgette' },
  poivron: { le: 'le poivron', au: 'au poivron', cut: 'en lanières', min: 10, layer: 'poivron' },
  champignons: { le: 'les champignons', au: 'aux champignons', cut: 'émincés', min: 8, layer: 'champignon' },
  tomate: { le: 'la tomate', au: 'à la tomate', cut: 'en dés', min: 5, layer: 'tomate' },
  carotte: { le: 'la carotte', au: 'à la carotte', cut: 'en fines rondelles', min: 12, layer: 'carotte' },
  brocoli: { le: 'le brocoli', au: 'au brocoli', cut: 'en petits bouquets', min: 12, layer: 'brocoli' },
  poireau: { le: 'le poireau', au: 'au poireau', cut: 'émincé', min: 12, layer: 'poireau' },
  aubergine: { le: "l'aubergine", au: "à l'aubergine", cut: 'en petits dés', min: 14, layer: 'aubergine' },
  chou: { le: 'le chou', au: 'au chou', cut: 'finement émincé', min: 10, layer: 'chou' },
  epinards: { le: 'les épinards', au: 'aux épinards', cut: 'surgelés', min: 8, layer: 'epinards' },
  petits_pois: { le: 'les petits pois', au: 'aux petits pois', cut: 'surgelés', min: 8, layer: 'pois' },
  haricots_verts: { le: 'les haricots verts', au: 'aux haricots verts', cut: 'surgelés', min: 12, layer: 'haricots_verts' },
  legumes_wok: { le: 'les légumes pour wok', au: 'aux légumes', cut: 'surgelés', min: 9, layer: 'legumes' },
  chou_fleur: { le: 'le chou-fleur', au: 'au chou-fleur', cut: 'surgelé', min: 14, layer: 'chou_fleur' },
  potiron: { le: 'la butternut', au: 'à la butternut', cut: 'épluchée, en petits dés', min: 14, layer: 'potiron' },
  concombre: { le: 'le concombre', au: 'au concombre', cut: 'en dés', layer: 'concombre' },
  betterave: { le: 'la betterave', au: 'à la betterave', cut: 'en dés', layer: 'betterave' },
  mais: { le: 'le maïs', au: 'au maïs', cut: 'égoutté', min: 3, layer: 'mais' },
  avocat: { le: "l'avocat", au: "à l'avocat", cut: 'en tranches', layer: 'avocat' },
  endives: { le: "l'endive", au: "à l'endive", cut: 'émincée', layer: 'chou' },
  laitue: { le: 'la laitue', au: 'à la laitue', cut: 'en lanières', layer: 'epinards_brins' },
  olives: { le: 'les olives', au: 'aux olives', cut: '', layer: 'olives' },

  // Protéines ; `cook` : la phrase qui les cuit, `%` étant la matière grasse.
  poulet: { le: 'le poulet', au: 'au poulet', cook: "Dorer le poulet en dés dans %, 9 min, jusqu'à ce qu'il soit blanc à cœur", min: 9, layer: 'poulet' },
  dinde: { le: 'la dinde', au: 'à la dinde', cook: "Dorer la dinde en lanières dans %, 8 min, jusqu'à ce qu'elle soit cuite à cœur", min: 8, layer: 'poulet', itself: 'la' },
  porc: { le: 'le porc', au: 'au porc', cook: "Dorer le porc en petits dés dans %, 9 min, jusqu'à ce qu'il soit cuit à cœur", min: 9, layer: 'porc' },
  boeuf_hache: { le: 'le bœuf', au: 'au bœuf', cook: "Émietter le bœuf haché dans la poêle avec % et le cuire 7 min, jusqu'à ce qu'il ne soit plus rose", min: 7, layer: 'boeuf' },
  steak: { le: 'le steak', au: 'au bœuf', cook: 'Saisir le steak en fines lanières dans %, 3 min à feu vif', min: 3, layer: 'boeuf' },
  merguez: { le: 'les merguez', au: 'aux merguez', cook: "Cuire les merguez en rondelles dans %, 10 min, jusqu'à ce qu'elles soient cuites à cœur", min: 10, layer: 'boulettes', itself: 'les' },
  chipolatas: { le: 'les chipolatas', au: 'aux chipolatas', cook: "Cuire les chipolatas en rondelles dans %, 10 min, jusqu'à ce qu'elles ne soient plus roses", min: 10, layer: 'boulettes', itself: 'les' },
  lardons: { le: 'les lardons', au: 'aux lardons', cook: 'Faire dorer les lardons avec %, 6 min', min: 6, layer: 'lardons', itself: 'les' },
  jambon: { le: 'le jambon', au: 'au jambon', cook: 'Dorer le jambon en lanières dans %, 2 min', min: 2, layer: 'jambon' },
  crevettes: { le: 'les crevettes', au: 'aux crevettes', cook: "Cuire les crevettes surgelées dans %, 6 min, jusqu'à ce qu'elles soient roses et fermes", min: 6, layer: 'crevettes', itself: 'les' },
  saumon: { le: 'le saumon', au: 'au saumon', cook: 'Cuire le saumon décongelé en dés dans %, 6 min', min: 6, layer: 'saumon' },
  tofu: { le: 'le tofu', au: 'au tofu', cook: 'Dorer le tofu en dés dans %, 8 min', min: 8, layer: 'tofu' },
  oeuf: { le: 'les œufs', au: 'aux œufs', cook: "Battre les œufs, les brouiller dans %, 3 min, jusqu'à ce qu'ils soient pris", min: 4, layer: 'brouilles', itself: 'les' },
  pois_chiches: { le: 'les pois chiches', au: 'aux pois chiches', cook: 'Faire dorer les pois chiches rincés dans %, 6 min', min: 6, layer: 'pois_chiches', itself: 'les' },
  haricots_rouges: { le: 'les haricots rouges', au: 'aux haricots rouges', cook: 'Chauffer les haricots rouges rincés dans %, 4 min', min: 4, layer: 'haricots', itself: 'les' },
  haricots_blancs: { le: 'les haricots blancs', au: 'aux haricots blancs', cook: 'Chauffer les haricots blancs rincés dans %, 4 min', min: 4, layer: 'haricots_blancs', itself: 'les' },
  saumon_fume: { le: 'le saumon fumé', au: 'au saumon fumé', cut: 'en lanières', layer: 'saumon_fume' },
  thon: { le: 'le thon', au: 'au thon', cut: 'égoutté', layer: 'thon' },
  sardines: { le: 'les sardines', au: 'aux sardines', cut: 'égouttées', layer: 'sardines' },
  maquereaux: { le: 'le maquereau', au: 'au maquereau', cut: 'égoutté', layer: 'sardines' },
  feta: { le: 'la feta', au: 'à la feta', cut: 'émiettée', layer: 'feta' },
  mozzarella: { le: 'la mozzarella', au: 'à la mozzarella', cut: 'en morceaux', layer: 'mozza' },
  chevre: { le: 'le chèvre', au: 'au chèvre', cut: 'en rondelles', layer: 'chevre' },
  emmental: { le: "l'emmental", au: "à l'emmental", cut: '', layer: 'rape' },
  ricotta: { le: 'la ricotta', au: 'à la ricotta', cut: '', layer: 'fromage_frais' },
  cottage: { le: 'le cottage cheese', au: 'au cottage cheese', cut: '', layer: 'fromage_frais' },

  // Féculents ; `cook` : leur cuisson.
  riz: { name: 'Riz', de: 'de riz', le: 'le riz', cook: "Cuire le riz 11 min à l'eau bouillante salée, puis l'égoutter.", min: 13, layer: 'riz' },
  penne: { name: 'Penne', de: 'de penne', le: 'les penne', cook: "Cuire les penne à l'eau bouillante salée selon le paquet, puis les égoutter.", min: 13, layer: 'penne' },
  spaghetti: { name: 'Spaghetti', de: 'de spaghetti', le: 'les spaghetti', cook: "Cuire les spaghetti à l'eau bouillante salée selon le paquet, puis les égoutter.", min: 12, layer: 'spaghetti' },
  semoule: { name: 'Semoule', de: 'de semoule', le: 'la semoule', cook: "Couvrir la semoule d'eau bouillante salée, attendre 5 min, puis l'égrener.", min: 7, layer: 'semoule' },
  boulgour: { name: 'Boulgour', de: 'de boulgour', le: 'le boulgour', cook: "Cuire le boulgour 10 min à l'eau bouillante salée, puis l'égoutter.", min: 12, layer: 'boulgour' },
  quinoa: { name: 'Quinoa', de: 'de quinoa', le: 'le quinoa', cook: "Rincer le quinoa, le cuire 12 min à l'eau bouillante salée, puis l'égoutter.", min: 14, layer: 'quinoa' },
  nouilles: { name: 'Nouilles', de: 'de nouilles', le: 'les nouilles', cook: 'Cuire les nouilles selon le paquet, puis les égoutter.', min: 6, layer: 'nouilles' },
  vermicelles: { name: 'Vermicelles', de: 'de vermicelles', le: 'les vermicelles', cook: "Couvrir les vermicelles d'eau bouillante, attendre 4 min, puis les égoutter.", min: 6, layer: 'vermicelles' },
  pomme_de_terre: { name: 'Pommes de terre', de: 'de pommes de terre', le: 'les pommes de terre', cook: "Cuire les pommes de terre en petits dés 12 min à l'eau bouillante salée, puis les égoutter.", min: 15, layer: 'pdt' },
  gnocchi: { name: 'Gnocchis', de: 'de gnocchis', le: 'les gnocchis', cook: "Cuire les gnocchis à l'eau bouillante salée jusqu'à ce qu'ils remontent, puis les égoutter.", min: 6, layer: 'gnocchi' },

  // Matières grasses, assaisonnements et liants
  huile_olive: { le: "l'huile d'olive" },
  huile_tournesol: { le: "l'huile" },
  beurre: { le: 'le beurre' },
  bouillon: { le: 'le bouillon' },
  curry: { le: 'le curry' },
  paprika: { le: 'le paprika' },
  cumin: { le: 'le cumin' },
  herbes: { le: 'les herbes' },
  sauce_soja: { le: 'la sauce soja' },
  citron: { le: 'le jus de citron' },
  vinaigre: { le: 'le vinaigre' },
  creme: { le: 'la crème' },
  yaourt: { le: 'le yaourt', de: 'de yaourt' },

  // Petit-déjeuner
  skyr: { le: 'le skyr', de: 'de skyr' },
  fromage_blanc: { le: 'le fromage blanc', de: 'de fromage blanc' },
  banane: { le: 'la banane', au: 'à la banane', cut: 'en rondelles', layer: 'banane' },
  pomme: { le: 'la pomme', au: 'à la pomme', cut: 'en petits dés', layer: 'pomme' },
  poire: { le: 'la poire', au: 'à la poire', cut: 'en dés', layer: 'poire' },
  kiwi: { le: 'le kiwi', au: 'au kiwi', cut: 'épluché, en rondelles', layer: 'kiwi' },
  orange: { le: "l'orange", au: "à l'orange", cut: 'épluchée, en morceaux', layer: 'orange' },
  raisin: { le: 'le raisin', au: 'au raisin', cut: 'coupé en deux', layer: 'raisin' },
  ananas: { le: "l'ananas", au: "à l'ananas", cut: 'égoutté', layer: 'ananas' },
  fruits_rouges: { le: 'les fruits rouges', au: 'aux fruits rouges', cut: 'décongelés', layer: 'rouges' },
  flocons_avoine: { le: 'les flocons', layer: 'avoine' },
  amandes: { le: 'les amandes', layer: 'amandes' },
  noix: { le: 'les noix', layer: 'noix' },
  miel: { le: 'le miel', layer: 'filet:miel' },
}

const le = (id) => WORDS[id].le
const au = (id) => WORDS[id].au
const layer = (id) => WORDS[id].layer
const cutUp = (id) => [WORDS[id].le, WORDS[id].cut].filter(Boolean).join(' ')
const itself = (id) => WORDS[id].itself ?? 'le'
const slowest = (ids) => Math.max(...ids.map((id) => WORDS[id].min))

/**
 * Un modèle : `slots`, ses places à remplir ({ from: quantités par assiette, min, max }), puis `write`,
 * qui rédige la recette à partir des identifiants rangés par place. Un ingrédient n'a qu'une place.
 * `steady` : toujours le premier disponible, sans chercher à varier.
 */
const MODELS = {
  poelee: {
    slots: {
      base: { from: { riz: 75, penne: 85, semoule: 75, boulgour: 75, quinoa: 70, nouilles: 75, spaghetti: 85, vermicelles: 75, gnocchi: 200, pomme_de_terre: 280 }, min: 1, max: 1 },
      main: { from: { poulet: 140, dinde: 140, porc: 140, boeuf_hache: 120, steak: 150, merguez: 2, chipolatas: 2, lardons: 70, crevettes: 150, saumon: 125, tofu: 150, oeuf: 3, jambon: 3, pois_chiches: 180, haricots_rouges: 170, haricots_blancs: 170 }, min: 1, max: 1 },
      veg: { from: { courgette: 0.5, poivron: 0.5, champignons: 125, tomate: 1, brocoli: 150, poireau: 0.5, carotte: 100, aubergine: 0.5, chou: 150, epinards: 150, petits_pois: 120, haricots_verts: 150, legumes_wok: 200, potiron: 180 }, min: 1, max: 2 },
      fat: { from: { huile_olive: 10, huile_tournesol: 10, beurre: 12 }, min: 1, max: 1, steady: true },
      taste: { from: { sauce_soja: 15, curry: 3, paprika: 2, cumin: 2, herbes: 1 }, min: 0, max: 1 },
    },
    // Ce qui va le mieux avec chaque féculent.
    tastes: { riz: ['sauce_soja', 'curry'], nouilles: ['sauce_soja'], vermicelles: ['sauce_soja'], semoule: ['cumin', 'paprika'], boulgour: ['cumin', 'paprika'], quinoa: ['curry', 'paprika'], pomme_de_terre: ['paprika', 'herbes'], penne: ['herbes'], spaghetti: ['herbes'], gnocchi: ['herbes'] },
    write: ({ base: [base], main: [main], veg, fat: [fat], taste }) => ({
      name: `${WORDS[base].name} ${list([au(main), ...veg.map(au)])}`,
      methods: [
        {
          with: ['plaques'],
          time: Math.max(WORDS[base].min, WORDS[main].min + slowest(veg)) + 5,
          steps: [
            WORDS[base].cook,
            `${WORDS[main].cook.replace('%', le(fat))}, puis ${itself(main)} réserver.`,
            `Dans la même poêle, cuire ${list(veg.map(cutUp))} ${slowest(veg)} min, avec un peu d'eau si ça accroche.`,
            `Remettre ${le(main)}, ajouter ${list([le(base), ...taste.map(le)])}, mélanger 2 min et poivrer.`,
          ],
        },
      ],
      plate: [layer(base), ...veg.map(layer), layer(main)],
    }),
  },

  omelette: {
    slots: {
      main: { from: { oeuf: 3 }, min: 1, max: 1 },
      veg: { from: { champignons: 125, courgette: 0.5, poivron: 0.5, epinards: 120, tomate: 1, poireau: 0.5 }, min: 1, max: 1 },
      extra: { from: { emmental: 30, feta: 40, chevre: 40, mozzarella: 50, jambon: 1 }, min: 0, max: 1 },
      bread: { from: { pain_de_mie: 2 }, min: 0, max: 1 },
      fat: { from: { beurre: 10, huile_olive: 8, huile_tournesol: 8 }, min: 1, max: 1, steady: true },
    },
    write: ({ veg: [veg], extra, bread, fat: [fat] }) => ({
      name: `Omelette ${list([au(veg), ...extra.map(au)])}`,
      methods: [
        {
          with: ['plaques'],
          time: WORDS[veg].min + 8,
          steps: [
            `Cuire ${cutUp(veg)} dans ${le(fat)}, ${WORDS[veg].min} min.`,
            `Battre les œufs, saler, poivrer et les verser par-dessus.`,
            extra.length > 0
              ? `Ajouter ${extra[0] === 'jambon' ? 'le jambon en lanières' : cutUp(extra[0])} et cuire 4 min à feu doux, puis plier.`
              : 'Cuire 4 min à feu doux, puis plier.',
            ...(bread.length > 0 ? ['Servir avec le pain grillé.'] : []),
          ],
        },
      ],
      plate: ['omelette', layer(veg), ...extra.map(layer)],
    }),
  },

  salade: {
    slots: {
      base: { from: { riz: 65, penne: 75, semoule: 65, boulgour: 65, quinoa: 60, pomme_de_terre: 250 }, min: 1, max: 1 },
      main: { from: { thon: 112, sardines: 95, maquereaux: 115, saumon_fume: 75, feta: 70, mozzarella: 125, chevre: 70, cottage: 150 }, min: 1, max: 1 },
      veg: { from: { tomate: 1, concombre: 0.25, betterave: 120, mais: 80, avocat: 0.5, laitue: 0.25, endives: 1, olives: 25 }, min: 1, max: 2 },
      fat: { from: { huile_olive: 10, huile_tournesol: 10 }, min: 1, max: 1, steady: true },
      sour: { from: { vinaigre: 8, citron: 0.5 }, min: 1, max: 1 },
    },
    write: ({ base: [base], main: [main], veg, fat: [fat], sour: [sour] }) => ({
      name: `Salade ${WORDS[base].de} ${list([au(main), au(veg[0])])}`,
      methods: [
        {
          with: ['plaques'],
          time: WORDS[base].min + 7,
          steps: [
            WORDS[base].cook,
            `Laisser tiédir, ou passer sous l'eau froide.`,
            `Préparer ${list(veg.map(cutUp))}.`,
            `Mélanger avec ${list([le(fat), le(sour)])}, saler et poivrer.`,
            `Finir avec ${cutUp(main)}.`,
          ],
        },
      ],
      plate: [layer(base), ...veg.map(layer), layer(main)],
    }),
  },

  wrap: {
    slots: {
      base: { from: { tortillas: 2 }, min: 1, max: 1 },
      main: { from: { thon: 112, jambon: 3, feta: 60, chevre: 60, haricots_rouges: 125, sardines: 95, saumon_fume: 75, mozzarella: 90 }, min: 1, max: 1 },
      veg: { from: { tomate: 1, concombre: 0.25, avocat: 0.5, laitue: 0.25, mais: 60 }, min: 1, max: 2 },
      sauce: { from: { yaourt: 60, skyr: 60, ricotta: 50, fromage_blanc: 60 }, min: 1, max: 1 },
    },
    write: ({ main: [main], veg, sauce: [sauce] }) => ({
      name: `Wraps ${list([au(main), ...veg.map(au)])}`,
      methods: [
        {
          with: [],
          time: 10,
          steps: [
            `Saler et poivrer ${le(sauce)}, puis en tartiner les tortillas.`,
            `Ajouter ${main === 'jambon' ? 'le jambon' : main === 'haricots_rouges' ? 'les haricots rouges rincés' : cutUp(main)}, puis ${list(veg.map(cutUp))}.`,
            'Rouler bien serré et couper en deux.',
          ],
        },
      ],
      plate: ['salade', 'wrap', layer(veg[0])],
    }),
  },

  soupe: {
    slots: {
      veg: { from: { carotte: 200, poireau: 1, courgette: 1, brocoli: 200, chou_fleur: 200, potiron: 300, petits_pois: 150 }, min: 1, max: 2 },
      base: { from: { pomme_de_terre: 180, lentilles_corail: 60 }, min: 1, max: 1 },
      taste: { from: { bouillon: 0.5, curry: 2, cumin: 1 }, min: 1, max: 1 },
      extra: { from: { creme: 30, emmental: 30, feta: 40, chevre: 40 }, min: 0, max: 1 },
      bread: { from: { pain_de_mie: 2 }, min: 0, max: 1 },
    },
    write: ({ veg, base: [base], taste: [taste], extra, bread }) => {
      const names = { carotte: 'carotte', poireau: 'poireau', courgette: 'courgette', brocoli: 'brocoli', chou_fleur: 'chou-fleur', potiron: 'butternut', petits_pois: 'petits pois', pomme_de_terre: 'pomme de terre', lentilles_corail: 'lentilles corail' }
      const colors = { carotte: 'carotte', potiron: 'potiron', chou_fleur: 'creme' }
      const isLentil = base === 'lentilles_corail'
      const frozen = veg.filter((id) => id === 'petits_pois' || id === 'chou_fleur')
      const fresh = veg.filter((id) => !frozen.includes(id))
      return {
        name: `Soupe ${list([...veg, base].map((id) => names[id]))}`,
        methods: [
          {
            with: ['plaques'],
            time: 32,
            steps: [
              ...(fresh.length > 0 ? [`Couper ${list(fresh.map((id) => (id === 'potiron' ? 'la butternut épluchée' : le(id))))} en morceaux, dans une casserole.`] : []),
              `${fresh.length > 0 ? 'Ajouter' : 'Réunir dans une casserole'} ${list([...frozen.map(cutUp), isLentil ? 'les lentilles corail rincées' : 'les pommes de terre en petits dés', "40 cl d'eau par personne", le(taste)])}.`,
              "Couvrir et cuire 22 min, jusqu'à ce que tout soit tendre, puis mixer.",
              ...(extra.length + bread.length > 0 ? [`Servir avec ${list([...extra.map(cutUp), ...bread.map(() => 'le pain grillé')])}.`] : []),
            ],
          },
        ],
        plate: [`soupe:${colors[veg[0]] ?? 'poireau'}`, 'filet:creme', ...(veg[0] === 'petits_pois' ? ['pois'] : ['herbes'])],
      }
    },
  },

  gratin: {
    slots: {
      base: { from: { penne: 80, pomme_de_terre: 280, gnocchi: 200, chou_fleur: 300 }, min: 1, max: 1 },
      main: { from: { jambon: 3, thon: 112, lardons: 70 }, min: 1, max: 1 },
      veg: { from: { brocoli: 150, epinards: 150, poireau: 0.5, champignons: 125 }, min: 0, max: 1 },
      cream: { from: { creme: 60, ricotta: 100 }, min: 1, max: 1 },
      cheese: { from: { emmental: 40, mozzarella: 60 }, min: 1, max: 1 },
    },
    write: ({ base: [base], main: [main], veg, cream: [cream], cheese: [cheese] }) => ({
      name: `Gratin ${WORDS[base].de ?? 'de chou-fleur'} ${list([au(main), ...veg.map(au)])}`,
      methods: [
        {
          with: ['plaques', 'four'],
          time: 40,
          steps: [
            'Préchauffer le four à 210 °C.',
            base === 'chou_fleur' ? "Cuire le chou-fleur surgelé 9 min à l'eau bouillante salée, puis bien l'égoutter." : WORDS[base].cook,
            ...(veg.length > 0 || main === 'lardons'
              ? [`À la poêle, cuire ${list([...(main === 'lardons' ? ['les lardons'] : []), ...veg.map(cutUp)])} ${slowest([...veg, ...(main === 'lardons' ? ['lardons'] : [])])} min.`]
              : []),
            `Tout mélanger dans un plat avec ${list([...(main === 'lardons' ? [] : [main === 'jambon' ? 'le jambon en morceaux' : cutUp(main)]), le(cream)])}.`,
            `Couvrir avec ${cutUp(cheese)} et gratiner 15 min au four.`,
          ],
        },
      ],
      plate: ['gratin', ...veg.map(layer), layer(main)],
    }),
  },

  bol: {
    kind: 'petit_dejeuner',
    slots: {
      base: { from: { skyr: 250, fromage_blanc: 250, yaourt: 250 }, min: 1, max: 1 },
      fruit: { from: { banane: 1, pomme: 1, poire: 1, kiwi: 2, orange: 1, raisin: 120, ananas: 110, fruits_rouges: 120 }, min: 1, max: 1 },
      crunch: { from: { flocons_avoine: 40, amandes: 20, noix: 20 }, min: 1, max: 1 },
      sweet: { from: { miel: 10 }, min: 0, max: 1 },
    },
    write: ({ base: [base], fruit: [fruit], crunch: [crunch], sweet }) => ({
      name: `Bol ${WORDS[base].de} ${au(fruit)}`,
      methods: [
        {
          with: [],
          time: 5,
          steps: [`Verser ${le(base)} dans un bol.`, `Ajouter ${cutUp(fruit)}, puis ${list([le(crunch), ...sweet.map(le)])}.`],
        },
      ],
      plate: ['bol:skyr', layer(fruit), layer(crunch), ...sweet.map(layer)],
    }),
  },
}

const idOf = (model, filled) => [PREFIX, model, Object.keys(MODELS[model].slots).flatMap((slot) => filled[slot]).join('+')].join(':')

/** Range des ingrédients dans les places d'un modèle ; null si le compte n'y est pas. */
function fill(model, ids) {
  const { slots } = MODELS[model]
  const filled = Object.fromEntries(Object.entries(slots).map(([slot, { from }]) => [slot, Object.keys(from).filter((id) => ids.includes(id))]))
  const isComplete =
    new Set(ids).size === ids.length &&
    Object.values(filled).flat().length === ids.length &&
    Object.entries(slots).every(([slot, { min, max }]) => filled[slot].length >= min && filled[slot].length <= max)
  return isComplete ? filled : null
}

/** Recrée la recette d'un plat improvisé, au format de recipes.json ; undefined si ce n'en est pas un. */
export function improvisedFrom(id) {
  const [prefix, model, list = ''] = String(id).split(':')
  if (prefix !== PREFIX || !Object.hasOwn(MODELS, model)) return undefined
  const { slots, kind, write } = MODELS[model]
  const filled = fill(model, list.split('+'))
  if (!filled || idOf(model, filled) !== id) return undefined
  const quantities = Object.entries(filled).flatMap(([slot, ids]) => ids.map((key) => [key, slots[slot].from[key]]))
  return { id, ...(kind && { slot: kind }), ingredients: Object.fromEntries(quantities), ...write(filled), isImprovised: true }
}

const take = (list, turn, count) => Array.from({ length: Math.min(count, list.length) }, (_, i) => list[(turn + i) % list.length])

/**
 * Des plats à faire avec `available` (identifiants d'ingrédients) et rien d'autre, les plus variés possible.
 * `turn` change la proposition ; `perModel` limite chaque modèle.
 */
export function improvise(available, { turn = 0, perModel = 3 } = {}) {
  const own = new Set(available)
  return Object.entries(MODELS).flatMap(([model, { slots, tastes }]) => {
    const choices = Object.fromEntries(Object.entries(slots).map(([slot, { from }]) => [slot, Object.keys(from).filter((id) => own.has(id))]))
    if (Object.entries(slots).some(([slot, { min }]) => choices[slot].length < min)) return []
    const found = new Set()
    // La place qui offre le plus de choix donne le nombre d'essais ; toutes avancent ensemble.
    const tries = Math.max(...Object.values(choices).map((c) => c.length))
    for (let i = 0; i < tries && found.size < perModel; i++) {
      const picked = Object.fromEntries(
        // Les légumes vont par paires : on avance de deux en deux.
        Object.entries(slots).map(([slot, { max, steady }]) => [slot, take(choices[slot], steady ? 0 : (turn + i) * max, max)]),
      )
      if (tastes) picked.taste = tastes[picked.base[0]].filter((id) => own.has(id)).slice(0, 1)
      found.add(idOf(model, fill(model, Object.values(picked).flat())))
    }
    return [...found]
  })
}

/** Tous les ingrédients dont un plat improvisé sait se servir. */
export const usable = Object.keys(WORDS)
