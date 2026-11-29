import { useEffect, useState } from 'react'
import { getHealth, type Health } from '../lib/api'

/** Polls /api/health. `online` is null until the first answer, false when unreachable. */
export function useServerHealth(refreshKey: unknown, everyMs = 10000) {
  const [online, setOnline] = useState<boolean | null>(null)
  const [health, setHealth] = useState<Health | null>(null)

  useEffect(() => {
    let alive = true
    const check = () =>
      getHealth()
        .then((h) => {
          if (!alive) return
          setHealth(h)
          setOnline(true)
        })
        .catch(() => {
          if (!alive) return
          setHealth(null)
          setOnline(false)
        })
    check()
    const id = setInterval(check, everyMs)
    return () => {
      alive = false
      clearInterval(id)
    }
  }, [refreshKey, everyMs])

  return { online, health }
}
