import type { ThemeDemoItem } from '../_contract'

/** Sample products for this theme; photos are in ./demo (made with Figma AI). */
export const demo: ThemeDemoItem[] = [
  {
    name: 'Navy Hardcover Notebook',
    category: 'Notebooks',
    price: 45000,
    compareAtPrice: 55000,
    description: 'A5, 200 ruled pages, elastic band.',
    image: '1.webp',
  },
  {
    name: 'Gold Nib Fountain Pen',
    category: 'Pens',
    price: 125000,
    compareAtPrice: 150000,
    description: 'Smooth medium nib, converter included.',
    image: '2.webp',
  },
  {
    name: 'Classic Reading Set (4)',
    category: 'Books',
    price: 180000,
    description: 'Four cloth-bound classics.',
    image: '3.webp',
  },
  {
    name: 'Wooden Desk Organiser',
    category: 'Desk',
    price: 89000,
    compareAtPrice: 99000,
    description: 'Walnut finish, three compartments.',
    image: '4.webp',
  },
]
