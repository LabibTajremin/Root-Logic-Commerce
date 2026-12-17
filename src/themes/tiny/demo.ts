import type { ThemeDemoItem } from '../_contract'

/** Sample products for this theme; photos are in ./demo (made with Figma AI). */
export const demo: ThemeDemoItem[] = [
  {
    name: 'Cuddly Teddy Bear',
    category: 'Toys',
    price: 99000,
    compareAtPrice: 129000,
    description: 'Soft, washable, safe for little ones.',
    image: '1.webp',
  },
  {
    name: 'Wooden Stacking Blocks',
    category: 'Toys',
    price: 75000,
    description: 'Twelve bright blocks, non-toxic paint.',
    image: '2.webp',
  },
  {
    name: 'Cotton Baby Romper',
    category: 'Baby',
    price: 59000,
    compareAtPrice: 69000,
    description: 'Pure cotton, snaps for easy changes.',
    image: '3.webp',
  },
  {
    name: 'Red Toy Car',
    category: 'Toys',
    price: 45000,
    compareAtPrice: 55000,
    description: 'Sturdy wheels, rounded edges.',
    image: '4.webp',
  },
]
