import type { ThemeDemoItem } from '../_contract'

/** Sample products for this theme; photos are in ./demo (made with Figma AI). */
export const demo: ThemeDemoItem[] = [
  {
    name: 'Teak Lounge Chair',
    category: 'Living room',
    price: 1850000,
    compareAtPrice: 2100000,
    description: 'Solid teak with a linen cushion.',
    image: '1.webp',
  },
  {
    name: 'Ceramic Table Lamp',
    category: 'Lighting',
    price: 320000,
    compareAtPrice: 360000,
    description: 'Stoneware base, linen shade.',
    image: '2.webp',
  },
  {
    name: 'Round Side Table',
    category: 'Living room',
    price: 450000,
    description: 'Mango wood, three splayed legs.',
    image: '3.webp',
  },
  {
    name: 'Woven Rattan Basket',
    category: 'Decor',
    price: 145000,
    compareAtPrice: 170000,
    description: 'Hand-woven, with two handles.',
    image: '4.webp',
  },
]
