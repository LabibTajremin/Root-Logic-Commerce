import type { Theme } from '../_contract'
import { demo } from './demo'
import { CategoryNav, Footer, Header, Hero, ProductCard } from './slots'

// Figma: "Root Logic Commerce — Industry Themes (12)", page "Tanti" (screens by Figma AI, tokens here).
export const theme: Theme = {
  id: 'tanti',
  name: 'Tanti',
  niche: 'Saree, panjabi & deshi handloom — festive red and cream, Bangla-first',
  preview: '/themes/tanti.svg',
  defaults: {
    brand: { nameFont: 'fraunces', siteFont: 'hind-siliguri' },
    mode: { base: 'light', light: 0 },
    colors: { accent: '#B3261E', button: '#7A1F1F', header: '#FFF6E9' },
    style: { card: 'bordered', showcase: 'grid', hover: 'zoom', motion: 'smooth' },
    gallery: { thumbs: 'side' },
  },
  palette: {
    light: {
      surface: '#FFFFFF',
      soft: '#FBEEDB',
      muted: '#62504A',
      line: '#EEDCC2',
      accentTint: '#FBE3DD',
    },
    dark: {
      surface: '#1F1514',
      soft: '#291B19',
      muted: '#C4AFA6',
      line: '#3D2A27',
      accentTint: '#3A1A17',
    },
  },
  radius: { card: 14, control: 10 },
  slots: { Header, Hero, ProductCard, CategoryNav, Footer },
  demo,
}
