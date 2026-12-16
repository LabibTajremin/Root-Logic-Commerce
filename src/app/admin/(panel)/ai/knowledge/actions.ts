'use server'

import { act, type ActionState } from '../../act'
import { unstage } from '../../staged'

/** I1: a pasted text, or a .txt/.md file read as text (the file wins when both are given). */
export async function addKnowledge(_: ActionState, sent: FormData) {
  // act() follows a returned string as a redirect: the new id is not one.
  return act('settings.manage', async ({ knowledge, media, store }) => {
    const form = await unstage(sent, media, store.id)
    const file = form.get('file')
    const upload = file instanceof File && file.size > 0 ? await file.text() : ''
    await knowledge.add(store.id, {
      title: String(form.get('title')),
      text: upload || String(form.get('text')),
    })
  })
}

export async function toggleKnowledge(_: ActionState, form: FormData) {
  return act('settings.manage', ({ knowledge, store }) =>
    knowledge.setEnabled(store.id, String(form.get('id')), form.get('on') === '1'),
  )
}

export async function removeKnowledge(_: ActionState, form: FormData) {
  return act('settings.manage', ({ knowledge, store }) =>
    knowledge.remove(store.id, String(form.get('id'))),
  )
}
