import type { Theme } from '../_contract'
import { Hero, ProductCard } from './slots'

// Figma: "Root Logic Commerce — Industry Themes (12)", page "Folio" (screens by Figma AI, tokens here).
export const theme: Theme = {
  id: 'folio',
  name: 'Folio',
  niche: 'Books & stationery — scholarly, ink blue on paper',
  preview: '/themes/folio.svg',
  defaults: {
    brand: { nameFont: 'fraunces', siteFont: 'dm-sans' },
    mode: { base: 'light', light: 0 },
    colors: { accent: '#1F4E8C', button: '#1F4E8C', header: '#FBF9F4' },
    style: { card: 'bordered', showcase: 'list', hover: 'lift', motion: 'subtle' },
  },
  palette: {
    light: {
      surface: '#FFFFFF',
      soft: '#F2EEE4',
      muted: '#54595F',
      line: '#E3DDCF',
      accentTint: '#E3ECF7',
    },
    dark: {
      surface: '#151A22',
      soft: '#1C222C',
      muted: '#A9B1BC',
      line: '#2C3440',
      accentTint: '#18263A',
    },
  },
  radius: { card: 8, control: 6 },
  slots: { Hero, ProductCard },
}
