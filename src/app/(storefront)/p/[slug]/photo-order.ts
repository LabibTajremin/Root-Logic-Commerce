import type { ImageView } from '@/themes/_contract'

/**
 * The page opens on the photo of the option that is picked first: if the first photo shows
 * another colour (that one is sold out), the matching photo moves to the front.
 */
export const photosFor = (images: ImageView[], picked: string[]) => {
  const first = images[0]?.option
  const match = images.find((i) => i.option && picked.includes(i.option))
  if (!first || !match || picked.includes(first)) return images
  return [match, ...images.filter((i) => i !== match)]
}

/** The combination a product page opens on: the first one in stock. */
export const firstPick = <V extends { stock: number }>(variants: V[]) =>
  variants.find((v) => v.stock > 0) ?? variants[0]
