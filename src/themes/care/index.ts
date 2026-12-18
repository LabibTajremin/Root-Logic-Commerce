import type { Theme } from '../_contract'
import { demo } from './demo'
import { CategoryNav, Footer, Header, Hero, ProductCard } from './slots'

// Figma: "Root Logic Commerce — Industry Themes (12)", page "Care" (screens by Figma AI, tokens here).
export const theme: Theme = {
  id: 'care',
  name: 'Care',
  niche: 'Pharmacy & health — clean, trustworthy, teal',
  preview: '/themes/care.svg',
  defaults: {
    brand: { nameFont: 'manrope', siteFont: 'inter' },
    mode: { base: 'light', light: 100 },
    colors: { accent: '#0B7A6E', button: '#0B7A6E', header: '#FFFFFF' },
    style: { card: 'bordered', showcase: 'grid', hover: 'none', motion: 'subtle' },
    gallery: { thumbs: 'side' },
  },
  palette: {
    light: {
      surface: '#FFFFFF',
      soft: '#EEF6F5',
      muted: '#4E5D5B',
      line: '#DCE9E7',
      accentTint: '#DDF2EF',
    },
    dark: {
      surface: '#121C1C',
      soft: '#182424',
      muted: '#A3B8B5',
      line: '#283838',
      accentTint: '#14302C',
    },
  },
  radius: { card: 12, control: 10 },
  slots: { Header, Hero, ProductCard, CategoryNav, Footer },
  demo,
}
