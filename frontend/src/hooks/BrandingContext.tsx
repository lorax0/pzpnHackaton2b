import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { api } from '../api/client'
import { applyBranding, getBranding, type Branding } from '../lib/branding'
import { BrandingCtx } from './useBranding'

export function BrandingProvider({ children }: { children: ReactNode }) {
  const [branding, set] = useState<Branding>(getBranding)
  const setBranding = useCallback((b: Branding) => {
    applyBranding(b)
    set(b)
  }, [])

  useEffect(() => {
    applyBranding(getBranding())
    const load = () => void api<Branding>('/branding').then(setBranding).catch(() => {})
    load()
    const t = setInterval(load, 60000)
    return () => clearInterval(t)
  }, [setBranding])

  return <BrandingCtx.Provider value={{ branding, setBranding }}>{children}</BrandingCtx.Provider>
}
