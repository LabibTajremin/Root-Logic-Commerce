// Attar Aloy demo shop: one source for the rendered pictures and the seed.
// Prices are taka; the seed turns them into minor units.

export type Look = { liquid: string; bg: [string, string] }
type Base = {
  key: string
  name: string
  description: string
  badge?: [string, 'accent' | 'success' | 'danger']
}
export type Attar = Base &
  Look & {
    kind: 'attar'
    prices: [number, number, number]
    was?: [number, number, number]
    stock: [number, number, number]
  }
export type Spray = Base &
  Look & {
    kind: 'spray'
    prices: [number, number]
    was?: [number, number]
    stock: [number, number]
  }
export type Box = Base &
  Look & { kind: 'box'; price: number; was?: number; stock: number; ribbon: string }
export type Item = Attar | Spray | Box

export const attarSizes = ['3 ml', '6 ml', '12 ml'] as const
export const spraySizes = ['150 ml', '200 ml'] as const

const notes = (top: string, heart: string, base: string, extra: string) =>
  `${extra}\n\nTop: ${top}. Heart: ${heart}. Base: ${base}.\n\nAlcohol-free concentrated perfume oil (আতর). Two dabs on the wrist and behind the ears last most of the day.`

export const items: Item[] = [
  {
    key: 'oud-al-layl',
    kind: 'attar',
    name: 'Oud Al Layl Attar',
    description: notes(
      'saffron, pink pepper',
      'aged Assam oud, rose',
      'leather, amber',
      'Our signature night oud: smoky, warm and deep, made for weddings and Jumu’ah.',
    ),
    prices: [550, 990, 1850],
    was: [650, 1150, 2200],
    stock: [40, 32, 18],
    badge: ['Bestseller', 'accent'],
    liquid: '#5A2A1A',
    bg: ['#F4EAE2', '#DCC5B4'],
  },
  {
    key: 'white-musk',
    kind: 'attar',
    name: 'White Musk Attar',
    description: notes(
      'pear, bergamot',
      'white musk, lily',
      'soft woods',
      'Clean, powdery and close to the skin: an everyday attar for office and campus.',
    ),
    prices: [350, 650, 1200],
    stock: [60, 45, 3],
    liquid: '#EDE3D2',
    bg: ['#F5F6F9', '#DDE1EA'],
  },
  {
    key: 'rose-taifi',
    kind: 'attar',
    name: 'Rose Taifi Attar',
    description: notes(
      'lychee, rose petals',
      'Taif rose absolute',
      'musk, sandalwood',
      'Hand-picked Taif rose from the mountains of Saudi Arabia: rich, jammy and romantic.',
    ),
    prices: [650, 1200, 2250],
    stock: [0, 0, 0],
    liquid: '#B8325E',
    bg: ['#FBEFF3', '#EBC8D4'],
  },
  {
    key: 'jannatul-firdaus',
    kind: 'attar',
    name: 'Jannatul Firdaus Attar',
    description: notes(
      'green leaves, lemon',
      'jasmine, lily of the valley',
      'musk, vanilla',
      'The classic “garden of paradise”: green, floral and loved by every generation.',
    ),
    prices: [400, 750, 1400],
    stock: [55, 40, 22],
    liquid: '#C9B24E',
    bg: ['#F5F3E4', '#DEDAB8'],
  },
  {
    key: 'mukhallat-amber',
    kind: 'attar',
    name: 'Mukhallat Amber Attar',
    description: notes(
      'cardamom, orange',
      'amber, labdanum',
      'tonka, benzoin',
      'A golden blend of amber and spice that warms up beautifully in winter.',
    ),
    prices: [600, 1100, 2000],
    was: [720, 1300, 2400],
    stock: [30, 26, 12],
    badge: ['Eid offer', 'danger'],
    liquid: '#B4661C',
    bg: ['#F8EDDD', '#E6C9A3'],
  },
  {
    key: 'black-musk-kasturi',
    kind: 'attar',
    name: 'Black Musk Kasturi',
    description: notes(
      'black pepper',
      'kasturi musk, patchouli',
      'oud, vetiver',
      'Dark and animalic in the old style, for those who want to be noticed.',
    ),
    prices: [500, 920, 1700],
    stock: [35, 28, 14],
    liquid: '#2E2224',
    bg: ['#EEEAF0', '#CFC6D6'],
  },
  {
    key: 'beli-phool',
    kind: 'attar',
    name: 'Beli Phool Attar',
    description: notes(
      'green tea',
      'Arabian jasmine (বেলি ফুল)',
      'white musk',
      'The scent of a beli garland after rain: fresh, sweet and very Bangladeshi.',
    ),
    prices: [380, 700, 1300],
    stock: [48, 36, 20],
    badge: ['New', 'success'],
    liquid: '#E6DDB0',
    bg: ['#F0F6EE', '#CFE0CB'],
  },
  {
    key: 'sandal-chandan',
    kind: 'attar',
    name: 'Sandal Chandan Attar',
    description: notes(
      'cardamom',
      'Mysore sandalwood',
      'cedar, musk',
      'Creamy sandalwood (চন্দন) that calms the mind; a favourite for prayer.',
    ),
    prices: [450, 850, 1600],
    stock: [42, 30, 16],
    liquid: '#C48B4E',
    bg: ['#F7EEE4', '#E2CDB5'],
  },
  {
    key: 'aqua-fresh',
    kind: 'spray',
    name: 'Aloy Aqua Fresh Body Spray',
    description:
      'Marine notes, mint and cedar. A cool, sporty spray that keeps you fresh through Dhaka traffic.\n\nNo gas, no stains. Spray from 15 cm on clothes and skin.',
    prices: [450, 580],
    stock: [50, 40],
    liquid: '#2C6E9C',
    bg: ['#EAF2F8', '#C7DAE8'],
  },
  {
    key: 'velvet-oud',
    kind: 'spray',
    name: 'Velvet Oud Body Spray',
    description:
      'Oud, rose and smoked woods in a light spray: our attar’s character for daily wear.\n\nNo gas, no stains. Spray from 15 cm on clothes and skin.',
    prices: [550, 690],
    was: [650, 790],
    stock: [36, 28],
    badge: ['Sale', 'danger'],
    liquid: '#4A2A38',
    bg: ['#F2E8EC', '#D9C3CD'],
  },
  {
    key: 'blossom-mist',
    kind: 'spray',
    name: 'Blossom Mist Body Spray',
    description:
      'Peony, pink pear and soft musk. Light, pretty and easy for every day.\n\nNo gas, no stains. Spray from 15 cm on clothes and skin.',
    prices: [420, 540],
    stock: [44, 38],
    badge: ['New', 'success'],
    liquid: '#DD8FAA',
    bg: ['#FCEEF3', '#F0CDD9'],
  },
  {
    key: 'midnight-sport',
    kind: 'spray',
    name: 'Midnight Sport Body Spray',
    description:
      'Grapefruit, lavender and tonka: a bold evening spray with long projection.\n\nNo gas, no stains. Spray from 15 cm on clothes and skin.',
    prices: [480, 620],
    stock: [38, 30],
    liquid: '#1E2944',
    bg: ['#EBEDF3', '#C8CEDD'],
  },
  {
    key: 'eid-gift-trio',
    kind: 'box',
    name: 'Eid Gift Box: Trio of Attars',
    description:
      'Oud Al Layl, White Musk and Jannatul Firdaus, 6 ml each, in our velvet-lined keepsake box with a handwritten card.\n\nThe gift everyone asks for at Eid.',
    price: 2250,
    was: 2390,
    stock: 25,
    badge: ['Gift', 'accent'],
    liquid: '#6B5B8C',
    ribbon: '#D8B66A',
    bg: ['#F1EDF6', '#D3CAE2'],
  },
  {
    key: 'couple-set',
    kind: 'box',
    name: 'His & Hers Couple Set',
    description:
      'Velvet Oud Body Spray 200 ml for him, Blossom Mist 200 ml for her, packed together in a gift box.\n\nPerfect for weddings and anniversaries.',
    price: 1150,
    was: 1230,
    stock: 20,
    liquid: '#B76E8A',
    ribbon: '#F3E6D8',
    bg: ['#FAEFF3', '#E8C9D6'],
  },
]

export const categories = {
  attar: { name: 'Attar', description: 'Alcohol-free perfume oils (আতর), in 3, 6 and 12 ml.' },
  spray: { name: 'Body Spray', description: 'Light, gas-free body sprays for every day.' },
  box: { name: 'Gift Box', description: 'Ready-to-gift sets in our keepsake boxes.' },
} as const

export const posters = [
  {
    key: 'poster-eid',
    bg: ['#3E3258', '#6B5B8C'],
    picks: ['oud-al-layl', 'eid-gift-trio', 'white-musk'],
  },
  {
    key: 'poster-spray',
    bg: ['#8E4D66', '#D59AB0'],
    picks: ['blossom-mist', 'velvet-oud', 'aqua-fresh'],
  },
] as const
