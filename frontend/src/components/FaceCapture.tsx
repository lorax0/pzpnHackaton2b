import { useEffect, useRef, useState } from 'react'
import { DEFAULT_DETAIL, DETAIL_LEVELS, grabSquare, pixelate, pixelStyles, toPng, type Detail, type PixelStyle } from '../lib/pixelate'

interface Props {
  onSave: (png: Blob) => Promise<void>
  onClose: () => void
}

/** Skan twarzy kamerą → pikselowy portret. Podgląd pikseli na żywo, potem zdjęcie i zapis. */
export function FaceCapture({ onSave, onClose }: Props) {
  const video = useRef<HTMLVideoElement>(null)
  const preview = useRef<HTMLCanvasElement>(null)
  const [style, setStyle] = useState<PixelStyle>('kolor')
  const [frozen, setFrozen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [detail, setDetail] = useState<Detail>(DEFAULT_DETAIL)
  const styleRef = useRef(style)
  const detailRef = useRef(detail)
  useEffect(() => {
    styleRef.current = style
    detailRef.current = detail
  }, [style, detail])
  const source = useRef<HTMLCanvasElement | null>(null)

  // Kamera przednia.
  useEffect(() => {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setError('Kamera działa tylko przez HTTPS — otwórz aplikację pod adresem https://…')
      return
    }
    let stream: MediaStream | null = null
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 } }, audio: false })
      .then((s) => {
        stream = s
        if (video.current) {
          video.current.srcObject = s
          video.current.play().catch(() => {})
        }
      })
      .catch(() => setError('Brak dostępu do kamery. Zezwól na kamerę w ustawieniach przeglądarki.'))
    return () => stream?.getTracks().forEach((t) => t.stop())
  }, [])

  // Podgląd pikseli na żywo (~8 kl./s — lekko dla telefonu).
  useEffect(() => {
    if (frozen) return
    const t = setInterval(() => {
      const v = video.current
      if (!v || v.readyState < 2 || !preview.current) return
      source.current = grabSquare(v, true)
      pixelate(source.current, styleRef.current, preview.current, detailRef.current)
    }, 120)
    return () => clearInterval(t)
  }, [frozen])

  // Zmiana stylu na zamrożonym zdjęciu.
  useEffect(() => {
    if (frozen && source.current && preview.current) pixelate(source.current, style, preview.current, detail)
  }, [style, detail, frozen])

  async function save() {
    if (!preview.current) return
    setBusy(true)
    setError(null)
    try {
      await onSave(await toPng(preview.current))
      onClose()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card face-capture">
      <h3>📸 Pikselowy portret</h3>
      {error ? (
        <p className="error">{error}</p>
      ) : (
        <div className="capture-stage">
          <div className="camera">
            <video ref={video} playsInline muted />
            <div className="face-guide" />
          </div>
          <canvas ref={preview} className={`pixel-preview${frozen ? ' frozen' : ''}`} width={384} height={384} />
        </div>
      )}

      <div className="segmented wrap">
        {(Object.keys(pixelStyles) as PixelStyle[]).map((s) => (
          <button key={s} type="button" className={s === style ? 'active' : ''} onClick={() => setStyle(s)}>
            {pixelStyles[s]}
          </button>
        ))}
      </div>

      <label className="detail-slider">
        <span>Szczegółowość</span>
        <input
          type="range"
          min={0}
          max={DETAIL_LEVELS.length - 1}
          step={1}
          value={DETAIL_LEVELS.indexOf(detail)}
          onChange={(e) => setDetail(DETAIL_LEVELS[Number(e.target.value)])}
        />
        <span className="muted small">{detail}×{detail}</span>
      </label>

      {!frozen ? (
        <button className="primary" disabled={!!error} onClick={() => setFrozen(true)}>Zrób zdjęcie</button>
      ) : (
        <div className="row">
          <button onClick={() => setFrozen(false)}>Jeszcze raz</button>
          <button className="primary" disabled={busy} onClick={save}>Zapisz portret</button>
        </div>
      )}
      <button className="ghost" onClick={onClose}>Anuluj</button>
      <p className="muted small">
        🔒 Zdjęcie zamieniamy w piksele na Twoim telefonie. Na serwer trafia tylko pikselowy obrazek,
        nigdy prawdziwe zdjęcie twarzy. Możesz go usunąć w każdej chwili.
      </p>
    </section>
  )
}
