import { cn } from '../lib/cn'

/** Pikselowy portret albo inicjały, gdy kibic nie ma portretu. */
export function PixelFace({ url, nick, size = 28, className }: { url: string | null | undefined; nick: string; size?: number; className?: string }) {
  return url ? (
    <img className={cn('pixelated inline-block shrink-0 rounded-md object-cover align-middle', className)} src={url} alt={nick} width={size} height={size} loading="lazy" />
  ) : (
    <span
      className={cn('inline-grid shrink-0 place-items-center rounded-md bg-surface-2 font-bold text-muted', className)}
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {nick.slice(0, 2).toUpperCase()}
    </span>
  )
}
