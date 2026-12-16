'use client'

import { useState } from 'react'
import { Icon } from '@/ui/icon'

/**
 * Saves the element with this id as an A4 PDF: one page, or one page per `data-pdf-page` child
 * (many invoices at once). It is drawn from the page as shown, so
 * Bangla text, the logo and the theme look come out exactly as on screen. The two libraries
 * load only when someone taps the button.
 */
export const DownloadPdf = ({
  target,
  file,
  labels,
}: {
  target: string
  file: string
  labels: { download: string; busy: string }
}) => {
  const [busy, setBusy] = useState(false)
  const download = async () => {
    setBusy(true)
    const [{ toCanvas }, { jsPDF }] = await Promise.all([import('html-to-image'), import('jspdf')])
    const el = document.getElementById(target)!
    const parts = [...el.querySelectorAll<HTMLElement>('[data-pdf-page]')]
    const pdf = new jsPDF({ unit: 'pt', format: 'a4' })
    const margin = 24
    const pageW = pdf.internal.pageSize.getWidth() - margin * 2
    const pageH = pdf.internal.pageSize.getHeight() - margin * 2
    for (const [i, part] of (parts.length > 0 ? parts : [el]).entries()) {
      const canvas = await toCanvas(part, {
        pixelRatio: 2,
        backgroundColor: getComputedStyle(el).backgroundColor,
      })
      if (i > 0) pdf.addPage()
      // Shrunk to fit one page, never stretched past the page width.
      const scale = Math.min(pageW / canvas.width, pageH / canvas.height)
      pdf.addImage(canvas, 'PNG', margin, margin, canvas.width * scale, canvas.height * scale)
    }
    pdf.save(file)
    setBusy(false)
  }
  return (
    <button
      type="button"
      onClick={download}
      disabled={busy}
      className="inline-flex min-h-11 items-center gap-2 rounded-control border border-line bg-surface px-4 text-sm font-semibold disabled:opacity-60 print:hidden"
    >
      <Icon name="download" size={18} />
      {busy ? labels.busy : labels.download}
    </button>
  )
}
