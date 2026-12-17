import type { Theme } from '../_contract'
import { demo } from './demo'
import { CategoryNav, Footer, Header, Hero, ProductCard } from './slots'

// Figma: "Root Logic Commerce — Industry Themes (12)", page "Thread" (screens by Figma AI, tokens here).
export const theme: Theme = {
  id: 'thread',
  name: 'Thread',
  niche: 'Clothing & fashion — clean editorial, black and white with a rust accent',
  preview: '/themes/thread.svg',
  defaults: {
    brand: { nameFont: 'playfair-display', siteFont: 'jost' },
    mode: { base: 'light', light: 100 },
    colors: { accent: '#9A3B2E', button: '#111111', header: '#FFFFFF' },
    style: { card: 'flat', showcase: 'grid', hover: 'zoom', motion: 'subtle' },
    gallery: { thumbs: 'side' },
  },
  palette: {
    light: {
      surface: '#FFFFFF',
      soft: '#F3F1EE',
      muted: '#5C5752',
      line: '#E6E2DC',
      accentTint: '#F6E7E3',
    },
    dark: {
      surface: '#141414',
      soft: '#1D1D1D',
      muted: '#A8A29C',
      line: '#2E2E2E',
      accentTint: '#2E1D1A',
    },
  },
  radius: { card: 0, control: 0 },
  slots: { Header, Hero, ProductCard, CategoryNav, Footer },
  demo,
}
