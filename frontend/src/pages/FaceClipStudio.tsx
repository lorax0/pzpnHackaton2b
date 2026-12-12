import { ArrowLeft } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { avatarApi, faceClipsApi } from '../api/endpoints'
import type { FaceClip } from '../api/types'
import { usePolling } from '../hooks/usePolling'
import { useUser } from '../hooks/UserContext'
import { pickMime } from '../lib/fanClip'
import { drawFace, poseAt, recordFaceClip } from '../lib/faceTrack'
import { getBranding } from '../lib/branding'
import { kindLabels } from '../lib/format'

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
      <section className="card">
        <p>Najpierw zrób pikselowy portret — to on trafi na twarz zawodnika.</p>
        <Link to="/awatar" className="button primary">Zrób portret</Link>
      </section>
    )
  if (!clips) return <p className="muted">Ładowanie…</p>
  if (clips.length === 0) return <p className="muted">Organizator nie wgrał jeszcze klipów. Zajrzyj w trakcie meczu!</p>

  if (selected && portrait) return <Studio clip={selected} portrait={portrait} onBack={() => setSelected(null)} onRecorded={refresh} />

  return (
    <div className="face-clip-grid">
      {clips.map((c) => (
        <button key={c.id} className="face-clip-card" onClick={() => setSelected(c)}>
          <video src={`${c.videoUrl}#t=0.5`} muted playsInline preload="metadata" />
          <strong>{c.title}</strong>
          <span className="muted small">{kindLabels[c.kind]} · {Math.round(c.durationSeconds)} s</span>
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
    <section className="card clip-studio">
      <button className="ghost small" onClick={onBack}><ArrowLeft size={16} className="icon" aria-hidden />Wszystkie klipy</button>
      <h3>{clip.title}</h3>

      {phase === 'done' && result ? (
        <video className="face-clip-frame" src={result.url} controls autoPlay loop playsInline style={{ aspectRatio: `${clip.width} / ${clip.height}` }} />
      ) : (
        <div className="editor-stage" style={{ aspectRatio: `${clip.width} / ${clip.height}`, display: phase === 'recording' ? 'none' : undefined }}>
          <video ref={video} src={clip.videoUrl} muted autoPlay loop playsInline />
          <canvas ref={overlay} width={w} height={h} />
        </div>
      )}
      <canvas ref={recordCanvas} className="face-clip-frame" style={{ display: phase === 'recording' ? 'block' : 'none', aspectRatio: `${clip.width} / ${clip.height}` }} />

      {phase === 'recording' && (
        <div className="clip-progress">
          <div style={{ width: `${progress * 100}%` }} />
          <span>Nagrywam… nie wyłączaj ekranu</span>
        </div>
      )}
      {phase === 'preview' && (
        <button className="primary" disabled={!mime} onClick={record}>Nagraj z moją twarzą</button>
      )}
      {phase === 'done' && (
        <>
          <button className="primary" onClick={share}>Udostępnij / pobierz</button>
          <button className="ghost" onClick={() => { setResult(null); setPhase('preview') }}>Nagraj jeszcze raz</button>
        </>
      )}
      {error && <p className="error">{error}</p>}
    </section>
  )
}
