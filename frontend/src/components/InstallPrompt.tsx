import { Smartphone, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '../components/ui'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const DISMISS_KEY = 'kibic.installDismissed'

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent)

/** Zachęta do instalacji PWA: Android/Chrome — przycisk; iPhone — instrukcja (Safari nie ma API instalacji). */
export function InstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)
  const [hidden, setHidden] = useState(() => isStandalone() || localStorage.getItem(DISMISS_KEY) === '1')

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setDeferred(e as BeforeInstallPromptEvent)
    }
    const onInstalled = () => setHidden(true)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  if (hidden || (!deferred && !isIos())) return null

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, '1')
    setHidden(true)
  }

  return (
    <div className="mt-2.5 mb-1.5 flex items-center gap-2.5 rounded-xl border border-line bg-surface px-3 py-2.5 text-[0.85rem] shadow-xs">
      <Smartphone size={18} className="shrink-0 text-brand" aria-hidden />
      {deferred ? (
        <>
          <span className="flex-1">Dodaj Kartę Kibica do ekranu głównego — działa też przy słabym zasięgu.</span>
          <Button
            variant="primary"
            size="sm"
            onClick={async () => {
              await deferred.prompt()
              const { outcome } = await deferred.userChoice
              if (outcome === 'accepted') setHidden(true)
              setDeferred(null)
            }}
          >
            Zainstaluj
          </Button>
        </>
      ) : (
        <span className="flex-1">
          Zainstaluj aplikację: stuknij <strong>Udostępnij</strong>, potem <strong>„Do ekranu początkowego”</strong>.
        </span>
      )}
      <Button variant="ghost" size="sm" className="px-1.5" aria-label="Zamknij" onClick={dismiss}><X size={16} aria-hidden /></Button>
    </div>
  )
}
