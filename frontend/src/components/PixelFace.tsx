/** Pikselowy portret albo inicjały, gdy kibic nie ma portretu. */
export function PixelFace({ url, nick, size = 28 }: { url: string | null | undefined; nick: string; size?: number }) {
  return url ? (
    <img className="pixel-face" src={url} alt={nick} width={size} height={size} loading="lazy" />
  ) : (
    <span className="pixel-face initials" style={{ width: size, height: size, fontSize: size * 0.4 }}>
      {nick.slice(0, 2).toUpperCase()}
    </span>
  )
}
