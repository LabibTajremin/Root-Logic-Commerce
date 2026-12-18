import type { Theme } from '../_contract'
import { demo } from './demo'
import { CategoryNav, Footer, Header, Hero, ProductCard } from './slots'

// Figma: "Root Logic Commerce — Industry Themes (12)", page "Stride" (screens by Figma AI, tokens here).
export const theme: Theme = {
  id: 'stride',
  name: 'Stride',
  niche: 'Shoes & sneakers — loud, sporty, big type',
  preview: '/themes/stride.svg',
  defaults: {
    brand: { nameFont: 'bebas-neue', siteFont: 'archivo' },
    mode: { base: 'light', light: 100 },
    colors: { accent: '#E8430F', button: '#111111', header: '#FFFFFF' },
    style: { card: 'elevated', showcase: 'carousel', hover: 'lift', motion: 'playful' },
    gallery: { thumbs: 'side' },
  },
  palette: {
    light: {
      surface: '#FFFFFF',
      soft: '#F2F2F0',
      muted: '#585858',
      line: '#E4E4E0',
      accentTint: '#FDE6DE',
    },
    dark: {
      surface: '#151515',
      soft: '#1E1E1E',
      muted: '#A9A9A9',
      line: '#2F2F2F',
      accentTint: '#3A1E14',
    },
  },
  radius: { card: 16, control: 24 },
  slots: { Header, Hero, ProductCard, CategoryNav, Footer },
  demo,
}
