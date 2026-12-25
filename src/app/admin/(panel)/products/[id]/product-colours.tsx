import Image from 'next/image'
import { colourOption, type Product, type Variant } from '@/modules/catalog'
import { ActionForm } from '@/ui/action-form'
import { photoTypes } from '@/ui/photo-types'
import { Button, Card } from '@/ui/primitives'
import { adminContext } from '../../context'
import { addColours, removeColour, setColourPhoto } from '../colour-actions'
import { ColourRows } from '../colour-rows'
import { colourLabels } from '../colour-labels'

/** The product's colours: each with its own photo, shown when a shopper picks that colour. */
export const ProductColours = async ({
  product: p,
  variants,
}: {
  product: Product
  variants: Variant[]
}) => {
  const { media, store, t } = await adminContext('products.manage')
  const option = colourOption(p.options)
  const photos = new Map(
    (await media.forProducts(store.id, [p.id])).map((r) => [r.optionValue, r.media]),
  )
  return (
    <Card className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 id="colours" className="scroll-mt-20 font-semibold">
          {t('colours.title')}
        </h2>
        <p className="text-sm text-muted">{t('colours.hint')}</p>
      </div>
      {option && (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2" data-testid="product-colours">
          {option.values.map((name) => {
            const photo = photos.get(name)
            const stock = variants
              .filter((v) => v.options[option.name] === name)
              .reduce((n, v) => n + v.stock, 0)
            return (
              <li key={name} className="flex gap-3 rounded-control border border-line p-3">
                <span className="relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-control bg-soft text-center text-xs text-muted">
                  {photo ? (
                    <Image
                      src={`/api/media/${photo.id}`}
                      alt={name}
                      fill
                      sizes="160px"
                      className="object-cover"
                    />
                  ) : (
                    t('colours.noPhoto')
                  )}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="font-semibold">{name}</p>
                  <p className="text-xs text-muted">{t('products.inStock', { n: stock })}</p>
                  <ActionForm action={setColourPhoto} className="flex flex-col gap-1">
                    <input type="hidden" name="productId" value={p.id} />
                    <input type="hidden" name="colour" value={name} />
                    <input
                      name="file"
                      type="file"
                      required
                      accept={photoTypes}
                      aria-label={t('colours.newPhoto', { name })}
                      className="min-h-11 w-full py-2 text-sm"
                    />
                    <button className="min-h-11 self-start text-sm font-semibold underline">
                      {t(photo ? 'colours.replace' : 'colours.upload')}
                    </button>
                  </ActionForm>
                  <ActionForm action={removeColour}>
                    <input type="hidden" name="productId" value={p.id} />
                    <input type="hidden" name="colour" value={name} />
                    <button className="min-h-11 text-sm text-danger underline">
                      {t('colours.remove', { name })}
                    </button>
                  </ActionForm>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      <ActionForm action={addColours} className="flex flex-col gap-3">
        <input type="hidden" name="productId" value={p.id} />
        <ColourRows start={1} labels={colourLabels(t)} />
        <Button type="submit" icon="check" className="self-start">
          {t('colours.add')}
        </Button>
      </ActionForm>
    </Card>
  )
}
