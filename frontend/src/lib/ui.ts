import { cn } from './cn'

/** Wspólne klasy kontrolek — dla miejsc, gdzie trzeba je nałożyć na Link albo natywny element. */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'violet'
export type ButtonSize = 'md' | 'sm' | 'icon'

const variants: Record<ButtonVariant, string> = {
  primary: 'border-brand bg-brand text-white hover:border-brand-dark hover:bg-brand-dark disabled:border-line disabled:bg-surface-2 disabled:text-faint disabled:opacity-100 disabled:shadow-none',
  secondary: 'border-line-strong bg-surface text-ink hover:bg-surface-2',
  ghost: 'border-transparent bg-transparent text-ink-2 shadow-none hover:bg-surface-2',
  violet: 'border-violet-700 bg-violet-700 text-white hover:bg-violet-800',
}
const sizes: Record<ButtonSize, string> = {
  md: 'min-h-11 w-full px-3.5 py-2 text-[0.93rem]',
  sm: 'min-h-8 px-2.5 py-1 text-[0.82rem]',
  icon: 'size-11 p-0',
}

export const buttonClass = (variant: ButtonVariant = 'secondary', size: ButtonSize = 'md', className?: string) =>
  cn(
    'inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border text-center font-semibold no-underline shadow-xs transition-colors',
    'disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-[inherit]',
    variants[variant],
    sizes[size],
    className,
  )

export const inputClass =
  'min-h-11 w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-ink placeholder:text-faint disabled:bg-surface-2 disabled:text-muted'

export const cardClass = 'my-3 flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 shadow-xs'

/** Karta-odnośnik („przejdź do…”) z ikoną po lewej i strzałką po prawej. */
export const linkCardClass = cn(cardClass, 'flex-row items-center gap-3 no-underline transition-shadow hover:border-line-strong hover:shadow-lift')

/** Lista w karcie: wiersze z separatorem (historia punktów, flash typy, vouchery). */
export const listClass =
  'overflow-hidden rounded-xl border border-line bg-surface shadow-xs [&>li]:flex [&>li]:items-center [&>li]:justify-between [&>li]:gap-2 [&>li]:border-b [&>li]:border-line [&>li]:px-3.5 [&>li]:py-2.5 [&>li]:text-[0.88rem] [&>li:last-child]:border-b-0'
