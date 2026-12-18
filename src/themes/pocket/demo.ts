import type { ThemeDemoItem } from '../_contract'

/** Sample products for this theme; photos are in ./demo (made with Figma AI). */
export const demo: ThemeDemoItem[] = [
  {
    name: 'Nova X 5G Smartphone',
    category: 'Phones',
    price: 3299900,
    compareAtPrice: 3599900,
    description: '6.7" AMOLED, 8/256 GB, 5000 mAh.',
    image: '1.webp',
  },
  {
    name: 'True Wireless Earbuds',
    category: 'Audio',
    price: 249000,
    compareAtPrice: 299000,
    description: 'Noise cancelling, 30 h with the case.',
    image: '2.webp',
  },
  {
    name: '65W Fast Charger',
    category: 'Chargers',
    price: 159000,
    description: 'GaN, with a 1 m Type-C cable.',
    image: '3.webp',
  },
  {
    name: 'Power Bank 20000 mAh',
    category: 'Chargers',
    price: 229000,
    compareAtPrice: 269000,
    description: 'Charges two phones at once, 22.5 W.',
    image: '4.webp',
  },
]
