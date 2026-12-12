import type { Avatar } from '../api/types'

interface Props {
  avatar: Pick<Avatar, 'build' | 'skinTone' | 'hairColor' | 'jerseyName' | 'jerseyNumber' | 'awayKit' | 'scarf' | 'facePaint' | 'cap'>
  /** Tylko popiersie (do profilu). */
  bust?: boolean
  size?: number
  celebrate?: boolean
  /** Pikselowy portret — zastępuje rysowaną twarz. */
  photoUrl?: string | null
}

const RED = '#dc143c'
const WHITE = '#f4f4f4'

/**
 * Uproszczona, płaska wizualizacja sylwetki ze skanu. W docelowej wersji w tym miejscu
 * renderujemy model 3D (.glb) ze standu, np. przez <model-viewer> albo three.js.
 */
export function AvatarFigure({ avatar, bust, size = 220, celebrate, photoUrl }: Props) {
  const clipId = `head-${avatar.jerseyNumber}-${avatar.jerseyName}`.replace(/[^a-zA-Z0-9-]/g, '')
  const shoulders = avatar.build === 'slim' ? 34 : avatar.build === 'broad' ? 46 : 40
  const shirt = avatar.awayKit ? RED : WHITE
  const shirtText = avatar.awayKit ? WHITE : RED
  const shorts = avatar.awayKit ? WHITE : RED
  const cx = 100

  return (
    <svg
      viewBox={bust ? '40 8 120 120' : '0 0 200 330'}
      width={size}
      height={bust ? size : (size * 330) / 200}
      className={`avatar-figure${celebrate ? ' celebrate' : ''}`}
      role="img"
      aria-label={`Awatar ${avatar.jerseyName} ${avatar.jerseyNumber}`}
    >
      <g className="arms">
        <path d={`M${cx - shoulders} 92 L${cx - shoulders - 14} 170`} stroke={avatar.skinTone} strokeWidth="14" strokeLinecap="round" className="arm-l" />
        <path d={`M${cx + shoulders} 92 L${cx + shoulders + 14} 170`} stroke={avatar.skinTone} strokeWidth="14" strokeLinecap="round" className="arm-r" />
        <path d={`M${cx - shoulders} 92 L${cx - shoulders - 8} 122`} stroke={shirt} strokeWidth="18" strokeLinecap="round" className="arm-l" />
        <path d={`M${cx + shoulders} 92 L${cx + shoulders + 8} 122`} stroke={shirt} strokeWidth="18" strokeLinecap="round" className="arm-r" />
      </g>
      {/* nogi */}
      <rect x={cx - 24} y="200" width="18" height="96" rx="8" fill={avatar.skinTone} />
      <rect x={cx + 6} y="200" width="18" height="96" rx="8" fill={avatar.skinTone} />
      <rect x={cx - 25} y="250" width="20" height="44" rx="6" fill={RED} />
      <rect x={cx + 5} y="250" width="20" height="44" rx="6" fill={RED} />
      <ellipse cx={cx - 16} cy="300" rx="14" ry="7" fill="#111" />
      <ellipse cx={cx + 16} cy="300" rx="14" ry="7" fill="#111" />
      {/* spodenki */}
      <path d={`M${cx - 30} 188 H${cx + 30} L${cx + 28} 226 H${cx + 2} L${cx} 214 L${cx - 2} 226 H${cx - 28} Z`} fill={shorts} />
      {/* koszulka */}
      <path
        d={`M${cx - shoulders} 86 Q${cx} 74 ${cx + shoulders} 86 L${cx + 30} 196 H${cx - 30} Z`}
        fill={shirt}
        stroke="#00000022"
      />
      <path d={`M${cx - shoulders + 2} 100 L${cx + shoulders - 2} 100`} stroke={shirtText} strokeWidth="3" opacity="0.8" />
      <text x={cx} y="128" textAnchor="middle" fontSize="9" fontWeight="800" fill={shirtText} letterSpacing="1">
        {avatar.jerseyName}
      </text>
      <text x={cx} y="168" textAnchor="middle" fontSize="38" fontWeight="900" fill={shirtText}>
        {avatar.jerseyNumber}
      </text>
      {/* szyja + głowa */}
      <rect x={cx - 8} y="62" width="16" height="18" fill={avatar.skinTone} />
      {photoUrl ? (
        <>
          <defs>
            <clipPath id={clipId}>
              <rect x={cx - 27} y="12" width="54" height="60" rx="10" />
            </clipPath>
          </defs>
          <image href={photoUrl} x={cx - 30} y="12" width="60" height="60" clipPath={`url(#${clipId})`} preserveAspectRatio="xMidYMid slice" style={{ imageRendering: 'pixelated' }} />
          <rect x={cx - 27} y="12" width="54" height="60" rx="10" fill="none" stroke="#0006" strokeWidth="2" />
        </>
      ) : (
        <>
          <ellipse cx={cx} cy="44" rx="24" ry="28" fill={avatar.skinTone} />
          <path d={`M${cx - 24} 40 Q${cx - 22} 12 ${cx} 14 Q${cx + 24} 12 ${cx + 24} 40 Q${cx + 14} 26 ${cx} 26 Q${cx - 14} 26 ${cx - 24} 40 Z`} fill={avatar.hairColor} />
          <circle cx={cx - 9} cy="46" r="2.6" fill="#222" />
          <circle cx={cx + 9} cy="46" r="2.6" fill="#222" />
          <path d={`M${cx - 8} 58 Q${cx} ${celebrate ? 68 : 63} ${cx + 8} 58`} stroke="#5a2a1a" strokeWidth="2.4" fill={celebrate ? '#5a2a1a' : 'none'} strokeLinecap="round" />
        </>
      )}
      {avatar.facePaint && !photoUrl && (
        <g>
          <rect x={cx - 21} y="50" width="9" height="4" fill={WHITE} />
          <rect x={cx - 21} y="54" width="9" height="4" fill={RED} />
          <rect x={cx + 12} y="50" width="9" height="4" fill={WHITE} />
          <rect x={cx + 12} y="54" width="9" height="4" fill={RED} />
        </g>
      )}
      {avatar.cap && (
        <g>
          <path d={`M${cx - 25} 32 Q${cx} 4 ${cx + 25} 32 Z`} fill={RED} />
          <rect x={cx - 26} y="29" width="52" height="6" rx="3" fill={WHITE} />
          <path d={`M${cx + 18} 32 Q${cx + 40} 30 ${cx + 44} 36 L${cx + 20} 36 Z`} fill={RED} />
        </g>
      )}
      {avatar.scarf && (
        <g>
          <path d={`M${cx - 22} 74 Q${cx} 88 ${cx + 22} 74 L${cx + 22} 82 Q${cx} 96 ${cx - 22} 82 Z`} fill={RED} />
          <rect x={cx + 8} y="82" width="12" height="44" fill={WHITE} transform={`rotate(-8 ${cx + 14} 82)`} />
          <rect x={cx + 8} y="96" width="12" height="10" fill={RED} transform={`rotate(-8 ${cx + 14} 82)`} />
          <rect x={cx + 8} y="116" width="12" height="10" fill={RED} transform={`rotate(-8 ${cx + 14} 82)`} />
        </g>
      )}
    </svg>
  )
}
