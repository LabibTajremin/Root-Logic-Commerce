import { origin } from '../../origin'
import { shopper } from '../../shopper'

/** H7: a re-order reminder's link — counted as opened, then on to the product. */
export const GET = async (_: Request, { params }: { params: Promise<{ token: string }> }) => {
  const [{ marketing, store }, { token }, base] = await Promise.all([shopper(), params, origin()])
  return Response.redirect(`${base}${await marketing.open(store.id, token)}`, 303)
}
