import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { ToastProvider } from './context/ToastContext.jsx'
import { LanguageProvider } from './context/LanguageContext.jsx'

const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

async function bootstrap() {
  // In a bundled desktop build there's no Vite proxy, so point API calls at the
  // configured backend URL (saved in the app-config). In dev we leave it relative
  // so the Vite proxy forwards /api to the backend.
  if (import.meta.env.PROD && isTauri) {
    try {
      const { invoke } = await import('@tauri-apps/api/core')
      const cfg = await invoke('get_app_config')
      if (cfg?.api_base_url) window.__API_BASE__ = cfg.api_base_url
    } catch (e) {
      console.error('Failed to load app config:', e)
    }
  }

  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <BrowserRouter>
        <ToastProvider>
          <LanguageProvider>
            <AuthProvider>
              <App />
            </AuthProvider>
          </LanguageProvider>
        </ToastProvider>
      </BrowserRouter>
    </StrictMode>,
  )
}

bootstrap()
