import { helpText } from '@/help'
import { translate } from '@/i18n'
import { currentLocale } from '@/server/request'
import { HelpHint } from '@/ui/primitives'

/** A page's `<h1>` with its help (§5.9): `<id>.title` and the help text `page.<id>`. */
export const PageTitle = async ({ id }: { id: string }) => {
  const locale = await currentLocale()
  return (
    <div className="flex items-center gap-1">
      <h1 className="font-heading text-3xl">{translate(locale, `${id}.title`)}</h1>
      <HelpHint
        id={`page-${id}`}
        text={helpText(locale, `page.${id}`)}
        label={translate(locale, 'common.help')}
      />
    </div>
  )
}
