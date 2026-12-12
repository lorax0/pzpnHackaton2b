import { ArrowLeft, Camera, Film, Share2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { avatarApi, faceClipsApi } from '../api/endpoints'
import type { FaceClip } from '../api/types'
import { usePolling } from '../hooks/usePolling'
import { useUser } from '../hooks/UserContext'
import { pickMime } from '../lib/fanClip'
import { drawFace, poseAt, recordFaceClip } from '../lib/faceTrack'
import { getBranding } from '../lib/branding'
import { kindLabels } from '../lib/format'
import { Button, ButtonLink, Card, CardTitle, LabeledProgress, Msg, Muted } from '../components/ui'

/** „Wklej się w akcję”: klip od organizatora, a na twarzy zawodnika — Twój pikselowy portret. */
export function FaceClipStudio() {
  const { user, refresh } = useUser()
  const { data: clips } = usePolling(() => faceClipsApi.published(), 0, [])
  const [selected, setSelected] = useState<FaceClip | null>(null)
  const [portrait, setPortrait] = useState<HTMLImageElement | null>(null)

  useEffect(() => {
    if (!user?.photoUrl) return
    const img = new Image()
    img.onload = () => setPortrait(img)
    img.src = user.photoUrl
  }, [user?.photoUrl])

  if (!user?.photoUrl)
    return (
      <Card>
        <p>Najpierw zrób pikselowy portret — to on trafi na twarz zawodnika.</p>
        <ButtonLink variant="primary" icon={Camera} to="/awatar">Zrób portret</ButtonLink>
      </Card>
    )
  if (!clips) return <Muted className="text-[0.92rem]">Ładowanie…</Muted>
  if (clips.length === 0) return <Muted className="text-[0.92rem]">Organizator nie wgrał jeszcze klipów. Zajrzyj w trakcie meczu!</Muted>

  if (selected && portrait) return <Studio clip={selected} portrait={portrait} onBack={() => setSelected(null)} onRecorded={refresh} />

  return (
    <div className="grid grid-cols-2 gap-2.5">
      {clips.map((c) => (
        <button key={c.id} type="button" className="flex cursor-pointer flex-col items-start gap-1 rounded-xl border border-line bg-surface p-2 text-left shadow-xs transition-shadow hover:shadow-lift" onClick={() => setSelected(c)}>
          <video src={`${c.videoUrl}#t=0.5`} muted playsInline preload="metadata" className="pointer-events-none aspect-video w-full rounded-lg bg-black object-cover" />
          <strong className="text-[0.9rem] font-semibold">{c.title}</strong>
          <span className="text-[0.84rem] text-muted">{kindLabels[c.kind]} · {Math.round(c.durationSeconds)} s</span>
        </button>
      ))}
    </div>
  )
}

function Studio({ clip, portrait, onBack, onRecorded }: { clip: FaceClip; portrait: HTMLImageElement; onBack: () => void; onRecorded: () => Promise<void> }) {
  const video = useRef<HTMLVideoElement>(null)
  const overlay = useRef<HTMLCanvasElement>(null)
  const recordCanvas = useRef<HTMLCanvasElement>(null)
  const [phase, setPhase] = useState<'preview' | 'recording' | 'done'>('preview')
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState<{ url: string; file: File } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const mime = pickMime()

  // Podgląd: wideo w pętli + portret na nakładce.
  useEffect(() => {
    if (phase !== 'preview') return
    let raf = 0
    const loop = () => {
      const v = video.current, c = overlay.current
      if (v && c) {
        const ctx = c.getContext('2d')!
        ctx.clearRect(0, 0, c.width, c.height)
        const pose = poseAt(clip.keyframes, v.currentTime)
        if (pose) drawFace(ctx, portrait, pose, c.width, c.height)
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [phase, clip, portrait])

  useEffect(() => () => {
    if (result) URL.revokeObjectURL(result.url)
  }, [result])

  async function record() {
    if (!mime || !recordCanvas.current) return
    setError(null)
    setPhase('recording')
    video.current?.pause()
    try {
      const blob = await recordFaceClip({
        src: clip.videoUrl, keyframes: clip.keyframes, face: portrait, canvas: recordCanvas.current,
        width: clip.width, height: clip.height, mime, watermark: `${getBranding().appName} · ${getBranding().hashtag}`, onProgress: setProgress,
      })
      const ext = mime.startsWith('video/mp4') ? 'mp4' : 'webm'
      setResult({ url: URL.createObjectURL(blob), file: new File([blob], `wklej-sie-${clip.id}.${ext}`, { type: blob.type }) })
      setPhase('done')
      const r = await avatarApi.clipRecorded().catch(() => null)
      if (r?.awardedXp) void onRecorded()
    } catch (e) {
      setError((e as Error).message)
      setPhase('preview')
    }
  }

  async function share() {
    if (!result) return
    const payload = { files: [result.file], title: clip.title, text: 'Ja w akcji z kadrą! #12Zawodnik #KartaKibica' }
    if (navigator.canShare?.(payload)) {
      try {
        await navigator.share(payload)
        return
      } catch {
        /* anulowane */
      }
    }
    const a = document.createElement('a')
    a.href = result.url
    a.download = result.file.name
    a.click()
  }

  const w = 720, h = Math.round((720 * clip.height) / clip.width)

  return (
    <Card>
      <Button variant="ghost" size="sm" icon={ArrowLeft} className="self-start" onClick={onBack}>Wszystkie klipy</Button>
      <CardTitle>{clip.title}</CardTitle>

      {phase === 'done' && result ? (
        <video className="w-full rounded-xl bg-black" src={result.url} controls autoPlay loop playsInline style={{ aspectRatio: `${clip.width} / ${clip.height}` }} />
      ) : (
        <div className="relative mx-auto max-h-[70vh] w-full overflow-hidden rounded-xl bg-black [&>*]:absolute [&>*]:inset-0 [&>*]:size-full [&>*]:object-contain" style={{ aspectRatio: `${clip.width} / ${clip.height}`, display: phase === 'recording' ? 'none' : undefined }}>
          <video ref={video} src={clip.videoUrl} muted autoPlay loop playsInline />
          <canvas ref={overlay} width={w} height={h} />
        </div>
      )}
      <canvas ref={recordCanvas} className="w-full rounded-xl bg-black" style={{ display: phase === 'recording' ? 'block' : 'none', aspectRatio: `${clip.width} / ${clip.height}` }} />

      {phase === 'recording' && (
        <LabeledProgress value={progress * 100}>Nagrywam… nie wyłączaj ekranu</LabeledProgress>
      )}
      {phase === 'preview' && (
        <Button variant="primary" icon={Film} disabled={!mime} onClick={record}>Nagraj z moją twarzą</Button>
      )}
      {phase === 'done' && (
        <>
          <Button variant="primary" icon={Share2} onClick={share}>Udostępnij / pobierz</Button>
          <Button variant="ghost" onClick={() => { setResult(null); setPhase('preview') }}>Nagraj jeszcze raz</Button>
        </>
      )}
      {error && <Msg>{error}</Msg>}
    </Card>
  )
}
