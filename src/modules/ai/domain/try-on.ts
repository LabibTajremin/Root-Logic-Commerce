// I3: "How will it look on me?" — an AI preview from the shopper's photo and the product's.

/** Per visitor per day (spec §14: default 2); the store's monthly cap is I7's "image". */
export const VISITOR_DAILY_TRIES = 2
export const PHOTO_MAX_BYTES = 8 * 1024 * 1024

/** The visitor's day in Bangladesh time (UTC+6), e.g. "2026-11-28". */
export const dayOf = (now: Date) =>
  new Date(now.getTime() + 6 * 3_600_000).toISOString().slice(0, 10)

export const tryOnPrompt = (productName: string) =>
  [
    `The first image is a shopper's photo; the second is the product "${productName}".`,
    'If the product is something to wear or carry, show the same person wearing or holding it, keeping their face, body, pose and background.',
    'If it is for a room (furniture, decor, lights), place it naturally in the room in the first photo.',
    'Keep the product true to the second image: colour, pattern, shape and size. Realistic light, no text, no watermark.',
  ].join(' ')
