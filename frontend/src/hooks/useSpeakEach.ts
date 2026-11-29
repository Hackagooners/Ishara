import { useEffect, useState } from 'react'

/** Whether each recognised sign is spoken as soon as it is confirmed. Remembered on the device. */
export function useSpeakEach() {
  const [on, setOn] = useState(() => localStorage.getItem('ishara.speakEach') === '1')
  useEffect(() => {
    localStorage.setItem('ishara.speakEach', on ? '1' : '0')
  }, [on])
  return [on, setOn] as const
}
