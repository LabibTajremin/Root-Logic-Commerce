import type { ThemeDemoItem } from '../_contract'

/** Sample products for this theme; photos are in ./demo (made with Figma AI). */
export const demo: ThemeDemoItem[] = [
  {
    name: 'Velvet Matte Lipstick',
    category: 'Makeup',
    price: 89000,
    compareAtPrice: 109000,
    description: 'Rose red, long-wearing, no dry lips.',
    image: '1.webp',
  },
  {
    name: 'Glow Vitamin C Serum 30 ml',
    category: 'Skincare',
    price: 145000,
    compareAtPrice: 175000,
    description: 'Brightens dull skin in four weeks.',
    image: '2.webp',
  },
  {
    name: 'Silk Pressed Powder',
    category: 'Makeup',
    price: 99000,
    description: 'Light, matte finish with a mirror.',
    image: '3.webp',
  },
  {
    name: 'Blush Eau de Parfum 50 ml',
    category: 'Fragrance',
    price: 285000,
    compareAtPrice: 320000,
    description: 'Soft floral with a warm musk base.',
    image: '4.webp',
  },
]
