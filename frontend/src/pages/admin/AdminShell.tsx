import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { BrandMark } from '../../components/Layout'
import { useBranding } from '../../hooks/useBranding'
import { cn } from '../../lib/cn'
import { BackLink } from '../../components/ui'

/** Układ panelu organizatora: górny pasek z marką i szeroka treść (desktop). */
export function AdminShell({ title, back, actions, children, className }: { title: ReactNode; back?: boolean; actions?: ReactNode; children: ReactNode; className?: string }) {
  const { branding } = useBranding()
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 border-b border-line bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1100px] items-center gap-4 px-5 py-3">
          <Link to="/admin" className="no-underline">
            <BrandMark name={branding.appName} />
          </Link>
          <span className="rounded-md bg-surface-2 px-2 py-0.5 text-[0.75rem] font-semibold text-muted">Organizator</span>
          <div className="ml-auto flex items-center gap-2">{actions}</div>
        </div>
      </header>
      <main className={cn('mx-auto max-w-[1100px] px-5 pt-5 pb-12', className)}>
        {back && <BackLink to="/admin">Panel organizatora</BackLink>}
        <h1 className="mb-4 text-[1.4rem] font-bold tracking-tight">{title}</h1>
        {children}
      </main>
    </div>
  )
}
