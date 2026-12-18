import type { ThemeDemoItem } from '../_contract'

/** Sample products for this theme; photos are in ./demo (made with Figma AI). */
export const demo: ThemeDemoItem[] = [
  {
    name: 'Classic White Sneaker',
    category: 'Sneakers',
    price: 349000,
    compareAtPrice: 399000,
    description: 'Leather upper, cushioned sole.',
    image: '1.webp',
  },
  {
    name: 'Volt Runner Mesh',
    category: 'Running',
    price: 429000,
    compareAtPrice: 499000,
    description: 'Breathable mesh, springy orange sole.',
    image: '2.webp',
  },
  {
    name: 'Brown Penny Loafer',
    category: 'Formal',
    price: 389000,
    description: 'Hand-finished leather, slip-on.',
    image: '3.webp',
  },
  {
    name: 'Tan Strap Sandal',
    category: 'Sandals',
    price: 169000,
    compareAtPrice: 199000,
    description: 'Soft leather straps, buckle fit.',
    image: '4.webp',
  },
]
