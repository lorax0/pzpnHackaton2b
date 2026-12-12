import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import './index.css'
import App from './App.tsx'
import { applyBranding, getBranding } from './lib/branding'

// Marka z cache przed pierwszym renderem — bez mignięcia domyślnych kolorów.
applyBranding(getBranding())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// PWA: service worker tylko w buildzie produkcyjnym (w dev psułby HMR Vite).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}
