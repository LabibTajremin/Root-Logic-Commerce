import type { Theme } from '../_contract'
import { demo } from './demo'
import { CategoryNav, Footer, Header, Hero, ProductCard } from './slots'

// Figma: "Root Logic Commerce — Industry Themes (12)", page "Pocket" (screens by Figma AI, tokens here).
export const theme: Theme = {
  id: 'pocket',
  name: 'Pocket',
  niche: 'Mobile phones & accessories — dark, glossy, tech-first',
  preview: '/themes/pocket.svg',
  defaults: {
    brand: { nameFont: 'sora', siteFont: 'inter' },
    mode: { base: 'dark', dark: 0 },
    colors: { accent: '#4C8DFF', button: '#3D7BFF', header: '#0B1020' },
    style: { card: 'glass', showcase: 'carousel', hover: 'glow', motion: 'smooth' },
    gallery: { thumbs: 'side' },
  },
  palette: {
    light: {
      surface: '#FFFFFF',
      soft: '#EEF2FA',
      muted: '#4C5670',
      line: '#DCE3F0',
      accentTint: '#E3ECFF',
    },
    dark: {
      surface: '#121A2E',
      soft: '#18213A',
      muted: '#A3AECB',
      line: '#26314D',
      accentTint: '#16264A',
    },
  },
  radius: { card: 22, control: 14 },
  slots: { Header, Hero, ProductCard, CategoryNav, Footer },
  demo,
}
