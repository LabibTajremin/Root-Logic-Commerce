import type { ThemeDemoItem } from '../_contract'

/** Sample products for this theme; photos are in ./demo (made with Figma AI). */
export const demo: ThemeDemoItem[] = [
  {
    name: 'Ceiling Fan 56"',
    category: 'Fans',
    price: 540000,
    compareAtPrice: 620000,
    description: 'Three blades, quiet copper motor, 5-year warranty.',
    image: '1.webp',
  },
  {
    name: 'LED Bulb 12W',
    category: 'Lights',
    price: 22000,
    compareAtPrice: 28000,
    description: 'Cool daylight, B22 base, 25,000 hours.',
    image: '2.webp',
  },
  {
    name: '4-Gang Switch Board',
    category: 'Switches',
    price: 65000,
    description: 'Modular plate, fire-resistant body.',
    image: '3.webp',
  },
  {
    name: 'Copper Wire 1.5 rm (90 m)',
    category: 'Wiring',
    price: 380000,
    compareAtPrice: 420000,
    description: 'Pure copper core, PVC insulated coil.',
    image: '4.webp',
  },
]
