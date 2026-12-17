import { crossSite } from '@/server/cross-site'
import { runtime } from '@/server/runtime'

const handle = async (req: Request) =>
  crossSite(req)
    ? Response.json({ message: 'Cross-site request refused' }, { status: 403 })
    : (await runtime()).auth.handler(req)

export const GET = handle
export const POST = handle
