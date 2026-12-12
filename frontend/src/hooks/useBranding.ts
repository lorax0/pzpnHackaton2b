import { createContext, useContext } from 'react'
import { getBranding, type Branding } from '../lib/branding'

export const BrandingCtx = createContext<{ branding: Branding; setBranding: (b: Branding) => void }>({
  branding: getBranding(),
  setBranding: () => {},
})

export const useBranding = () => useContext(BrandingCtx)
