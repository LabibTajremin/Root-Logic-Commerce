const pad = (n: number) => String(n).padStart(2, '0')

/** H5: "Offer ends in 02:13:45" ("2d 00:13:45" from two days), or the ended text once up. */
export const countdownText = (ms: number, labels: { left: string; ended: string }) => {
  if (ms <= 0) return labels.ended
  const s = Math.floor(ms / 1000)
  const h = Math.floor(s / 3600)
  const days = h >= 48 ? `${Math.floor(h / 24)}d ` : ''
  const hours = h >= 48 ? h % 24 : h
  return `${labels.left} ${days}${pad(hours)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`
}
