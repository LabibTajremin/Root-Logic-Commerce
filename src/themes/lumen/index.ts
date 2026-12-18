import type { Theme } from '../_contract'
import { demo } from './demo'
import { CategoryNav, Footer, Header, Hero, ProductCard } from './slots'

// Figma: "Root Logic Commerce — Industry Themes (12)", page "Lumen" (screens by Figma AI, tokens here).
export const theme: Theme = {
  id: 'lumen',
  name: 'Lumen',
  niche: 'Jewellery & watches — black and gold luxury',
  preview: '/themes/lumen.svg',
  defaults: {
    brand: { nameFont: 'cormorant-garamond', siteFont: 'manrope' },
    mode: { base: 'dark', dark: 100 },
    colors: { accent: '#C9A24B', button: '#C9A24B', header: '#0A0A0A' },
    style: { card: 'flat', showcase: 'grid', hover: 'glow', motion: 'smooth' },
    gallery: { thumbs: 'side' },
  },
  palette: {
    light: {
      surface: '#FFFFFF',
      soft: '#F5F1E8',
      muted: '#5E5747',
      line: '#E6DFCC',
      accentTint: '#F6EDD5',
    },
    dark: {
      surface: '#121212',
      soft: '#1A1A1A',
      muted: '#B3AC9A',
      line: '#2C2A24',
      accentTint: '#2E2614',
    },
  },
  radius: { card: 2, control: 2 },
  slots: { Header, Hero, ProductCard, CategoryNav, Footer },
  demo,
}
