import { createContext, useContext, useState, useEffect } from 'react'

const LanguageContext = createContext(null)

export function LanguageProvider({ children }) {
  // Read initial from localStorage or default to false
  const [useLocalLang, setUseLocalLang] = useState(() => {
    return localStorage.getItem('use_local_lang') === 'true'
  })

  // Whenever it changes, save to localStorage
  useEffect(() => {
    localStorage.setItem('use_local_lang', useLocalLang)
  }, [useLocalLang])

  const toggleLanguage = () => {
    setUseLocalLang((prev) => !prev)
  }

  return (
    <LanguageContext.Provider value={{ useLocalLang, toggleLanguage }}>
      {children}
    </LanguageContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useLanguage() {
  const ctx = useContext(LanguageContext)
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider')
  return ctx
}
