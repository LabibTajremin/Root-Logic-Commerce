/**
 * BUG-14: Better Auth skips its origin check when a request carries no cookies, so a foreign
 * page could still sign a browser in. A write whose Origin is not this host is refused.
 */
export const crossSite = (req: Request) => {
  if (req.method === 'GET') return false
  const from = req.headers.get('origin')
  if (from === null) return req.headers.get('sec-fetch-site') === 'cross-site'
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host')
  return URL.canParse(from) ? new URL(from).host !== host : true
}
