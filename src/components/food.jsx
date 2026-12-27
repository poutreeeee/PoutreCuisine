// Aliments vus de dessus, dessinés dans une assiette centrée en 0,0 (rayon utile : 66).
// Chaque couche d'une recette (`plate` dans recipes.json) porte un nom d'ici, avec une
// variante facultative après « : » (« sauce:tomate »).

const TAU = Math.PI * 2
const n1 = (n) => Math.round(n * 10) / 10

/** Outils de dessin. `rand` est un tirage à graine : une recette a toujours la même assiette. */
export function createTools(rand) {
  const between = (a, b) => a + rand() * (b - a)
  const taken = []

  /** Place libre : la plus éloignée de ce qui est déjà posé, parmi quelques essais. */
  const spot = (spread) => {
    let best = null
    for (let t = 0; t < 12; t++) {
      const angle = rand() * TAU
      const r = spread * Math.sqrt(rand())
      const p = [Math.cos(angle) * r, Math.sin(angle) * r]
      const gap = Math.min(99, ...taken.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1])))
      if (!best || gap > best.gap) best = { p, gap }
    }
    taken.push(best.p)
    return best.p
  }

  const scatter = (count, spread, draw) =>
    Array.from({ length: count }, (_, i) => {
      const [x, y] = spot(spread)
      return (
        <g key={i} transform={`translate(${n1(x)} ${n1(y)}) rotate(${Math.round(between(0, 360))})`}>
          {draw(i)}
        </g>
      )
    })

  /** Tache aux bords souples. */
  const blob = (r, wobble = 0.07, points = 11) => {
    const ring = Array.from({ length: points }, (_, i) => {
      const angle = (i / points) * TAU
      const radius = r * (1 + between(-wobble, wobble))
      return [Math.cos(angle) * radius, Math.sin(angle) * radius]
    })
    const middle = (a, b) => `${n1((a[0] + b[0]) / 2)} ${n1((a[1] + b[1]) / 2)}`
    const start = middle(ring.at(-1), ring[0])
    return `M${start}${ring.map((p, i) => `Q${n1(p[0])} ${n1(p[1])} ${middle(p, ring[(i + 1) % points])}`).join('')}Z`
  }

  /** Beaucoup de petits grains dans un seul tracé. */
  const dust = (count, spread, length) =>
    Array.from({ length: count }, () => {
      const angle = rand() * TAU
      const r = spread * Math.sqrt(rand())
      const turn = rand() * TAU
      return `M${n1(Math.cos(angle) * r)} ${n1(Math.sin(angle) * r)}l${n1(Math.cos(turn) * length)} ${n1(Math.sin(turn) * length)}`
    }).join('')

  return { between, scatter, blob, dust }
}

const line = (d, color, width, extra) => (
  <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" {...extra} />
)

// --- Modèles réutilisés -------------------------------------------------------

const grains =
  ({ base, light, dark, count = 150, length = 0.1, width = 3 }) =>
  ({ blob, dust }) => (
    <>
      <path d={blob(64)} fill={base} />
      {line(dust(count / 2, 58, length), dark, width)}
      {line(dust(count, 59, length), light, width)}
    </>
  )

const noodles =
  (color, dark, width) =>
  ({ between, blob }) => {
    const strands = Array.from({ length: 30 }, () => {
      const angle = between(0, TAU)
      const r = between(6, 46)
      const x = Math.cos(angle) * r
      const y = Math.sin(angle) * r
      const turn = angle + between(1.1, 2)
      const reach = between(18, 34)
      return `M${n1(x)} ${n1(y)}q${n1(Math.cos(turn) * reach)} ${n1(Math.sin(turn) * reach)} ${n1(Math.cos(turn + 1.3) * reach)} ${n1(Math.sin(turn + 1.3) * reach)}`
    })
    return (
      <>
        <path d={blob(58, 0.05)} fill={dark} />
        {strands.map((d, i) => (
          <g key={i}>
            {line(d, dark, width + 2)}
            {line(d, color, width)}
          </g>
        ))}
      </>
    )
  }

/** Rondelles : peau, chair, puis détail au centre. */
const slices =
  (count, r, skin, flesh, core, spread = 50) =>
  ({ scatter }) =>
    scatter(count, spread, () => (
      <>
        <circle r={r} fill={skin} />
        <circle r={r * 0.82} fill={flesh} />
        {core?.(r)}
      </>
    ))

const dice =
  (count, size, color, light, spread = 50) =>
  ({ scatter, between }) =>
    scatter(count, spread, () => {
      const s = size * between(0.85, 1.1)
      return (
        <>
          <rect x={-s / 2} y={-s / 2} width={s} height={s} rx={s * 0.22} fill={color} />
          <rect x={-s * 0.36} y={-s * 0.36} width={s * 0.55} height={s * 0.42} rx={s * 0.16} fill={light} />
        </>
      )
    })

const balls =
  (count, r, color, light, spread = 54) =>
  ({ scatter }) =>
    scatter(count, spread, () => (
      <>
        <circle r={r} fill={color} />
        <circle cx={-r * 0.3} cy={-r * 0.3} r={r * 0.35} fill={light} />
      </>
    ))

const florets =
  (count, color, light, stem, spread = 48) =>
  ({ scatter }) =>
    scatter(count, spread, () => (
      <>
        <rect x={-3} y={2} width={6} height={12} rx={2.5} fill={stem} />
        <path d="M-11 3a6 6 0 0 1 1-10a7 7 0 0 1 11-5a7 7 0 0 1 10 6a6 6 0 0 1-1 10z" fill={color} />
        <path d="M-5-5h.1M2-7h.1M5-1h.1M-3 0h.1" stroke={light} strokeWidth={4} strokeLinecap="round" />
      </>
    ))

const fillet =
  (color, light, stripe) =>
  () => (
    <g transform="rotate(-24)">
      <path d="M-46-9C-34-24 20-26 42-13C54-5 50 13 34 18C8 26-36 24-46 11C-50 5-50-3-46-9Z" fill={color} />
      <path d="M-40-7C-26-17 16-19 36-10C30-3-28-3-40-7Z" fill={light} />
      {line('M-26-12q8 14 0 28M-8-15q9 16 1 34M11-15q8 15 1 32M28-10q6 11 0 22', stripe, 2)}
    </g>
  )

const slab =
  (crust, crumb, detail) =>
  () =>
    [
      [-24, -12, -14],
      [22, 14, 10],
    ].map(([x, y, turn]) => (
      <g key={x} transform={`translate(${x} ${y}) rotate(${turn})`}>
        <path d="M-26-20Q-30-31-17-32H17Q30-31 26-20V24Q26 30 20 30H-20Q-26 30-26 24Z" fill={crust} />
        <path d="M-21-19Q-24-27-15-27H15Q24-27 21-19V21Q21 25 17 25H-17Q-21 25-21 21Z" fill={crumb} />
        {detail}
      </g>
    ))

const sausages = (color, light, marks, width) => () =>
  [-13, 13].map((y) => (
    <g key={y} transform={`translate(4 ${y}) rotate(-18)`}>
      {line('M-36 5Q0-12 36 5', color, width)}
      {line('M-34 1Q0-15 34 1', light, width * 0.32)}
      {line('M-16-7l7 12M2-9l7 12M20-6l6 11', marks, 2.6)}
    </g>
  ))

const beans =
  (color, light) =>
  ({ scatter }) =>
    scatter(17, 48, () => (
      <>
        <path d="M-9 0C-9-8 9-8 9 0C9 5 4 4 0 2C-4 4-9 5-9 0Z" fill={color} />
        {line('M-4-3q4-2 7 0', light, 2.2)}
      </>
    ))

const SOUP = {
  tomate: ['#c8371f', '#e2573a'],
  curry: ['#d9962a', '#efb548'],
  carotte: ['#e07d23', '#f29a45'],
  poireau: ['#a9bf6c', '#c4d68c'],
  creme: ['#eadfc4', '#f7efdb'],
  avoine: ['#dfc79b', '#efdcb8'],
  skyr: ['#f3f0e8', '#ffffff'],
  miel: ['#e09a1a', '#f5bd45'],
  cacahuete: ['#a9713a', '#c78f54'],
  corail: ['#dd7a34', '#f0974f'],
  potiron: ['#e08a1f', '#f4a83c'],
  chocolat: ['#4a2a1a', '#6b4028'],
  pomme: ['#d9b765', '#ecd08a'],
  pesto: ['#6d8f35', '#8fae4c'],
  soja: ['#2e1a10', '#5a3420'],
}

const pool = (tools, variant) => (
  <>
    <circle r={70} fill={SOUP[variant][0]} />
    <path d={tools.blob(63, 0.04)} fill={SOUP[variant][1]} />
  </>
)

const zigzag = 'M-44-16C-24-34-20 4-4-10S16-30 22-8S30 20 44 2M-36 16C-18 4-12 34 4 20S24 12 34 26'

// --- Les aliments ---------------------------------------------------------------

const FOOD = {
  // Bases
  spaghetti: noodles('#f6d374', '#dba93f', 4.5),
  nouilles: noodles('#efd097', '#c89c53', 4),
  vermicelles: noodles('#fbf8ee', '#d9d2bd', 2.6),
  riz: grains({ base: '#ece4d0', light: '#fffdf6', dark: '#d6c9a8', length: 5, width: 3.4 }),
  semoule: grains({ base: '#e8c263', light: '#f8dd92', dark: '#cc9f3d', count: 190 }),
  boulgour: grains({ base: '#bd8b48', light: '#dcb273', dark: '#94692f', count: 170, length: 1.6, width: 3.4 }),
  lentilles: grains({ base: '#6d5b30', light: '#9a874b', dark: '#4d3f20', width: 5.4 }),
  quinoa: grains({ base: '#e3cf9d', light: '#f8ebc8', dark: '#c3a566', count: 180, length: 0.6, width: 3.2 }),
  penne: ({ dust }) => {
    const tubes = dust(34, 50, 15)
    return (
      <>
        <circle r={54} fill="#c98f2c" />
        {line(tubes, '#c98f2c', 11, { strokeLinecap: 'butt' })}
        {line(tubes, '#f4cb6b', 8.5, { strokeLinecap: 'butt' })}
        {line(tubes, '#fbe2a0', 2, { strokeLinecap: 'butt' })}
      </>
    )
  },
  gnocchi: ({ scatter }) =>
    scatter(26, 54, () => (
      <>
        <ellipse rx={12} ry={8.5} fill="#e3c37c" />
        <ellipse rx={10.5} ry={7} fill="#f7e2ab" />
        {line('M-5-4v8M0-5v10M5-4v8', '#e3c37c', 1.4)}
      </>
    )),
  galettes: () =>
    [
      [-24, -16],
      [22, -8],
      [-4, 24],
    ].map(([cx, cy]) => (
      <g key={cx} transform={`translate(${cx} ${cy})`}>
        <circle r={29} fill="#d9c08c" />
        <circle r={26} fill="#f4e6c4" />
        {line('M-14-10h.1M-2-15h.1M11-9h.1M-17 4h.1M-6 0h.1M6 3h.1M17 4h.1M-9 14h.1M4 16h.1', '#dfc795', 5)}
      </g>
    )),
  puree: ({ blob }) => (
    <>
      <path d={blob(62)} fill="#ecd48b" />
      {line('M-40-10C-30-40 30-44 40-8S-10 40-24 14S8-20 16 2', '#f9e8b4', 9)}
    </>
  ),
  houmous: ({ blob }) => (
    <>
      <path d={blob(48)} fill="#d9b97c" />
      {line('M-28-4C-20-30 26-30 28-2S-8 28-14 8S8-12 10 2', '#eed6a4', 8)}
      {line('M-18 2C-10-16 14-16 16 0', '#d99a1c', 3)}
    </>
  ),
  salade: ({ scatter, blob, between }) =>
    scatter(13, 50, (i) => (
      <>
        <path d={blob(between(16, 21), 0.2, 9)} fill={['#5f9e3a', '#79b64a', '#93c95f'][i % 3]} />
        {line('M-12 0H12M-4 0l5-7M3 0l5 6', '#c4e39a', 1.6)}
      </>
    )),
  gratin: ({ blob, dust }) => (
    <>
      <rect x={-62} y={-46} width={124} height={92} rx={22} fill="#e2a73b" />
      <path d="M-54-26Q-54-39-40-39H40Q54-39 54-26V26Q54 39 40 39H-40Q-54 39-54 26Z" fill="#f5cc66" />
      <path d={blob(20)} fill="#d98f2b" transform="translate(-24 -8)" opacity={0.7} />
      <path d={blob(15)} fill="#c97a22" transform="translate(26 12)" opacity={0.7} />
      {line(dust(26, 34, 5), '#fbe39a', 3)}
    </>
  ),
  omelette: () => (
    <g transform="rotate(-12)">
      <path d="M-60 6C-58-34 52-40 60 0C56 22-46 34-60 6Z" fill="#e0a32a" />
      <path d="M-54 3C-50-28 46-33 54-2C44 10-36 18-54 3Z" fill="#fad257" />
      {line('M-30-8q14-9 26-5M6-19q18-4 28 6', '#e0a32a', 3.5)}
    </g>
  ),
  pizza: ({ blob }) => (
    <>
      <path d={blob(65, 0.03)} fill="#d9a55b" />
      <path d={blob(56, 0.04)} fill="#d8432a" />
      <path d={blob(44, 0.12)} fill="#e8623f" />
    </>
  ),
  quiche: ({ blob }) => (
    <>
      <circle r={64} fill="#c88e42" />
      <circle r={64} fill="none" stroke="#e2b06a" strokeWidth={8} strokeDasharray="8 5" />
      <path d={blob(53, 0.03)} fill="#f6cf62" />
      <path d={blob(17)} fill="#e5a93c" transform="translate(-14 14)" />
    </>
  ),
  toast: slab('#b9793a', '#f0cf97', line('M-10-14h.1M6-6h.1M-6 8h.1M10 14h.1M12-18h.1', '#dcb272', 4)),
  pain_perdu: slab('#a9652a', '#eeb04c', line('M-12-10q12 8 24 0M-12 6q12 8 24 0', '#c98431', 4)),
  croque: () =>
    [
      [-20, -6, -20],
      [22, 10, 160],
    ].map(([x, y, turn]) => (
      <g key={x} transform={`translate(${x} ${y}) rotate(${turn})`}>
        <path d="M-34 24L-30-28L34 24Z" fill="#b8742f" stroke="#b8742f" strokeWidth={8} strokeLinejoin="round" />
        <path d="M-28 18L-25-18L20 18Z" fill="#eab55d" stroke="#eab55d" strokeWidth={6} strokeLinejoin="round" />
        {line('M-33 27H34', '#f6d25c', 5)}
      </g>
    )),
  wrap: () =>
    [-17, 17].map((y) => (
      <g key={y} transform={`rotate(-28) translate(0 ${y})`}>
        <rect x={-46} y={-14} width={92} height={28} rx={13} fill="#e4c088" />
        <rect x={-43} y={-11} width={86} height={15} rx={7.5} fill="#f6dfb4" />
        {line('M-26-9h.1M-4-3h.1M16-8h.1M30-2h.1M-34 5h.1M6 7h.1', '#c78f4d', 5)}
        <ellipse cx={42} rx={7} ry={11} fill="#6fae45" />
        <ellipse cx={43} rx={4} ry={7} fill="#e2573a" />
      </g>
    )),
  quesadilla: () =>
    [-100, 20, 140].map((turn) => (
      <g key={turn} transform={`rotate(${turn}) translate(0 -8)`}>
        <path d="M0 0L-30-44Q0-60 30-44Z" fill="#dba85a" stroke="#dba85a" strokeWidth={6} strokeLinejoin="round" />
        <path d="M0-6L-23-41Q0-53 23-41Z" fill="#f3d191" />
        {line('M-8-38h.1M7-32h.1M0-20h.1', '#b9793a', 5)}
        {line('M-31-45L-3-3', '#f6c33c', 4)}
      </g>
    )),
  burger: ({ blob, scatter }) => (
    <g transform="translate(4 -4)">
      <path d={blob(49, 0.09, 15)} fill="#5f9f3a" />
      <path d={blob(45, 0.08, 13)} fill="#8cc152" />
      <circle cx={3} cy={4} r={42} fill="#d9432c" />
      <circle cx={2} cy={2} r={41} fill="#5d2f1a" />
      <circle r={39} fill="#b8702c" />
      <circle cx={-2} cy={-2} r={36} fill="#d9944a" />
      <ellipse cx={-10} cy={-13} rx={17} ry={12} fill="#eab673" />
      {scatter(15, 29, () => (
        <ellipse rx={2.9} ry={1.7} fill="#fdf0cf" />
      ))}
    </g>
  ),
  galettes_legumes: ({ scatter, blob, dust }) =>
    [
      [-22, -18],
      [23, -10],
      [-4, 24],
    ].map(([x, y]) => (
      <g key={x} transform={`translate(${x} ${y})`}>
        <path d={blob(25, 0.08)} fill="#b9822f" />
        <path d={blob(21, 0.1)} fill="#dcae55" />
        {line(dust(9, 16, 8), '#4f8a35', 2.6)}
        {scatter(2, 12, () => (
          <circle r={2.4} fill="#fff6d8" />
        ))}
      </g>
    )),
  cookies: ({ blob, scatter }) =>
    [
      [-27, -20],
      [25, -24],
      [-18, 28],
      [30, 22],
    ].map(([x, y]) => (
      <g key={x} transform={`translate(${x} ${y})`}>
        <path d={blob(23, 0.07)} fill="#a8703a" />
        <path d={blob(19.5, 0.08)} fill="#cf9a58" />
        {scatter(5, 14, (i) => (
          <path d="M-4-3L4-3L5 3L-3 4Z" fill={i % 2 ? '#4a2a1a' : '#6b4028'} />
        ))}
      </g>
    )),
  muffins: ({ blob, dust }) =>
    [
      [-25, -20],
      [26, -14],
      [-2, 27],
    ].map(([x, y]) => (
      <g key={x} transform={`translate(${x} ${y})`}>
        <circle r={25} fill="#cfa04c" />
        <circle r={24} fill="none" stroke="#b9853a" strokeWidth={3} strokeDasharray="3 3.4" />
        <path d={blob(20.5, 0.06)} fill="#f6d15f" />
        {line(dust(8, 15, 7), '#3b7a34', 3.4)}
        {line(dust(5, 13, 5), '#fff0b8', 2.4)}
      </g>
    )),
  barre: () =>
    [-17, 17].map((y) => (
      <g key={y} transform={`translate(0 ${y}) rotate(-12)`}>
        <rect x={-46} y={-13} width={92} height={26} rx={6} fill="#a8703a" />
        <rect x={-43} y={-11} width={86} height={20} rx={5} fill="#d3a262" />
        {[-34, -21, -8, 5, 18, 31].map((x) => (
          <g key={x} transform={`translate(${x} ${x % 2 ? 3 : -4}) rotate(${x * 7})`}>
            <ellipse rx={6} ry={4} fill="#c08a4a" />
            <ellipse rx={4.6} ry={2.8} fill="#f0dab0" />
          </g>
        ))}
      </g>
    )),
  pancakes: () =>
    [
      [-16, -14, 38],
      [18, -4, 38],
      [-4, 18, 40],
    ].map(([cx, cy, r]) => (
      <g key={cx}>
        <circle cx={cx} cy={cy} r={r} fill="#f0cd8c" />
        <circle cx={cx} cy={cy} r={r - 4} fill="#cf8c3e" />
        <circle cx={cx - 5} cy={cy - 6} r={r - 15} fill="#dea254" />
      </g>
    )),
  farcie: () => (
    <g transform="rotate(-20)">
      <ellipse rx={62} ry={38} fill="#8f3f22" />
      <ellipse rx={56} ry={32} fill="#ee8a3a" />
      <ellipse rx={44} ry={21} fill="#d96f22" />
    </g>
  ),
  courgette_farcie: ({ dust }) =>
    [-30, 0, 30].map((y) => (
      <g key={y} transform={`translate(0 ${y}) rotate(-8)`}>
        <rect x={-54} y={-13} width={108} height={26} rx={13} fill="#3f7d34" />
        <rect x={-48} y={-9} width={96} height={18} rx={9} fill="#8a4b2a" />
        {line(dust(16, 7, 3).replace(/M(-?[\d.]+)/g, (_, x) => `M${n1(Number(x) * 6)}`), '#f6cf62', 3.4)}
      </g>
    )),

  // Sauces, soupes et bols
  sauce: ({ blob }, variant) => (
    <>
      <path d={blob(43, 0.12)} fill={SOUP[variant][0]} />
      <path d={blob(33, 0.16)} fill={SOUP[variant][1]} />
    </>
  ),
  sauce_ligne: (_, variant) => line(zigzag, SOUP[variant][1], 6),
  soupe: pool,
  bol: pool,
  filet: (_, variant) => (
    <>
      {line(zigzag, SOUP[variant][0], 5.5)}
      {line(zigzag, SOUP[variant][1], 3)}
    </>
  ),
  yaourt: ({ blob }) => (
    <g transform="translate(20 -22)">
      <path d={blob(20)} fill="#e6e1d3" />
      <path d={blob(17)} fill="#ffffff" />
      {line('M-8 2q6-11 15-3', '#e6e1d3', 2.5)}
    </g>
  ),

  // Viandes, poissons, œufs
  boeuf: ({ scatter, blob, between }) =>
    scatter(20, 32, (i) => <path d={blob(between(4, 7.5), 0.25, 7)} fill={['#6f3a20', '#8a4b2a', '#a4603a'][i % 3]} />),
  boeuf_bord: ({ scatter, blob, between }) =>
    scatter(10, 60, (i) => <path d={blob(between(4, 6), 0.25, 7)} fill={['#6f3a20', '#8a4b2a'][i % 2]} />),
  boulettes: balls(7, 12, '#7d4123', '#a9663f', 36),
  steak: () => (
    <g transform="translate(6 4) rotate(-14)">
      <ellipse rx={39} ry={31} fill="#5d2f1a" />
      <ellipse rx={35} ry={27} fill="#7f4425" />
      {line('M-24-12L10 20M-12-20L24 14M4-23L31 4', '#4a2413', 4)}
    </g>
  ),
  falafels: balls(8, 12, '#8f5f2a', '#c8964f', 36),
  chipolatas: sausages('#8e4423', '#c06a3c', '#6d3017', 19),
  merguez: sausages('#8a2416', '#c4502f', '#5f150c', 14),
  poulet: ({ scatter }) =>
    scatter(9, 42, () => (
      <>
        <path d="M-15-5C-8-12 10-11 16-3C17 5 6 10-6 9C-14 8-19 1-15-5Z" fill="#c67f34" />
        <path d="M-11-4C-5-9 8-8 12-2C6 2-6 3-11-4Z" fill="#efc27c" />
        {line('M-5-7l5 11M4-7l4 9', '#a3611f', 2)}
      </>
    )),
  porc: ({ scatter }) =>
    scatter(7, 38, () => (
      <>
        <ellipse rx={15} ry={12} fill="#9c5a35" />
        <ellipse rx={12} ry={9} fill="#eec3a6" />
        {line('M-6-2q6-4 12 0', '#d9a283', 2)}
      </>
    )),
  nuggets: ({ scatter, blob }) =>
    scatter(7, 40, () => (
      <>
        <path d={blob(14, 0.16, 9)} fill="#c07a2a" />
        <path d={blob(10.5, 0.2, 9)} fill="#e8ab4e" />
        {line('M-4-4h.1M4-2h.1M-2 5h.1M5 5h.1', '#c07a2a', 2.6)}
      </>
    )),
  lardons: ({ scatter }) =>
    scatter(13, 46, () => (
      <>
        <rect x={-9} y={-4} width={18} height={8} rx={2.5} fill="#c8553d" />
        <rect x={-9} y={-1.5} width={18} height={3} fill="#f3c3a9" />
      </>
    )),
  jambon: ({ scatter }) =>
    scatter(8, 48, () => (
      <>
        <path d="M-13-6Q0-14 13-6L10 7Q0 1-10 7Z" fill="#e58d8d" />
        <path d="M-9-5Q0-10 9-5L7 1Q0-3-7 1Z" fill="#f7bcb8" />
      </>
    )),
  thon: ({ scatter, blob }) =>
    scatter(12, 40, () => (
      <>
        <path d={blob(10, 0.2, 8)} fill="#c79a78" />
        {line('M-6-3q6-3 12 0M-6 2q6-3 12 0', '#ecd3bd', 2.2)}
      </>
    )),
  saumon: fillet('#ee7f55', '#f8a684', '#fbd0bb'),
  saumon_fume: ({ scatter }) =>
    scatter(6, 36, () => (
      <>
        <path d="M-22-6C-12-18 8-14 22-9C18 0 20 8 10 12C-4 16-10 6-22 9C-18 3-24 0-22-6Z" fill="#e8703f" />
        <path d="M-18-5C-10-13 6-11 17-7C8-3 4 3-4 2C-10 1-14 2-18-5Z" fill="#f79a6c" />
        {line('M-10-9q4 9 0 17M2-11q5 10 2 20', '#fcd0b4', 1.8)}
      </>
    )),
  colin: fillet('#e4ddcb', '#ffffff', '#cfc5ad'),
  sardines: () =>
    [-14, 14].map((y) => (
      <g key={y} transform={`translate(0 ${y}) rotate(-22)`}>
        <path d="M-44 0Q-10-17 28-2L46-12Q41 0 46 12L28 3Q-10 16-44 0Z" fill="#7f95a3" />
        <path d="M-40-1Q-10-13 26-2Q-10-3-40-1Z" fill="#c3d2da" />
        <circle cx={-34} cy={-1} r={2} fill="#22303a" />
      </g>
    )),
  crevettes: ({ scatter }) =>
    scatter(8, 44, () => (
      <>
        {line('M-9 7C-14-10 8-16 13-1', '#ef8a62', 10)}
        {line('M-8 3C-9-7 5-11 10-3', '#fbc2a4', 3.5)}
        {line('M13-1l6 6M13-1l1 8', '#d95f35', 2.6)}
      </>
    )),
  oeuf: ({ scatter, blob }) =>
    scatter(2, 34, () => (
      <>
        <path d={blob(25, 0.13, 9)} fill="#fffdf7" />
        <circle r={10} fill="#f5a51d" />
        <circle cx={-3} cy={-3} r={3} fill="#fdd16c" />
      </>
    )),
  oeuf_dur: ({ scatter }) =>
    scatter(4, 40, () => (
      <>
        <ellipse rx={16} ry={12} fill="#e8e2d2" />
        <ellipse rx={14.5} ry={10.5} fill="#ffffff" />
        <circle cx={2} r={6.5} fill="#f6b52c" />
      </>
    )),
  brouilles: ({ scatter, blob }) =>
    scatter(13, 40, (i) => (
      <>
        <path d={blob(10, 0.2, 8)} fill="#e9b32f" />
        <path d={blob(7, 0.24, 8)} fill={i % 2 ? '#fbdc6b' : '#fff0ad'} />
      </>
    )),
  tofu: dice(14, 15, '#dfb873', '#f8e6bd', 46),

  // Fromages
  feta: dice(12, 10, '#e5e2d6', '#ffffff', 48),
  mozza: ({ scatter, blob }) =>
    scatter(8, 44, () => (
      <>
        <path d={blob(11, 0.14, 9)} fill="#eae3cd" />
        <path d={blob(8.5, 0.16, 9)} fill="#fffdf5" />
      </>
    )),
  fromage_frais: ({ scatter, blob, between }) =>
    scatter(20, 26, (i) => <path d={blob(between(4.5, 7.5), 0.2, 8)} fill={['#ffffff', '#f6f2e4', '#ebe5d0'][i % 3]} />),
  chevre: slices(6, 12, '#d8d0b8', '#fffdf5', undefined, 42),
  rape: ({ dust }) => line(dust(34, 42, 9), '#fbdc78', 2.8),

  // Légumes et fruits
  tomate: ({ scatter }) =>
    scatter(7, 48, () => (
      <>
        <path d="M-14 4A14 14 0 0 1 14 4Q0 13-14 4Z" fill="#c8321c" />
        <path d="M-10 3A10 10 0 0 1 10 3Q0 9-10 3Z" fill="#ee6547" />
        {line('M-4-1h.1M4-1h.1M0 3h.1', '#fbd38a', 2.6)}
      </>
    )),
  carotte: slices(11, 8, '#d9661b', '#f58a35', (r) => <circle r={r * 0.3} fill="#fbb065" />, 50),
  batonnets: ({ scatter }) =>
    scatter(9, 56, () => (
      <>
        <rect x={-21} y={-4.5} width={42} height={9} rx={3} fill="#d9661b" />
        <rect x={-19} y={-3} width={38} height={3.4} rx={1.7} fill="#f9a154" />
      </>
    )),
  courgette: slices(10, 11, '#3d7f33', '#e3eeb4', (r) => <circle r={r * 0.34} fill="#cadd8d" />, 48),
  concombre: slices(11, 11, '#2f6f35', '#d8efc0', (r) => line(`M${-r * 0.4} 0h.1M${r * 0.4} 0h.1M0 ${-r * 0.4}v.1M0 ${r * 0.4}v.1`, '#a9d089', 2.6), 52),
  aubergine: slices(9, 13, '#4b2a5e', '#e0c48c', (r) => line(`M${-r * 0.35} 0h.1M${r * 0.3} -3h.1M1 4h.1`, '#a97f45', 2.6), 48),
  poireau: slices(10, 9, '#7fb04a', '#e6f0bb', (r) => <circle r={r * 0.4} fill="none" stroke="#a6c96a" strokeWidth={1.6} />, 48),
  oignon: ({ scatter }) => scatter(9, 48, () => line('M-9 3A9 9 0 0 1 9 3', '#f2e3f0', 3.4)),
  poivron: ({ scatter }) =>
    scatter(9, 48, (i) => line('M-10 4Q0-9 11 1', i % 2 ? '#d9311f' : '#f0a81c', 5.5)),
  champignon: ({ scatter }) =>
    scatter(8, 46, () => (
      <>
        <path d="M-12 1A12 11 0 0 1 12 1Q5 5 4 3V10Q0 13-4 10V3Q-5 5-12 1Z" fill="#b9946a" />
        <path d="M-9-1A9 8 0 0 1 9-1Q4 2 2 1V8Q0 9-2 8V1Q-4 2-9-1Z" fill="#f2e4cd" />
      </>
    )),
  pois: balls(24, 4.6, '#58963a', '#a8d874'),
  mais: balls(22, 3.8, '#e9a918', '#fde07a'),
  haricots: beans('#7a1f22', '#c25a56'),
  haricots_blancs: beans('#dccfae', '#fffaf0'),
  pois_chiches: balls(18, 6, '#cc9a4a', '#f3d696', 50),
  pois_chiches_peu: balls(5, 6, '#cc9a4a', '#f3d696', 24),
  pois_chiches_tas: balls(40, 7, '#c2822f', '#eebd6d', 52),
  lentilles_grains: balls(11, 3.4, '#6d5b30', '#a8955a', 40),
  haricots_verts: ({ scatter }) =>
    scatter(17, 44, (i) => (
      <>
        {line('M-22 2Q0-6 22 2', i % 2 ? '#3f7d34' : '#569a42', 6)}
        {line('M-17 0Q0-6 15 0', '#9ed07a', 1.6)}
      </>
    )),
  endives: () =>
    [-24, 0, 24].map((y) => (
      <g key={y} transform={`translate(0 ${y}) rotate(-14)`}>
        <path d="M-46 0C-38-13-4-15 26-8C38-6 46-3 50 0C46 3 38 6 26 8C-4 15-38 13-46 0Z" fill="#e6e2b4" />
        <path d="M-42-1C-34-10-4-11 24-5C10-2-20 0-42-1Z" fill="#fbf9e6" />
        <path d="M28-8C40-6 47-3 50 0C47 3 40 6 28 8Q36 0 28-8Z" fill="#c9cf58" />
        {line('M-36 3Q-6 7 26 2', '#cfc98d', 1.8)}
      </g>
    )),
  brocoli: florets(8, '#3b7d38', '#74b45a', '#9cc777'),
  chou_fleur: florets(8, '#e9dfb9', '#fffdf0', '#cfe0a0'),
  legumes: ({ scatter }) =>
    scatter(20, 50, (i) => line('M-10 3Q0-6 10 2', ['#f58a35', '#d9311f', '#6fae45', '#f0c53a'][i % 4], 5)),
  epinards: ({ scatter, blob, between }) =>
    scatter(15, 44, (i) => <path d={blob(between(10, 15), 0.22, 9)} fill={['#2c5f2b', '#3b7d38', '#4f9446'][i % 3]} />),
  epinards_brins: ({ scatter }) =>
    scatter(10, 44, (i) => <path d="M-11 0Q-2-9 11 0Q-2 8-11 0Z" fill={i % 2 ? '#2c5f2b' : '#4f9446'} />),
  avocat: ({ scatter }) =>
    scatter(7, 42, () => (
      <>
        {line('M-15 6Q0-14 16 5', '#4e7d2d', 11)}
        {line('M-14 6Q0-12 15 5', '#d3e27a', 7)}
      </>
    )),
  patate_douce: dice(15, 16, '#d96f22', '#f7a457', 50),
  pdt: dice(13, 18, '#d9a43a', '#f8dc85', 50),
  frites: ({ scatter }) =>
    scatter(20, 48, () => (
      <>
        {line('M-15 0L15 0', '#d39a35', 7.5)}
        {line('M-13-1L12-1', '#f9d877', 4)}
      </>
    )),
  potiron: dice(14, 16, '#d97a12', '#f9b04a', 50),
  betterave: dice(14, 14, '#6d1238', '#a93264', 50),
  chou: ({ scatter }) =>
    scatter(30, 52, (i) => line('M-13 3Q-3-6 5 0T14-2', ['#e9f0cf', '#cfe0a3', '#f6f9e8'][i % 3], 3.6)),
  olives: ({ scatter }) =>
    scatter(9, 50, () => (
      <>
        <circle r={6.5} fill="#2e2a38" />
        <circle r={2.6} fill="#a33d32" />
      </>
    )),
  citron: () => (
    <g transform="translate(40 -36)">
      <circle r={17} fill="#f2c01b" />
      <circle r={14.5} fill="#fff4bb" />
      <circle r={12.5} fill="#f9da4d" />
      {line('M0-12V12M-10.5-6L10.5 6M-10.5 6L10.5-6', '#fff4bb', 2)}
    </g>
  ),
  banane: slices(9, 11, '#e9c659', '#fdf1c0', (r) => line(`M${-r * 0.2} 0h.1M${r * 0.2} 1h.1M0 ${-r * 0.25}h.1`, '#c9a13b', 2), 46),
  orange: slices(7, 14, '#ee8a1d', '#fbb03f', (r) => line(`M0 ${-r * 0.65}V${r * 0.65}M${-r * 0.56} ${-r * 0.32}L${r * 0.56} ${r * 0.32}M${-r * 0.56} ${r * 0.32}L${r * 0.56} ${-r * 0.32}`, '#fde0a6', 1.6), 46),
  ananas: ({ scatter }) =>
    scatter(11, 47, () => (
      <>
        <path d="M-11-7Q0-13 11-7L6 8Q0 5-6 8Z" fill="#e2a91c" />
        <path d="M-8-6Q0-10 8-6L5 4Q0 2-5 4Z" fill="#fde06a" />
        {line('M-3-6l1 8M3-6l-1 8', '#eab92c', 1.6)}
      </>
    )),
  raisin: balls(15, 8, '#5b2456', '#a06bb0', 44),
  kiwi: slices(8, 13, '#7d5a2f', '#8fc04a', (r) => (
    <>
      <circle r={r * 0.3} fill="#eef3c8" />
      {line(`M${r * 0.48} 0h.1M${-r * 0.48} 0h.1M0 ${r * 0.48}v.1M0 ${-r * 0.48}v.1M${r * 0.34} ${r * 0.34}h.1M${-r * 0.34} ${-r * 0.34}h.1M${r * 0.34} ${-r * 0.34}h.1M${-r * 0.34} ${r * 0.34}h.1`, '#2c3a17', 1.9)}
    </>
  ), 46),
  poire: ({ scatter }) =>
    scatter(7, 42, () => (
      <>
        <path d="M-19 5C-12-9 12-15 19-1C17 9-8 14-19 5Z" fill="#a9b43a" />
        <path d="M-15 4C-9-6 10-11 15-1C13 6-6 10-15 4Z" fill="#fbf4d2" />
        {line('M5-1l1 1M8 1l-1 1', '#7a4a22', 2)}
      </>
    )),
  noix: ({ scatter, blob }) =>
    scatter(9, 46, () => (
      <>
        <path d={blob(8.5, 0.22, 9)} fill="#9a6a38" />
        {line('M-4-3q4-3 8 0M-4 3q4-3 8 0', '#d6a66a', 2)}
      </>
    )),
  chocolat: ({ scatter }) =>
    scatter(10, 44, (i) => <path d="M-7-4L6-5L8 4L-6 5Z" fill={i % 2 ? '#4a2a1a' : '#6b4028'} />),
  pomme: ({ scatter }) =>
    scatter(8, 44, () => (
      <>
        <path d="M-17 4A17 15 0 0 1 17 4Q0 11-17 4Z" fill="#c62f2a" />
        <path d="M-14 4A14 11 0 0 1 14 4Q0 9-14 4Z" fill="#fdf3cf" />
        {line('M-2 2l1 2M3 2l-1 2', '#7a4a22', 2)}
      </>
    )),
  rouges: ({ scatter }) =>
    scatter(15, 42, (i) =>
      i % 3 === 0 ? (
        <>
          <circle r={7} fill="#3b3f86" />
          <circle cx={-2} cy={-2} r={2.4} fill="#8388c8" />
        </>
      ) : (
        <>
          <circle r={8} fill="#c21f45" />
          {line('M-3-3h.1M3-3h.1M0 1h.1M-4 3h.1M4 3h.1', '#f0708a', 3)}
        </>
      ),
    ),
  rouges_peu: balls(5, 7, '#c21f45', '#f0708a', 30),
  avoine: ({ scatter }) =>
    scatter(26, 40, () => (
      <>
        <ellipse rx={6} ry={4} fill="#c79f61" />
        <ellipse rx={4.6} ry={2.8} fill="#f0dab0" />
      </>
    )),
  amandes: ({ scatter }) =>
    scatter(11, 46, () => (
      <>
        <path d="M-10 0Q-2-8 10 0Q-2 8-10 0Z" fill="#a4632d" />
        {line('M-5-1Q1-3 5 0', '#d89b5f', 1.8)}
      </>
    )),
  herbes: ({ scatter }) =>
    scatter(9, 46, (i) => <path d="M-6 0Q-1-5 6 0Q-1 5-6 0Z" fill={i % 2 ? '#3b8a3a' : '#68b04d'} />),
}

export const layerNames = Object.keys(FOOD)

export function Layer({ name, tools }) {
  const [food, variant] = name.split(':')
  return FOOD[food](tools, variant)
}
