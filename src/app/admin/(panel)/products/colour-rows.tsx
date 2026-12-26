'use client'

import { useState } from 'react'
import { Icon } from '@/ui/icon'
import { photoTypes } from '@/ui/photo-types'

export type ColourLabels = Record<'name' | 'photo' | 'stock' | 'another' | 'example', string>

const input = 'min-h-11 rounded-control border border-line bg-surface px-3 font-normal'
const cell = 'flex min-w-0 flex-1 flex-col gap-1 text-sm font-semibold'

/** Name + photo + stock for each colour; rows left without a name are ignored. */
export const ColourRows = ({ start, labels }: { start: number; labels: ColourLabels }) => {
  const [rows, setRows] = useState(start)
  const label = (k: 'name' | 'photo' | 'stock', i: number) =>
    labels[k].replace('{{n}}', String(i + 1))
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          data-testid="colour-row"
          className="flex flex-col gap-3 rounded-control bg-soft p-3 sm:flex-row"
        >
          <label className={cell}>
            {label('name', i)}
            <input
              name="colourName"
              maxLength={40}
              placeholder={labels.example}
              className={input}
            />
          </label>
          <label className={cell}>
            {label('photo', i)}
            <input
              name="colourPhoto"
              type="file"
              accept={photoTypes}
              className={`${input} w-full p-2`}
            />
          </label>
          <label className={`${cell} sm:max-w-32`}>
            {label('stock', i)}
            <input
              name="colourStock"
              type="number"
              min={0}
              step={1}
              defaultValue={10}
              className={`${input} w-full`}
            />
          </label>
        </div>
      ))}
      <button
        type="button"
        onClick={() => setRows(rows + 1)}
        className="inline-flex min-h-11 items-center gap-2 self-start rounded-control border border-line px-4 text-sm font-semibold"
      >
        <Icon name="plus" size={16} />
        {labels.another}
      </button>
    </div>
  )
}
