import type { ThemeDemoItem } from '../_contract'

/** Sample products for this theme; photos are in ./demo (made with Figma AI). */
export const demo: ThemeDemoItem[] = [
  {
    name: 'Hex Dumbbells 2 × 5 kg',
    category: 'Strength',
    price: 320000,
    compareAtPrice: 360000,
    description: 'Rubber coated, knurled grip.',
    image: '1.webp',
  },
  {
    name: 'Grip Yoga Mat 6 mm',
    category: 'Yoga',
    price: 129000,
    compareAtPrice: 149000,
    description: 'Non-slip, with a carry strap.',
    image: '2.webp',
  },
  {
    name: 'Match Football Size 5',
    category: 'Team sports',
    price: 149000,
    description: 'Stitched panels, all-weather.',
    image: '3.webp',
  },
  {
    name: 'Steel Sports Bottle 750 ml',
    category: 'Accessories',
    price: 89000,
    compareAtPrice: 99000,
    description: 'Keeps water cold for 24 h.',
    image: '4.webp',
  },
]
