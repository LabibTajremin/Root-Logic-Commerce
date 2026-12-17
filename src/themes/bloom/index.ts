import type { Theme } from '../_contract'
import { demo } from './demo'
import { CategoryNav, Footer, Header, Hero, ProductCard } from './slots'

// Figma: "Root Logic Commerce — Industry Themes (12)", page "Bloom" (screens by Figma AI, tokens here).
export const theme: Theme = {
  id: 'bloom',
  name: 'Bloom',
  niche: 'Beauty & cosmetics — soft blush, airy and elegant',
  preview: '/themes/bloom.svg',
  defaults: {
    brand: { nameFont: 'dm-serif-display', siteFont: 'nunito' },
    mode: { base: 'light', light: 0 },
    colors: { accent: '#B04A6E', button: '#8E3B5B', header: '#FFF5F7' },
    style: { card: 'flat', showcase: 'grid', hover: 'zoom', motion: 'smooth' },
    gallery: { thumbs: 'side' },
  },
  palette: {
    light: {
      surface: '#FFFFFF',
      soft: '#FBEFF2',
      muted: '#6B5560',
      line: '#F0DDE3',
      accentTint: '#FBE4EC',
    },
    dark: {
      surface: '#1D1620',
      soft: '#261C2A',
      muted: '#C3ADB9',
      line: '#3A2C3F',
      accentTint: '#3A1F2C',
    },
  },
  radius: { card: 24, control: 999 },
  slots: { Header, Hero, ProductCard, CategoryNav, Footer },
  demo,
}
