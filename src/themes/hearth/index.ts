import type { Theme } from '../_contract'
import { demo } from './demo'
import { CategoryNav, Footer, Header, Hero, ProductCard } from './slots'

// Figma: "Root Logic Commerce — Industry Themes (12)", page "Hearth" (screens by Figma AI, tokens here).
export const theme: Theme = {
  id: 'hearth',
  name: 'Hearth',
  niche: 'Furniture & home decor — calm, natural, warm wood',
  preview: '/themes/hearth.svg',
  defaults: {
    brand: { nameFont: 'lora', siteFont: 'manrope' },
    mode: { base: 'light', light: 0 },
    colors: { accent: '#8A5A3B', button: '#2F3A32', header: '#F7F3EC' },
    style: { card: 'flat', showcase: 'grid', hover: 'zoom', motion: 'smooth' },
  },
  palette: {
    light: {
      surface: '#FFFFFF',
      soft: '#F1ECE3',
      muted: '#5D584F',
      line: '#E2DACB',
      accentTint: '#F3E7DC',
    },
    dark: {
      surface: '#1A1916',
      soft: '#22201C',
      muted: '#B1AA9D',
      line: '#36322B',
      accentTint: '#33261C',
    },
  },
  radius: { card: 4, control: 4 },
  slots: { Header, Hero, ProductCard, CategoryNav, Footer },
  demo,
}
