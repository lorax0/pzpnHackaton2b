import { useEffect, useRef, useState } from 'react'
import { DEFAULT_DETAIL, DETAIL_LEVELS, grabSquare, pixelate, pixelStyles, toPng, type Detail, type PixelStyle } from '../lib/pixelate'
import { Camera, ScanFace, ShieldCheck } from 'lucide-react'
import { Button, Card, CardTitle, Msg, Option } from '../components/ui'
import { cn } from '../lib/cn'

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
    <Card>
      <CardTitle icon={ScanFace}>Pikselowy portret</CardTitle>
      {error ? (
        <Msg>{error}</Msg>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <div className="relative aspect-square overflow-hidden rounded-xl bg-black">
            <video ref={video} playsInline muted className="size-full -scale-x-100 object-cover" />
            <div className="face-guide" />
          </div>
          <canvas ref={preview} className={cn('pixelated aspect-square w-full rounded-xl bg-surface-2', frozen && 'outline-3 outline-accent')} width={384} height={384} />
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        {(Object.keys(pixelStyles) as PixelStyle[]).map((s) => (
          <Option key={s} active={s === style} onClick={() => setStyle(s)}>{pixelStyles[s]}</Option>
        ))}
      </div>

      <label className="grid grid-cols-[auto_1fr_auto] items-center gap-2.5 text-[0.9rem]">
        <span>Szczegółowość</span>
        <input
          type="range"
          className="accent-brand"
          min={0}
          max={DETAIL_LEVELS.length - 1}
          step={1}
          value={DETAIL_LEVELS.indexOf(detail)}
          onChange={(e) => setDetail(DETAIL_LEVELS[Number(e.target.value)])}
        />
        <span className="text-[0.84rem] text-muted tabular-nums">{detail}×{detail}</span>
      </label>

      {!frozen ? (
        <Button variant="primary" icon={Camera} disabled={!!error} onClick={() => setFrozen(true)}>Zrób zdjęcie</Button>
      ) : (
        <div className="flex gap-2">
          <Button onClick={() => setFrozen(false)}>Jeszcze raz</Button>
          <Button variant="primary" disabled={busy} onClick={save}>Zapisz portret</Button>
        </div>
      )}
      <Button variant="ghost" onClick={onClose}>Anuluj</Button>
      <p className="flex items-start gap-2 text-[0.84rem] text-muted">
        <ShieldCheck size={16} className="mt-0.5 shrink-0 text-ok" aria-hidden />
        Zdjęcie zamieniamy w piksele na Twoim telefonie. Na serwer trafia tylko pikselowy obrazek,
        nigdy prawdziwe zdjęcie twarzy. Możesz go usunąć w każdej chwili.
      </p>
    </Card>
  )
}
