import { parseEmbed } from '@/modules/promotions'
import { DomainError } from '@/modules/shared'

/** J7: the help topics a video guide can sit on (the Help page's sections). */
export const guideTopics = ['start', 'orders', 'design'] as const
export type GuideTopic = (typeof guideTopics)[number]

export type GuidesRepo = {
  list(): Promise<{ topic: string; url: string }[]>
  set(topic: GuideTopic, url: string): Promise<void>
  remove(topic: GuideTopic): Promise<void>
}

/** J7: Root Logic Lab's video guides, one YouTube video per help topic, for every shop. */
export const createGuides = ({ repo }: { repo: GuidesRepo }) => ({
  /** Topic → its video, played through the privacy-friendly facade. */
  async list() {
    const rows = await repo.list()
    return new Map(rows.map((r) => [r.topic, { url: r.url, embed: parseEmbed(r.url)! }]))
  },
  async set(topic: string, url: string) {
    if (!(guideTopics as readonly string[]).includes(topic)) throw new DomainError('guide.topic')
    const t = topic as GuideTopic
    if (!url.trim()) return repo.remove(t)
    if (parseEmbed(url)?.provider !== 'youtube') throw new DomainError('guide.youtube')
    await repo.set(t, url.trim())
  },
})

export type Guides = ReturnType<typeof createGuides>
