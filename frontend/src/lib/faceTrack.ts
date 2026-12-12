import type { FaceKeyframe } from '../api/types'

export interface FacePose {
  x: number
  y: number
  size: number
  rotation: number
}

/** Pozycja twarzy w chwili t — liniowa interpolacja między klatkami kluczowymi; null = twarz niewidoczna. */
export function poseAt(keyframes: FaceKeyframe[], t: number): FacePose | null {
  if (keyframes.length === 0) return null
  let prev: FaceKeyframe | null = null
  for (const k of keyframes) {
    if (k.t > t) {
      if (!prev) return k.visible ? k : null // przed pierwszą klatką: trzymamy pierwszą pozycję
      if (!prev.visible) return null
      if (!k.visible) return prev // znika dopiero w chwili klatki „ukryj”
      const f = (t - prev.t) / Math.max(1e-6, k.t - prev.t)
      return {
        x: prev.x + (k.x - prev.x) * f,
        y: prev.y + (k.y - prev.y) * f,
        size: prev.size + (k.size - prev.size) * f,
        rotation: prev.rotation + (k.rotation - prev.rotation) * f,
      }
    }
    prev = k
  }
  return prev && prev.visible ? prev : null
}

/** Pikselowy portret „naklejony” na twarz: kwadrat z zaokrągleniem, biała ramka, cień. */
export function drawFace(ctx: CanvasRenderingContext2D, face: CanvasImageSource, pose: FacePose, w: number, h: number) {
  const size = pose.size * w
  ctx.save()
  ctx.translate(pose.x * w, pose.y * h)
  ctx.rotate((pose.rotation * Math.PI) / 180)
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = size * 0.12
  const r = size * 0.18
  const path = new Path2D()
  path.roundRect(-size / 2, -size / 2, size, size * 1.08, r)
  ctx.fillStyle = '#fff'
  ctx.fill(path)
  ctx.shadowColor = 'transparent'
  ctx.clip(path)
  ctx.imageSmoothingEnabled = false
  const pad = size * 0.05
  ctx.drawImage(face, -size / 2 + pad, -size / 2 + pad, size - 2 * pad, size * 1.08 - 2 * pad)
  ctx.restore()
}

/** Rozmiar wyjścia: proporcje klipu, dłuższy bok maks. 1280 px (wydajnie na telefonie). */
export function outputSize(width: number, height: number) {
  const scale = Math.min(1, 1280 / Math.max(width, height))
  return { w: Math.round((width * scale) / 2) * 2, h: Math.round((height * scale) / 2) * 2 }
}

/** Zastępcza „twarz” do podglądu w edytorze admina. */
export function placeholderFace(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = c.height = 16
  const x = c.getContext('2d')!
  const px = (cx: number, cy: number, col: string) => {
    x.fillStyle = col
    x.fillRect(cx, cy, 1, 1)
  }
  x.fillStyle = '#f2c094'
  x.fillRect(0, 0, 16, 16)
  x.fillStyle = '#3b2416'
  x.fillRect(0, 0, 16, 4)
  for (const [cx, cy] of [[4, 7], [11, 7]]) px(cx, cy, '#1d2b53')
  for (let i = 5; i <= 10; i++) px(i, 11, '#8a3a2a')
  px(4, 10, '#8a3a2a')
  px(11, 10, '#8a3a2a')
  return c
}

/**
 * Nagrywa klip z naklejoną twarzą: odtwarza wideo od początku i co klatkę rysuje je na canvasie + portret.
 * Dźwięk oryginału trafia do nagrania. Czas = długość klipu (nagrywanie w czasie rzeczywistym).
 */
export async function recordFaceClip(opts: {
  src: string
  keyframes: FaceKeyframe[]
  face: CanvasImageSource
  canvas: HTMLCanvasElement
  width: number
  height: number
  mime: string
  watermark: string
  onProgress: (p: number) => void
}): Promise<Blob> {
  const video = document.createElement('video')
  video.src = opts.src
  video.playsInline = true
  video.preload = 'auto'
  await new Promise<void>((resolve, reject) => {
    video.oncanplaythrough = () => resolve()
    video.onerror = () => reject(new Error('Nie udało się wczytać klipu.'))
    video.load()
  })

  const { w, h } = outputSize(opts.width, opts.height)
  opts.canvas.width = w
  opts.canvas.height = h
  const ctx = opts.canvas.getContext('2d')!
  const stream = opts.canvas.captureStream(30)

  // Dźwięk z klipu do nagrania (i do głośnika).
  const ac = new AudioContext()
  await ac.resume()
  const src = ac.createMediaElementSource(video)
  const dest = ac.createMediaStreamDestination()
  src.connect(dest)
  src.connect(ac.destination)
  dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t))

  const recorder = new MediaRecorder(stream, { mimeType: opts.mime, videoBitsPerSecond: 5_000_000 })
  const chunks: Blob[] = []
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data)
  const stopped = new Promise<void>((resolve) => (recorder.onstop = () => resolve()))

  const draw = () => {
    ctx.drawImage(video, 0, 0, w, h)
    const pose = poseAt(opts.keyframes, video.currentTime)
    if (pose) drawFace(ctx, opts.face, pose, w, h)
    ctx.font = `700 ${Math.round(h * 0.03)}px system-ui, sans-serif`
    ctx.textAlign = 'right'
    ctx.fillStyle = 'rgba(255,255,255,0.75)'
    ctx.fillText(opts.watermark, w - h * 0.03, h - h * 0.03)
  }

  video.currentTime = 0
  draw()
  recorder.start(250)
  await video.play()
  await new Promise<void>((resolve) => {
    const frame = () => {
      draw()
      opts.onProgress(Math.min(1, video.currentTime / (video.duration || 1)))
      if (video.ended) resolve()
      else requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  })
  recorder.stop()
  await stopped
  stream.getTracks().forEach((t) => t.stop())
  await ac.close()
  return new Blob(chunks, { type: opts.mime.split(';')[0] })
}

/**
 * GIF → wideo w przeglądarce (ImageDecoder: Chrome/Edge, Safari 17+).
 * Zwraca plik WebM/MP4 gotowy do wgrania, z zachowaniem czasu klatek.
 */
export async function gifToVideo(file: File, mime: string, onProgress: (p: number) => void): Promise<Blob> {
  const Decoder = (window as unknown as { ImageDecoder?: new (init: { data: ReadableStream | ArrayBuffer; type: string }) => {
    tracks: { ready: Promise<void>; selectedTrack: { frameCount: number } | null }
    decode: (o: { frameIndex: number }) => Promise<{ image: VideoFrame }>
  } }).ImageDecoder
  if (!Decoder) throw new Error('Ta przeglądarka nie umie przerobić GIF-a — użyj Chrome albo wgraj MP4.')

  const decoder = new Decoder({ data: await file.arrayBuffer(), type: 'image/gif' })
  await decoder.tracks.ready
  const count = decoder.tracks.selectedTrack?.frameCount ?? 0
  if (count < 2) throw new Error('GIF nie ma animacji.')

  const first = (await decoder.decode({ frameIndex: 0 })).image
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(first.displayWidth / 2) * 2
  canvas.height = Math.round(first.displayHeight / 2) * 2
  first.close()
  const ctx = canvas.getContext('2d')!
  const stream = canvas.captureStream(30)
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_000_000 })
  const chunks: Blob[] = []
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data)
  const stopped = new Promise<void>((resolve) => (recorder.onstop = () => resolve()))

  recorder.start(250)
  for (let i = 0; i < count; i++) {
    const frame = (await decoder.decode({ frameIndex: i })).image
    ctx.drawImage(frame, 0, 0, canvas.width, canvas.height)
    const ms = Math.max(20, (frame.duration ?? 100_000) / 1000)
    frame.close()
    onProgress((i + 1) / count)
    await new Promise((r) => setTimeout(r, ms))
  }
  recorder.stop()
  await stopped
  stream.getTracks().forEach((t) => t.stop())
  return new Blob(chunks, { type: mime.split(';')[0] })
}

/** Metadane wideo z pliku (czas, wymiary) — przed wysłaniem na serwer. */
export function probeVideo(blob: Blob): Promise<{ duration: number; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const v = document.createElement('video')
    v.preload = 'metadata'
    v.muted = true
    const url = URL.createObjectURL(blob)
    v.onloadedmetadata = async () => {
      // WebM z MediaRecorder bywa bez długości (Infinity) — przewinięcie na koniec ją wylicza.
      if (!Number.isFinite(v.duration)) {
        v.currentTime = 1e9
        await new Promise((r) => (v.ondurationchange = r))
      }
      resolve({ duration: v.duration, width: v.videoWidth, height: v.videoHeight })
      URL.revokeObjectURL(url)
    }
    v.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Nie rozpoznaję tego pliku wideo.'))
    }
    v.src = url
  })
}
