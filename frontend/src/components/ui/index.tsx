import { ChevronRight, type LucideIcon } from 'lucide-react'
import type { ButtonHTMLAttributes, ComponentProps, HTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from '../../lib/cn'
import { buttonClass, cardClass, inputClass, linkCardClass, type ButtonSize, type ButtonVariant } from '../../lib/ui'

/* ---------- przyciski i pola ---------- */

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize; icon?: LucideIcon }

export function Button({ variant = 'secondary', size = 'md', icon: Icon, className, children, type = 'button', ...props }: ButtonProps) {
  return (
    <button type={type} className={buttonClass(variant, size, className)} {...props}>
      {Icon && <Icon size={size === 'sm' ? 15 : 18} aria-hidden className="shrink-0" />}
      {children}
    </button>
  )
}

export function ButtonLink({ variant = 'secondary', size = 'md', icon: Icon, className, children, ...props }: ComponentProps<typeof Link> & { variant?: ButtonVariant; size?: ButtonSize; icon?: LucideIcon }) {
  return (
    <Link className={buttonClass(variant, size, className)} {...props}>
      {Icon && <Icon size={18} aria-hidden className="shrink-0" />}
      {children}
    </Link>
  )
}

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(inputClass, className)} {...props} />
}

export function Select({ className, ...props }: ComponentProps<'select'>) {
  return <select className={cn(inputClass, 'pr-8', className)} {...props} />
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cn(inputClass, 'resize-y', className)} {...props} />
}

/** Etykieta nad polem (z opcjonalną podpowiedzią z prawej). */
export function Field({ label, hint, children, className }: { label: ReactNode; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cn('flex min-w-0 flex-1 flex-col gap-1.5', className)}>
      <span className="flex items-center gap-2 text-[0.88rem] font-semibold text-ink-2">
        {label}
        {hint}
      </span>
      {children}
    </label>
  )
}

export function Checkbox({ label, className, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode }) {
  return (
    <label className={cn('flex cursor-pointer items-start gap-2.5 text-[0.9rem] leading-snug', className)}>
      <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-brand" {...props} />
      {label}
    </label>
  )
}

/* ---------- układ ---------- */

export function Card({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return <section className={cn(cardClass, className)} {...props} />
}

type Tone = 'brand' | 'ok' | 'info' | 'violet' | 'accent' | 'neutral'
const toneTile: Record<Tone, string> = {
  brand: 'bg-brand-soft text-brand',
  ok: 'bg-ok-soft text-ok',
  info: 'bg-info-soft text-info',
  violet: 'bg-violet-50 text-violet-700',
  accent: 'bg-accent-soft text-accent-ink',
  neutral: 'bg-surface-2 text-muted',
}

export function IconTile({ icon: Icon, tone = 'brand', className }: { icon: LucideIcon; tone?: Tone; className?: string }) {
  return (
    <span className={cn('grid size-9 shrink-0 place-items-center rounded-[9px]', toneTile[tone], className)}>
      <Icon size={18} aria-hidden />
    </span>
  )
}

/** Nagłówek karty: ikona, tytuł, punkty i akcja po prawej. */
export function CardTitle({ icon, children, points, action, tone }: { icon?: LucideIcon; children: ReactNode; points?: ReactNode; action?: ReactNode; tone?: Tone }) {
  return (
    <div className="flex items-center gap-2.5">
      {icon && <IconTile icon={icon} tone={tone} className="size-8" />}
      <h3 className="m-0 flex flex-1 items-center gap-2 text-[0.98rem] font-semibold tracking-tight">
        {children}
        {points != null && <Points>{points}</Points>}
      </h3>
      {action}
    </div>
  )
}

export function SectionTitle({ children, action, className }: { children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('mt-6 mb-2.5 flex items-center justify-between gap-2', className)}>
      <h2 className="text-[1.05rem] font-semibold tracking-tight">{children}</h2>
      {action}
    </div>
  )
}

export function PageTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mt-4 mb-3">
      <h1 className="text-[1.35rem] font-bold tracking-tight">{children}</h1>
      {sub && <p className="mt-1 text-[0.9rem] text-muted">{sub}</p>}
    </div>
  )
}

export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="mt-3 mb-1.5 inline-flex items-center gap-1 text-[0.88rem] font-medium text-muted no-underline hover:text-ink">
      <ChevronRight size={16} className="rotate-180" aria-hidden />
      {children}
    </Link>
  )
}

/** Karta-odnośnik z ikoną, tytułem i opisem. */
export function LinkCard({ to, icon, title, children, tone }: { to: string; icon: LucideIcon; title: ReactNode; children?: ReactNode; tone?: Tone }) {
  return (
    <Link to={to} className={linkCardClass}>
      <IconTile icon={icon} tone={tone} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <strong className="font-semibold">{title}</strong>
        {children && <span className="text-[0.84rem] text-muted">{children}</span>}
      </div>
      <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden />
    </Link>
  )
}

export function Divider({ children }: { children?: ReactNode }) {
  return (
    <div className="flex items-center gap-2.5 text-[0.72rem] tracking-wider text-muted uppercase before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
      {children}
    </div>
  )
}

/* ---------- wybór ---------- */

/** Zakładki w stylu kontrolki segmentowej (nawigacja między widokami). */
export function Tabs<T extends string>({ items, value, onChange, className }: { items: readonly (readonly [T, ReactNode])[]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div role="tablist" className={cn('mb-3 flex gap-0.5 rounded-[10px] bg-[#e9ecf0] p-[3px]', className)}>
      {items.map(([v, label]) => (
        <button
          key={v}
          type="button"
          role="tab"
          aria-selected={v === value}
          onClick={() => onChange(v)}
          className={cn(
            'min-h-9 flex-1 cursor-pointer rounded-lg px-2 py-1.5 text-[0.84rem] font-semibold text-ink-2 transition-colors hover:bg-white/60',
            v === value && 'bg-surface text-ink shadow-[0_1px_3px_rgb(16_24_40/0.12)] hover:bg-surface',
          )}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

/** Przycisk-opcja (wybór typu, wariantu stroju itp.). */
export function Option({ active, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={buttonClass(
        'secondary',
        'md',
        cn('flex-1 px-1.5 text-[0.86rem]', active && 'border-brand bg-brand-soft text-brand-dark shadow-[inset_0_0_0_1px_var(--red)] hover:bg-brand-soft', className),
      )}
      {...props}
    />
  )
}

/* ---------- drobne elementy ---------- */

/** Punkty do zdobycia, np. „+50”. */
export function Points({ children, className }: { children: ReactNode; className?: string }) {
  return <em className={cn('rounded-full bg-accent-soft px-1.5 py-px text-xs font-bold text-accent-ink not-italic', className)}>{children}</em>
}

const pillTone = {
  neutral: 'bg-surface-2 text-ink-2',
  brand: 'bg-brand-soft text-brand-dark',
  accent: 'bg-accent-soft text-accent-ink',
  ok: 'bg-ok-soft text-ok',
  partner: 'bg-orange-50 text-orange-700',
}

export function Pill({ tone = 'neutral', icon: Icon, children, className }: { tone?: keyof typeof pillTone; icon?: LucideIcon; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.72rem] font-semibold', pillTone[tone], className)}>
      {Icon && <Icon size={12} aria-hidden />}
      {children}
    </span>
  )
}

/** Komunikat pod formularzem: sukces albo błąd. */
export function Msg({ ok, children, className }: { ok?: boolean; children: ReactNode; className?: string }) {
  return <p className={cn('text-[0.9rem]', ok ? 'font-medium text-ok' : 'text-danger', className)} role={ok ? 'status' : 'alert'}>{children}</p>
}

export function Muted({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('text-[0.86rem] text-muted', className)}>{children}</p>
}

export function ProgressBar({ value, className, barClassName }: { value: number; className?: string; barClassName?: string }) {
  return (
    <div className={cn('h-2 overflow-hidden rounded-full bg-surface-2', className)}>
      <div className={cn('h-full rounded-full bg-brand transition-[width] duration-300', barClassName)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  )
}

export function Spinner({ className }: { className?: string }) {
  return <div className={cn('size-9 animate-spin rounded-full border-3 border-surface-2 border-t-brand', className)} aria-label="Ładowanie" />
}

/** Kafelek statystyki: duża liczba + opis. */
export function Stat({ value, label, hint }: { value: ReactNode; label: string; hint?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-xl border border-line bg-surface px-2.5 py-3 shadow-xs">
      <strong className="truncate text-[1.3rem] font-bold tabular-nums">{value}</strong>
      <span className="text-[0.74rem] text-muted">{label}</span>
      {hint && <small className="text-[0.7rem] text-muted">{hint}</small>}
    </div>
  )
}

/** Numer miejsca: złote/srebrne/brązowe kółko dla podium. */
export function RankBadge({ rank, className }: { rank: number; className?: string }) {
  const podium = ['bg-gold-1 text-gold-1-ink', 'bg-silver text-silver-ink', 'bg-bronze text-bronze-ink'][rank - 1]
  return (
    <span className={cn('mx-auto grid size-[26px] shrink-0 place-items-center rounded-full text-[0.8rem] font-bold tabular-nums', podium ?? 'text-muted', className)}>
      {rank}
    </span>
  )
}

/** Wynik/poziom wypełnienia za opcją (głosowania, pytania). */
export function ResultRow({ label, value, pct, highlight, mine, correct, wrong }: { label: ReactNode; value: ReactNode; pct: number; highlight?: boolean; mine?: boolean; correct?: boolean; wrong?: boolean }) {
  return (
    <div className={cn('relative flex items-center justify-between gap-2 overflow-hidden rounded-lg border border-line bg-surface px-3 py-2.5', mine && 'border-brand', correct && 'border-ok')}>
      <div
        className={cn('absolute inset-y-0 left-0 bg-surface-2 transition-[width] duration-500', highlight && 'bg-accent-soft', correct && 'bg-ok-soft', wrong && 'bg-danger-soft')}
        style={{ width: `${pct}%` }}
      />
      <span className="relative inline-flex items-center gap-1.5">{label}</span>
      <strong className="relative tabular-nums">{value}</strong>
    </div>
  )
}

/** Ręcznie składane zakładki (gdy przyciski mają własną logikę). */
export function TabBar({ children, className }: { children: ReactNode; className?: string }) {
  return <div role="tablist" className={cn('mb-3 flex gap-0.5 rounded-[10px] bg-[#e9ecf0] p-[3px]', className)}>{children}</div>
}

export function TabButton({ active, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      className={cn(
        'min-h-9 flex-1 cursor-pointer rounded-lg px-2 py-1.5 text-[0.84rem] font-semibold text-ink-2 transition-colors hover:bg-white/60',
        active && 'bg-surface text-ink shadow-[0_1px_3px_rgb(16_24_40/0.12)] hover:bg-surface',
        className,
      )}
      {...props}
    />
  )
}

/** Pasek postępu z opisem na środku (nagrywanie klipu, odliczanie). */
export function LabeledProgress({ value, children, tone = 'brand' }: { value: number; children: ReactNode; tone?: 'brand' | 'ok' }) {
  return (
    <div className="relative h-[34px] overflow-hidden rounded-lg bg-surface-2">
      <div
        className={cn('absolute inset-y-0 left-0 transition-[width] duration-200 ease-linear', tone === 'ok' ? 'bg-ok/30' : 'bg-brand/25')}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
      <span className="relative grid h-full place-items-center text-[0.85rem] font-semibold">{children}</span>
    </div>
  )
}
