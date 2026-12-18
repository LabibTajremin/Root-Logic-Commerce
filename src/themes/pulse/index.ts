import type { Theme } from '../_contract'
import { demo } from './demo'
import { CategoryNav, Footer, Header, Hero, ProductCard } from './slots'

// Figma: "Root Logic Commerce — Industry Themes (12)", page "Pulse" (screens by Figma AI, tokens here).
export const theme: Theme = {
  id: 'pulse',
  name: 'Pulse',
  niche: 'Sports & fitness gear — dark, energetic, neon lime',
  preview: '/themes/pulse.svg',
  defaults: {
    brand: { nameFont: 'space-grotesk', siteFont: 'outfit' },
    mode: { base: 'dark', dark: 100 },
    colors: { accent: '#C6FF3D', button: '#C6FF3D', header: '#0A0A0A' },
    style: { card: 'bordered', showcase: 'grid', hover: 'lift', motion: 'playful' },
    gallery: { thumbs: 'side' },
  },
  palette: {
    light: {
      surface: '#FFFFFF',
      soft: '#F0F2EC',
      muted: '#535A4C',
      line: '#DFE3D8',
      accentTint: '#F0FFD0',
    },
    dark: {
      surface: '#141414',
      soft: '#1C1C1C',
      muted: '#A6A6A6',
      line: '#2C2C2C',
      accentTint: '#26300F',
    },
  },
  radius: { card: 12, control: 10 },
  slots: { Header, Hero, ProductCard, CategoryNav, Footer },
  demo,
}
