import type { ThemeDemoItem } from '../_contract'

/** Sample products for this theme; photos are in ./demo (made with Figma AI). */
export const demo: ThemeDemoItem[] = [
  {
    name: 'Red Jamdani Saree',
    category: 'Saree',
    price: 850000,
    compareAtPrice: 950000,
    description: 'Hand-woven in Rupganj, gold zari border.',
    image: '1.webp',
  },
  {
    name: 'White Cotton Panjabi',
    category: 'Panjabi',
    price: 245000,
    compareAtPrice: 280000,
    description: 'Handloom cotton with embroidered placket.',
    image: '2.webp',
  },
  {
    name: 'Checked Cotton Gamcha',
    category: 'Gamcha',
    price: 35000,
    description: 'Soft handloom, quick-drying.',
    image: '3.webp',
  },
  {
    name: 'Kantha Stitch Shawl',
    category: 'Kantha',
    price: 320000,
    compareAtPrice: 360000,
    description: 'Cream cotton with red hand stitching.',
    image: '4.webp',
  },
]
