/** "On this page": one tap to a part of a long settings page. */
export const JumpLinks = ({
  label,
  links,
}: {
  label: string
  links: readonly (readonly [id: string, text: string])[]
}) => (
  <nav aria-label={label} className="flex flex-wrap items-center gap-2">
    <span className="text-sm text-muted">{label}</span>
    {links.map(([id, text]) => (
      <a
        key={id}
        href={`#${id}`}
        className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold"
      >
        {text}
      </a>
    ))}
  </nav>
)
