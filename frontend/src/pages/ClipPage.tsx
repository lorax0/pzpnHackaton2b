import { ArrowLeft } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { avatarApi, matchesApi } from '../api/endpoints'
import type { Avatar, MatchDetails, User } from '../api/types'
import { useUser } from '../hooks/UserContext'
import { FaceClipStudio } from './FaceClipStudio'
import { CLIP_H, CLIP_SECONDS, CLIP_W, drawFrame, pickMime, recordClip, type ClipData } from '../lib/fanClip'

type Phase = 'preview' | 'recording' | 'done'

type Tab = 'mine' | 'action'

/** Akcja „12. Zawodnik”: własna cieszynka (generowana) albo „wklej się” w klip od organizatora. */
export function ClipPage() {
  const [tab, setTab] = useState<Tab>('mine')
  return (
    <div className="page">
      <Link to="/awatar" className="back"><ArrowLeft size={16} className="icon" aria-hidden />Mój awatar</Link>
      <h2>12. Zawodnik</h2>
      <div className="tabs">
        <button className={tab === 'mine' ? 'active' : ''} onClick={() => setTab('mine')}>Moja cieszynka</button>
        <button className={tab === 'action' ? 'active' : ''} onClick={() => setTab('action')}>Wklej się w akcję</button>
      </div>
      {tab === 'mine' ? <GeneratedClip /> : <FaceClipStudio />}
    </div>
  )
}

/** Pionowy klip z cieszynką kibica, generowany w całości w przeglądarce. */
function GeneratedClip() {
  const { user, refresh } = useUser()
  const [awarded, setAwarded] = useState(0)
  const [data, setData] = useState<ClipData | null>(null)
  const [phase, setPhase] = useState<Phase>('preview')
  const [progress, setProgress] = useState(0)
  const [sound, setSound] = useState(true)
  const [result, setResult] = useState<{ url: string; file: File } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const supported = pickMime() !== null

  useEffect(() => {
    if (!user) return
    let cancelled = false
    void loadClipData(user).then((d) => !cancelled && setData(d))
    return () => {
      cancelled = true
    }
  }, [user])

  // Podgląd na żywo w pętli (bez nagrywania).
  useEffect(() => {
    if (!data || phase !== 'preview' || !canvas.current) return
    const c = canvas.current
    c.width = CLIP_W
    c.height = CLIP_H
    const ctx = c.getContext('2d')!
    const start = performance.now()
    let raf = 0
    const frame = () => {
      drawFrame(ctx, ((performance.now() - start) / 1000) % CLIP_SECONDS, data)
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [data, phase])

  useEffect(() => () => {
    if (result) URL.revokeObjectURL(result.url)
  }, [result])

  async function record() {
    if (!data || !canvas.current) return
    setError(null)
    setPhase('recording')
    try {
      const { blob, mime } = await recordClip(canvas.current, data, { sound, onProgress: setProgress })
      const ext = mime.startsWith('video/mp4') ? 'mp4' : 'webm'
      const file = new File([blob], `12-zawodnik-${data.nick}.${ext}`, { type: blob.type })
      setResult({ url: URL.createObjectURL(blob), file })
      setPhase('done')
      const r = await avatarApi.clipRecorded().catch(() => null)
      if (r?.awardedXp) {
        setAwarded(r.awardedXp)
        void refresh()
      }
    } catch (e) {
      setError((e as Error).message)
      setPhase('preview')
    }
  }

  async function share() {
    if (!result) return
    const payload = { files: [result.file], title: '12. Zawodnik', text: 'Moja cieszynka! #12Zawodnik #KartaKibica' }
    if (navigator.canShare?.(payload)) {
      try {
        await navigator.share(payload)
      } catch {
        /* anulowane */
      }
    } else download()
  }

  function download() {
    if (!result) return
    const a = document.createElement('a')
    a.href = result.url
    a.download = result.file.name
    a.click()
  }

  return (
    <>
      <p className="muted">
        Twoja cieszynka po golu w 10-sekundowym pionowym klipie — gotowa na TikTok, Reels i Stories.
      </p>

      {!data ? (
        <p className="muted">Ładowanie…</p>
      ) : (
        <section className="card clip-studio">
          {phase === 'done' && result ? (
            <video className="clip-frame" src={result.url} controls autoPlay loop playsInline />
          ) : (
            <canvas ref={canvas} className="clip-frame" />
          )}

          {phase === 'recording' && (
            <div className="clip-progress">
              <div style={{ width: `${progress * 100}%` }} />
              <span>Nagrywam… {Math.ceil(CLIP_SECONDS * (1 - progress))} s — nie wyłączaj ekranu</span>
            </div>
          )}

          {phase === 'preview' && (
            <>
              {!data.portrait && (
                <p className="muted small">
                  <Link to="/awatar">Zrób pikselowy portret</Link> — wtedy w klipie będzie Twoja twarz.
                </p>
              )}
              <label className="check">
                <input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} /> Doping stadionu (dźwięk)
              </label>
              <button className="primary" disabled={!supported} onClick={record}>
                Nagraj klip ({CLIP_SECONDS} s)
              </button>
              {!supported && <p className="error">Ta przeglądarka nie obsługuje nagrywania wideo.</p>}
            </>
          )}

          {phase === 'done' && (
            <>
              {awarded > 0 && <p className="success">+{awarded} XP i odznaka „12. Zawodnik”!</p>}
              <div className="row">
                <button className="primary" onClick={share}>Udostępnij</button>
                <button onClick={download}>⬇️ Pobierz</button>
              </div>
              <button className="ghost" onClick={() => { setResult(null); setPhase('preview') }}>
                Nagraj jeszcze raz
              </button>
            </>
          )}
          {error && <p className="error">{error}</p>}
        </section>
      )}
    </>
  )
}

/** Zbiera dane do klipu: awatar, portret i ostatni gol z rozegranego meczu. */
async function loadClipData(user: User): Promise<ClipData> {
  const [avatar, portrait, match] = await Promise.all([
    avatarApi.get().catch(() => undefined),
    user.photoUrl ? loadImage(user.photoUrl).catch(() => null) : Promise.resolve(null),
    lastMatchWithGoal().catch(() => null),
  ])

  const a: Partial<Avatar> = avatar ?? {}
  const base = {
    nick: user.nick,
    jerseyName: (a.jerseyName ?? user.nick).toUpperCase(),
    jerseyNumber: a.jerseyNumber ?? 12,
    awayKit: a.awayKit ?? false,
    scarf: a.scarf ?? true,
    skinTone: a.skinTone ?? '#e0b08a',
    hairColor: a.hairColor ?? '#3b2416',
    portrait,
  }

  if (!match) {
    return {
      ...base,
      home: { short: 'POL', color: '#dc143c' },
      away: { short: 'RYW', color: '#555' },
      homeScore: 1,
      awayScore: 0,
      scoringSide: 'home',
      scorer: 'Gol dla Polski!',
      statLine: user.xp > 0 ? `${user.xp} XP · Kibic Reprezentacji` : 'Kibic Reprezentacji',
    }
  }

  const { details, goal, rank } = match
  const scorer = goal.playerName ? `${shortName(goal.playerName)} ${goal.minute}'` : `Gol! ${goal.minute}'`
  return {
    ...base,
    home: { short: details.home.shortName, color: details.home.color },
    away: { short: details.away.shortName, color: details.away.color },
    homeScore: details.homeScore,
    awayScore: details.awayScore,
    scoringSide: goal.teamId === details.home.id ? 'home' : 'away',
    scorer,
    statLine: rank ? `#${rank.rank} w rankingu meczu · ${rank.points} pkt` : `${user.xp} XP · ${details.home.shortName}–${details.away.shortName}`,
  }
}

/** Najnowszy rozegrany mecz z golem — preferujemy ostatniego gola Polski. */
async function lastMatchWithGoal() {
  const list = await matchesApi.list()
  const played = list
    .filter((m) => m.status !== 'Scheduled' && m.homeScore + m.awayScore > 0)
    .sort((x, y) => y.kickoffAt.localeCompare(x.kickoffAt))
  for (const m of played) {
    const details: MatchDetails = await matchesApi.get(m.id)
    if (!details.goals.length) continue
    const polska = [details.home, details.away].find((t) => t.name === 'Polska')
    const goals = [...details.goals].sort((x, y) => x.minute - y.minute)
    const goal = goals.filter((g) => g.teamId === polska?.id).at(-1) ?? goals.at(-1)!
    const board = await matchesApi.leaderboard(m.id, 'All', 1).catch(() => null)
    return { details, goal, rank: board?.me ?? null }
  }
  return null
}

function shortName(full: string) {
  const parts = full.split(' ')
  return parts.length > 1 ? `${parts[0][0]}. ${parts.slice(1).join(' ')}` : full
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = url
  })
}
