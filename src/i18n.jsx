import { createContext, useContext, useEffect, useMemo, useState } from 'react'

const LanguageContext = createContext({ lang: 'ar', setLang: () => {}, isEnglish: false })

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState('ar')
  useEffect(() => {
    const saved = window.localStorage.getItem('nahj-language')
    if (saved === 'en' || saved === 'ar') setLang(saved)
  }, [])
  useEffect(() => {
    window.localStorage.setItem('nahj-language', lang)
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
  }, [lang])
  const value = useMemo(() => ({ lang, setLang, isEnglish: lang === 'en' }), [lang])
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  return useContext(LanguageContext)
}

export const tr = (lang, ar, en) => lang === 'en' ? en : ar
