import { useEffect, useState } from 'react'

export const TEXT_SCALES = [1, 1.15, 1.3] as const
export type TextScale = (typeof TEXT_SCALES)[number]

/** Interface text size, remembered on the device. Everything is in rem, so it all scales. */
export function useTextScale() {
  const [scale, setScale] = useState<TextScale>(() => {
    const saved = Number(localStorage.getItem('ishara.textScale'))
    return (TEXT_SCALES as readonly number[]).includes(saved) ? (saved as TextScale) : 1
  })

  useEffect(() => {
    localStorage.setItem('ishara.textScale', String(scale))
    document.documentElement.style.fontSize = `${scale * 100}%`
  }, [scale])

  return [scale, setScale] as const
}
