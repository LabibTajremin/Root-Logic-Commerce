import type { ThemeDemoItem } from '../_contract'

/** Sample products for this theme; photos are in ./demo (made with Figma AI). */
export const demo: ThemeDemoItem[] = [
  {
    name: 'Rust Linen Camp Shirt',
    category: 'Clothing',
    price: 185000,
    compareAtPrice: 220000,
    description: 'Relaxed short-sleeve linen, breathes in the heat.',
    image: '1.webp',
  },
  {
    name: 'Cream Tie-Waist Midi Dress',
    category: 'Clothing',
    price: 320000,
    compareAtPrice: 380000,
    description: 'Sleeveless cotton with a soft tie at the waist.',
    image: '2.webp',
  },
  {
    name: 'Black Wide-Leg Trousers',
    category: 'Bottoms',
    price: 240000,
    description: 'High waist, pressed pleats, easy fit.',
    image: '3.webp',
  },
  {
    name: 'Striped Knit Sweater',
    category: 'Knitwear',
    price: 290000,
    compareAtPrice: 340000,
    description: 'Cream cotton knit with bold black stripes.',
    image: '4.webp',
  },
]
