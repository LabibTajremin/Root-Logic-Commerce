import type { Theme } from '../_contract'
import { demo } from './demo'
import { CategoryNav, Footer, Header, Hero, ProductCard } from './slots'

// Figma: "Root Logic Commerce — Industry Themes (12)", page "Tiny" (screens by Figma AI, tokens here).
export const theme: Theme = {
  id: 'tiny',
  name: 'Tiny',
  niche: 'Kids, toys & baby — bright, round and playful',
  preview: '/themes/tiny.svg',
  defaults: {
    brand: { nameFont: 'nunito', siteFont: 'nunito' },
    mode: { base: 'light', light: 0 },
    colors: { accent: '#D9480F', button: '#5B4BDB', header: '#FFF8E7' },
    style: { card: 'elevated', showcase: 'grid', hover: 'lift', motion: 'playful' },
    gallery: { thumbs: 'side' },
  },
  palette: {
    light: {
      surface: '#FFFFFF',
      soft: '#FFF1D6',
      muted: '#5E5470',
      line: '#F1E3C4',
      accentTint: '#FFE8D6',
    },
    dark: {
      surface: '#1A1730',
      soft: '#221E3D',
      muted: '#B6AED0',
      line: '#332D55',
      accentTint: '#3A2418',
    },
  },
  radius: { card: 28, control: 18 },
  slots: { Header, Hero, ProductCard, CategoryNav, Footer },
  demo,
}
