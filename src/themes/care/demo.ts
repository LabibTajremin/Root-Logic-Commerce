import type { ThemeDemoItem } from '../_contract'

/** Sample products for this theme; photos are in ./demo (made with Figma AI). */
export const demo: ThemeDemoItem[] = [
  {
    name: 'Digital Thermometer',
    category: 'Devices',
    price: 35000,
    compareAtPrice: 42000,
    description: 'Reads in 10 seconds, fever beep.',
    image: '1.webp',
  },
  {
    name: 'Home First Aid Box',
    category: 'First aid',
    price: 125000,
    compareAtPrice: 145000,
    description: 'Bandages, gauze, antiseptic and more.',
    image: '2.webp',
  },
  {
    name: 'BP Monitor (Upper Arm)',
    category: 'Devices',
    price: 295000,
    description: 'One-touch reading, 60 memories.',
    image: '3.webp',
  },
  {
    name: 'Weekly Pill Organiser',
    category: 'Daily care',
    price: 29000,
    compareAtPrice: 35000,
    description: 'Seven days, morning and night.',
    image: '4.webp',
  },
]
