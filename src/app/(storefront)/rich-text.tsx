import { parseBody, parseInline } from '@/modules/pages'

// Owner text is rendered as React text nodes only — no HTML from the database ever reaches the page.
const Inline = ({ text }: { text: string }) =>
  parseInline(text).map((r, i) => (r.bold ? <strong key={i}>{r.text}</strong> : r.text))

/** J8/B14: the simple formatting of pages and blog posts (## headings, - lists, **bold**). */
export const RichText = ({ body }: { body: string }) =>
  parseBody(body).map((b, i) =>
    b.kind === 'ul' ? (
      <ul key={i} className="list-disc pl-6">
        {b.items.map((it, j) => (
          <li key={j}>
            <Inline text={it} />
          </li>
        ))}
      </ul>
    ) : b.kind === 'p' ? (
      <p key={i} className="leading-relaxed">
        <Inline text={b.text} />
      </p>
    ) : b.kind === 'h2' ? (
      <h2 key={i} className="font-heading text-2xl">
        <Inline text={b.text} />
      </h2>
    ) : (
      <h3 key={i} className="font-heading text-xl">
        <Inline text={b.text} />
      </h3>
    ),
  )
