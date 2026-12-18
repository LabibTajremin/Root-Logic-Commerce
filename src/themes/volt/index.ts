import type { Theme } from '../_contract'
import { demo } from './demo'
import { CategoryNav, Footer, Header, Hero, ProductCard } from './slots'

// Figma: "Root Logic Commerce — Industry Themes (12)", page "Volt" (screens by Figma AI, tokens here).
export const theme: Theme = {
  id: 'volt',
  name: 'Volt',
  niche: 'Electrical goods — fans, lights, switches, wiring; bold and practical',
  preview: '/themes/volt.svg',
  defaults: {
    brand: { nameFont: 'archivo', siteFont: 'inter' },
    mode: { base: 'light', light: 50 },
    colors: { accent: '#B35F00', button: '#FFC21A', header: '#1B2430' },
    style: { card: 'bordered', showcase: 'grid', hover: 'lift', motion: 'subtle' },
    gallery: { thumbs: 'side' },
  },
  palette: {
    light: {
      surface: '#FFFFFF',
      soft: '#F1F3F6',
      muted: '#4F5A68',
      line: '#DDE2E8',
      accentTint: '#FFF3D6',
    },
    dark: {
      surface: '#151C26',
      soft: '#1C2531',
      muted: '#A5B0BE',
      line: '#2B3543',
      accentTint: '#33280F',
    },
  },
  radius: { card: 6, control: 4 },
  slots: { Header, Hero, ProductCard, CategoryNav, Footer },
  demo,
}
