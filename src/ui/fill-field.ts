/** Sets a form field the way typing would, so React's onChange/onInput handlers run. */
export const fillField = (id: string, value: string) => {
  const el = document.getElementById(id) as HTMLInputElement | null
  if (!el || !value) return
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, value)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}
