import type { ThemeDemoItem } from '../_contract'

/** Sample products for this theme; photos are in ./demo (made with Figma AI). */
export const demo: ThemeDemoItem[] = [
  {
    name: 'Solitaire Pendant Necklace',
    category: 'Necklaces',
    price: 1250000,
    compareAtPrice: 1400000,
    description: '18K gold-plated silver chain.',
    image: '1.webp',
  },
  {
    name: 'Classic Gold Watch',
    category: 'Watches',
    price: 890000,
    compareAtPrice: 990000,
    description: 'Leather strap, quartz, 3 ATM.',
    image: '2.webp',
  },
  {
    name: 'Promise Ring',
    category: 'Rings',
    price: 650000,
    description: 'Gold-plated silver with a clear stone.',
    image: '3.webp',
  },
  {
    name: 'Pearl Drop Earrings',
    category: 'Earrings',
    price: 390000,
    compareAtPrice: 450000,
    description: 'Freshwater pearls, gold hooks.',
    image: '4.webp',
  },
]
