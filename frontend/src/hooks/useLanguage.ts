import { useEffect, useState } from 'react'
import type { Lang } from '../lib/i18n'

/** Interface language, remembered on the device; sets the page language and direction. */
export function useLanguage() {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('ishara.lang') as Lang) || 'fr')

  useEffect(() => {
    localStorage.setItem('ishara.lang', lang)
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
  }, [lang])

  return [lang, setLang] as const
}
