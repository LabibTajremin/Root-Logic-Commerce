import type { ColourLabels } from './colour-rows'

export const colourLabels = (t: (k: string) => string): ColourLabels => ({
  name: t('colours.name'),
  photo: t('colours.photo'),
  stock: t('colours.stock'),
  another: t('colours.another'),
  example: t('colours.example'),
})
