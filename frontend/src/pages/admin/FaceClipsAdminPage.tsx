import { useEffect, useRef, useState } from 'react'
import { faceClipsApi } from '../../api/endpoints'
import type { FaceClip, FaceClipKind, FaceKeyframe } from '../../api/types'
import { usePolling } from '../../hooks/usePolling'
import { pickMime } from '../../lib/fanClip'
import { drawFace, gifToVideo, placeholderFace, poseAt, probeVideo } from '../../lib/faceTrack'
import { kindLabels } from '../../lib/format'
import { Button, Card, CardTitle, Input, Muted, Select } from '../../components/ui'
import { AdminShell } from './AdminShell'
import { cn } from '../../lib/cn'
import { EyeOff, Pause, Play, Save, Trash2, Upload } from 'lucide-react'


/** Panel admina: wgrywanie klipów i zaznaczanie twarzy zawodnika (klatki kluczowe). */
export function FaceClipsAdminPage() {
  const { data: clips, setData } = usePolling(() => faceClipsApi.all(), 0, [])
  const [selected, setSelected] = useState<number | null>(null)
  const clip = clips?.find((c) => c.id === selected) ?? null

  const replace = (c: FaceClip) => setData((clips ?? []).map((x) => (x.id === c.id ? c : x)))

  return (
    <AdminShell back title="Klipy „Wklej się w akcję”">
      <Muted className="max-w-[70ch]">
        Wgraj cieszynkę albo akcję bramkową (MP4/WebM/MOV/GIF, do 20 s, 25 MB), zaznacz twarz zawodnika na kilku klatkach i opublikuj —
        kibice zobaczą w tym miejscu swój pikselowy portret.
      </Muted>

      <UploadForm onUploaded={(c) => { setData([c, ...(clips ?? [])]); setSelected(c.id) }} />

      <div className="grid items-start gap-x-6 lg:grid-cols-[340px_1fr]">
      <div>
      <div className="my-3 flex flex-col gap-1.5">
        {clips?.map((c) => (
          <button key={c.id} type="button" className={cn('flex cursor-pointer flex-col items-start gap-0.5 rounded-lg border border-line bg-surface px-3 py-2.5 text-left shadow-xs hover:bg-surface-2', c.id === selected && 'border-brand shadow-[inset_0_0_0_1px_var(--red)]')} onClick={() => setSelected(c.id)}>
            <strong className="font-semibold">{c.title}</strong>
            <span className="text-[0.84rem] text-muted">
              {kindLabels[c.kind]} · {c.durationSeconds.toFixed(1)} s · {c.keyframes.length} kl. · {c.published ? 'opublikowany' : 'szkic'}
            </span>
          </button>
        ))}
      </div>
      </div>
      <div>
      {clip && (
        <ClipEditor
          key={clip.id}
          clip={clip}
          onSaved={replace}
          onDeleted={() => { setData((clips ?? []).filter((c) => c.id !== clip.id)); setSelected(null) }}
        />
      )}
      </div>
      </div>
    </AdminShell>
  )
}

function UploadForm({ onUploaded }: { onUploaded: (c: FaceClip) => void }) {
  const [title, setTitle] = useState('')
  const [kind, setKind] = useState<FaceClipKind>('Celebration')
  const [file, setFile] = useState<File | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function upload() {
    if (!file) return
    setBusy(true)
    try {
      let video: Blob = file
      if (file.type === 'image/gif') {
        const mime = pickMime()
        if (!mime) throw new Error('Przeglądarka nie umie nagrywać wideo.')
        video = await gifToVideo(file, mime, (p) => setStatus(`Zamieniam GIF na wideo… ${Math.round(p * 100)}%`))
      }
      setStatus('Sprawdzam plik…')
      const meta = await probeVideo(video)
      setStatus('Wysyłam…')
      const clip = await faceClipsApi.upload(video, { title, kind, ...meta })
      setStatus('Wgrane! Zaznacz teraz twarz zawodnika.')
      setTitle('')
      setFile(null)
      onUploaded(clip)
    } catch (e) {
      setStatus((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <CardTitle icon={Upload}>Wgraj klip</CardTitle>
      <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Tytuł, np. Cieszynka po golu z Holandią" maxLength={60} />
      <Select value={kind} onChange={(e) => setKind(e.target.value as FaceClipKind)}>
          {(Object.keys(kindLabels) as FaceClipKind[]).map((k) => <option key={k} value={k}>{kindLabels[k]}</option>)}
        </Select>
        <input type="file" className="text-[0.88rem] file:mr-3 file:cursor-pointer file:rounded-lg file:border file:border-line-strong file:bg-surface file:px-3 file:py-2 file:font-semibold" accept="video/mp4,video/webm,video/quicktime,image/gif" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      <Button variant="primary" disabled={busy || !file || title.trim().length < 3} onClick={upload}>Wgraj</Button>
      {status && <Muted>{status}</Muted>}
    </Card>
  )
}

const FRAME = 1 / 25

function ClipEditor({ clip, onSaved, onDeleted }: { clip: FaceClip; onSaved: (c: FaceClip) => void; onDeleted: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const overlay = useRef<HTMLCanvasElement>(null)
  const [keyframes, setKeyframes] = useState<FaceKeyframe[]>(clip.keyframes)
  const [title, setTitle] = useState(clip.title)
  const [kind, setKind] = useState<FaceClipKind>(clip.kind)
  const [size, setSize] = useState(0.15)
  const [rotation, setRotation] = useState(0)
  const [time, setTime] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const face = useRef(placeholderFace())
  const kfRef = useRef(keyframes)
  useEffect(() => {
    kfRef.current = keyframes
  }, [keyframes])

  // Rysowanie podglądu twarzy nad wideo w każdej klatce.
  useEffect(() => {
    let raf = 0
    const loop = () => {
      const v = video.current, c = overlay.current
      if (v && c) {
        const ctx = c.getContext('2d')!
        ctx.clearRect(0, 0, c.width, c.height)
        const pose = poseAt(kfRef.current, v.currentTime)
        if (pose) drawFace(ctx, face.current, pose, c.width, c.height)
        // Znacznik: jesteśmy dokładnie na klatce kluczowej.
        const onKf = kfRef.current.find((k) => Math.abs(k.t - v.currentTime) < FRAME / 2)
        if (onKf?.visible) {
          ctx.strokeStyle = '#f5c542'
          ctx.lineWidth = 3
          ctx.setLineDash([8, 6])
          ctx.strokeRect(onKf.x * c.width - (onKf.size * c.width) / 2 - 6, onKf.y * c.height - (onKf.size * c.width) / 2 - 6, onKf.size * c.width + 12, onKf.size * c.width * 1.08 + 12)
          ctx.setLineDash([])
        }
        setTime(v.currentTime)
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  const seek = (t: number) => {
    if (!video.current) return
    video.current.pause()
    setPlaying(false)
    video.current.currentTime = Math.max(0, Math.min(clip.durationSeconds, t))
  }

  function upsert(k: Omit<FaceKeyframe, 't'>) {
    const t = Math.round((video.current?.currentTime ?? 0) * 100) / 100
    setKeyframes((list) =>
      [...list.filter((x) => Math.abs(x.t - t) >= FRAME / 2), { t, ...k }].sort((a, b) => a.t - b.t),
    )
  }

  function onCanvasClick(e: React.MouseEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    upsert({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, size, rotation, visible: true })
  }

  // Zmiana rozmiaru/obrotu na klatce kluczowej od razu ją aktualizuje.
  function adjust(next: { size?: number; rotation?: number }) {
    if (next.size !== undefined) setSize(next.size)
    if (next.rotation !== undefined) setRotation(next.rotation)
    const t = video.current?.currentTime ?? 0
    setKeyframes((list) => list.map((k) => (Math.abs(k.t - t) < FRAME / 2 && k.visible ? { ...k, ...next } : k)))
  }

  async function save(published: boolean) {
    setMsg(null)
    try {
      const saved = await faceClipsApi.update(clip.id, { title, kind, keyframes, published })
      onSaved(saved)
      setMsg(published ? 'Opublikowane — kibice widzą klip w zakładce „Wklej się w akcję”.' : 'Zapisano szkic.')
    } catch (e) {
      setMsg((e as Error).message)
    }
  }

  const { width, height } = clip.width > clip.height ? { width: 960, height: Math.round((960 * clip.height) / clip.width) } : { width: Math.round((960 * clip.width) / clip.height), height: 960 }

  return (
    <Card className="mt-3">
      <div className="flex gap-2">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} />
        <Select value={kind} onChange={(e) => setKind(e.target.value as FaceClipKind)}>
          {(Object.keys(kindLabels) as FaceClipKind[]).map((k) => <option key={k} value={k}>{kindLabels[k]}</option>)}
        </Select>
      </div>

      <div className="relative mx-auto max-h-[70vh] w-full overflow-hidden rounded-xl bg-black [&>*]:absolute [&>*]:inset-0 [&>*]:size-full [&>*]:object-contain [&>canvas]:cursor-crosshair" style={{ aspectRatio: `${clip.width} / ${clip.height}` }}>
        <video ref={video} src={clip.videoUrl} muted playsInline preload="auto" onEnded={() => setPlaying(false)} />
        <canvas ref={overlay} width={width} height={height} onClick={onCanvasClick} onWheel={(e) => adjust({ size: Math.max(0.03, Math.min(0.6, size - e.deltaY * 0.0005)) })} />
      </div>
      <Muted>
        Kliknij w twarz zawodnika, żeby postawić klatkę kluczową w tym momencie. Przewiń dalej, kliknij ponownie — aplikacja wypełni ruch pomiędzy.
        Kółko myszy zmienia rozmiar.
      </Muted>

      <input type="range" className="w-full accent-brand" min={0} max={clip.durationSeconds} step={0.01} value={time} onChange={(e) => seek(Number(e.target.value))} />
      <div className="relative -mt-1.5 h-[18px]">
        {keyframes.map((k) => (
          <button
            key={k.t}
            type="button"
            className={cn('absolute top-0 size-3 -translate-x-1/2 rotate-45 cursor-pointer rounded-[2px] border border-black p-0', k.visible ? 'bg-[#f5c542]' : 'bg-[#666]')}
            style={{ left: `${(k.t / clip.durationSeconds) * 100}%` }}
            title={`${k.t.toFixed(2)} s`}
            onClick={() => { seek(k.t); if (k.visible) { setSize(k.size); setRotation(k.rotation) } }}
          />
        ))}
      </div>

      <div className="flex gap-2">
        <Button onClick={() => seek(time - FRAME)}>-1 kl.</Button>
        <Button
          variant="primary"
          icon={playing ? Pause : Play}
          onClick={() => {
            const v = video.current
            if (!v) return
            if (v.paused) { void v.play(); setPlaying(true) } else { v.pause(); setPlaying(false) }
          }}
        >
          {playing ? 'Pauza' : 'Podgląd'}
        </Button>
        <Button onClick={() => seek(time + FRAME)}>+1 kl.</Button>
      </div>
      <span className="text-center text-[0.84rem] text-muted tabular-nums">{time.toFixed(2)} / {clip.durationSeconds.toFixed(2)} s</span>

      <label className="flex flex-col gap-1 text-[0.84rem] text-ink-2">Rozmiar twarzy <input type="range" className="accent-brand" min={0.03} max={0.6} step={0.005} value={size} onChange={(e) => adjust({ size: Number(e.target.value) })} /></label>
      <label className="flex flex-col gap-1 text-[0.84rem] text-ink-2">Obrót: {rotation}° <input type="range" className="accent-brand" min={-60} max={60} step={1} value={rotation} onChange={(e) => adjust({ rotation: Number(e.target.value) })} /></label>

      <div className="flex gap-2">
        <Button icon={EyeOff} onClick={() => upsert({ x: 0, y: 0, size, rotation, visible: false })}>Twarz znika od tej chwili</Button>
        <Button variant="ghost"
          disabled={!keyframes.some((k) => Math.abs(k.t - time) < FRAME / 2)}
          onClick={() => setKeyframes((l) => l.filter((k) => Math.abs(k.t - time) >= FRAME / 2))}
        >
          Usuń tę klatkę
        </Button>
      </div>

      <div className="flex gap-2">
        <Button icon={Save} onClick={() => save(false)}>Zapisz szkic</Button>
        <Button variant="primary" onClick={() => save(true)}>{clip.published ? 'Zapisz (opublikowany)' : 'Opublikuj'}</Button>
      </div>
      {clip.published && <Button variant="ghost" size="sm" onClick={() => save(false)}>Wycofaj z publikacji</Button>}
      <Button
        variant="ghost"
        size="sm"
        icon={Trash2}
        className="self-start text-danger"
        onClick={async () => {
          if (!confirm(`Usunąć klip „${clip.title}”?`)) return
          await faceClipsApi.remove(clip.id)
          onDeleted()
        }}
      >
        Usuń klip
      </Button>
      {msg && <Muted>{msg}</Muted>}
    </Card>
  )
}
