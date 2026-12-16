import type { ReactNode } from 'react'
import { helpText } from '@/help'
import { translate } from '@/i18n'
import { currentLocale } from '@/server/request'
import { HelpHint, Labelled } from '@/ui/primitives'

/** ⓘ beside a field label with its help text `<id>` from src/help (§5.9). */
export const FieldHint = async ({ id, anchor = id }: { id: string; anchor?: string }) => {
  const locale = await currentLocale()
  return (
    <HelpHint
      id={`field-${anchor}`}
      text={helpText(locale, id)}
      label={translate(locale, 'common.help')}
    />
  )
}

/** `Labelled` with the ⓘ for help id `help` (none when left out). */
export const HintedField = ({
  id,
  help,
  label,
  className,
  children,
}: {
  id: string
  help?: string
  label: ReactNode
  className?: string
  children: ReactNode
}) => (
  <Labelled
    id={id}
    label={label}
    hint={help && <FieldHint id={help} anchor={id} />}
    className={className}
  >
    {children}
  </Labelled>
)
