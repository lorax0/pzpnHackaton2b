import { ArrowLeft, Camera, ChevronRight, Film, ScanFace } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { avatarApi } from '../api/endpoints'
import type { Avatar, AvatarCustomization } from '../api/types'
import { AvatarFigure } from '../components/AvatarFigure'
import { FaceCapture } from '../components/FaceCapture'
import { useUser } from '../hooks/UserContext'

/** Cyfrowa sylwetka ze standu AI + szatnia cyfrowa (koszulka, szalik, barwy). */
export function AvatarPage() {
  const { user, refresh } = useUser()
  const [params] = useSearchParams()
  const [capturing, setCapturing] = useState(false)
  const [avatar, setAvatar] = useState<Avatar | null | undefined>(undefined)
  const [paired, setPaired] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const autoPaired = useRef(false)

  useEffect(() => {
    void avatarApi.get().then((a) => setAvatar(a ?? null))
  }, [])

  // Po sparowaniu czekamy, aż stand skończy skan.
  useEffect(() => {
    if (!paired) return
    const t = setInterval(async () => {
      const a = await avatarApi.get().catch(() => undefined)
      if (a && (!avatar || a.scannedAt !== avatar.scannedAt)) {
        setAvatar(a)
        setPaired(null)
        setMsg({ ok: true, text: 'Skan gotowy! Twoja cyfrowa sylwetka jest w aplikacji.' })
        void refresh()
      }
    }, 1500)
    return () => clearInterval(t)
  }, [paired, avatar, refresh])

  async function pair(c: string) {
    setMsg(null)
    try {
      const s = await avatarApi.pair(c)
      setPaired(s.standName)
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message })
    }
  }

  useEffect(() => {
    const c = params.get('stand')
    if (c && !autoPaired.current) {
      autoPaired.current = true
      void pair(c)
    }
  }, [params])

  if (avatar === undefined) return <p className="muted">Ładowanie…</p>

  return (
    <>
      <Link to="/profil" className="back"><ArrowLeft size={16} className="icon" aria-hidden />Paszport</Link>
      <h2>Mój awatar</h2>

      {capturing ? (
        <FaceCapture
          onClose={() => setCapturing(false)}
          onSave={async (png) => {
            await avatarApi.uploadPhoto(png)
            await refresh()
            setMsg({ ok: true, text: 'Pikselowy portret zapisany!' })
          }}
        />
      ) : (
        <section className="card portrait">
          {user?.photoUrl ? (
            <img src={user.photoUrl} alt="Mój pikselowy portret" className="portrait-img" />
          ) : (
            <div className="portrait-img empty"><ScanFace size={40} className="icon" aria-hidden /></div>
          )}
          <div className="portrait-actions">
            <strong>Pikselowy portret</strong>
            <span className="muted small">Twoja twarz w stylu pixel-art — w rankingach, na telebimie i na awatarze.</span>
            <button className="primary" onClick={() => setCapturing(true)}><Camera size={18} className="icon" aria-hidden />{user?.photoUrl ? 'Zrób nowy' : 'Zeskanuj twarz'}</button>
            {user?.photoUrl && (
              <button
                className="ghost small"
                onClick={async () => {
                  if (!confirm('Usunąć pikselowy portret?')) return
                  await avatarApi.deletePhoto()
                  await refresh()
                }}
              >
                Usuń portret
              </button>
            )}
          </div>
        </section>
      )}

      {paired && (
        <section className="card highlight scanning">
          <div className="scan-anim"><span /></div>
          <strong>Połączono ze standem: {paired}</strong>
          <p className="muted small">Stań na znaczniku przed standem i obróć się powoli. Skan trwa kilka sekund…</p>
        </section>
      )}

      {!avatar && !paired && (
        <section className="card">
          <p><strong>Zeskanuj swoją sylwetkę na standzie AI Orange</strong> przy bramach stadionu i zdobądź <strong className="gold">+300 XP</strong>.</p>
          <ol className="muted small steps">
            <li>Podejdź do standu i zeskanuj kod QR z jego ekranu (albo wpisz kod poniżej).</li>
            <li>Stań na znaczniku i obróć się — kamera zeskanuje sylwetkę.</li>
            <li>Gotowe! Ubierz awatara w barwy kadry.</li>
          </ol>
          <div className="row">
            <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Kod ze standu" autoCapitalize="characters" />
            <button className="primary" style={{ flex: '0 0 110px' }} disabled={code.trim().length < 4} onClick={() => pair(code)}>Połącz</button>
          </div>
        </section>
      )}

      {msg && <p className={msg.ok ? 'success' : 'error'}>{msg.text}</p>}
      <Link to="/klip" className="card cta clip-cta">
        <span className="card-icon"><Film size={18} className="icon" aria-hidden /></span>
        <div>
          <strong>12. Zawodnik: nagraj swoją cieszynkę</strong>
          <span className="muted small">10-sekundowy pionowy klip z Twoim awatarem, gotowy na TikTok i Reels</span>
        </div>
        <ChevronRight size={18} className="chev" aria-hidden />
      </Link>

      {avatar && <Wardrobe avatar={avatar} photoUrl={user?.photoUrl} onSaved={setAvatar} />}
    </>
  )
}

function Wardrobe({ avatar, photoUrl, onSaved }: { avatar: Avatar; photoUrl?: string | null; onSaved: (a: Avatar) => void }) {
  const [c, setC] = useState<AvatarCustomization>({
    jerseyName: avatar.jerseyName,
    jerseyNumber: avatar.jerseyNumber,
    awayKit: avatar.awayKit,
    scarf: avatar.scarf,
    facePaint: avatar.facePaint,
    cap: avatar.cap,
  })
  const [celebrate, setCelebrate] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const preview = { ...avatar, ...c }

  async function save() {
    try {
      onSaved(await avatarApi.customize(c))
      setMsg('Zapisano.')
    } catch (e) {
      setMsg((e as Error).message)
    }
  }

  function cheer() {
    setCelebrate(true)
    setTimeout(() => setCelebrate(false), 1800)
  }

  const toggle = (k: 'awayKit' | 'scarf' | 'facePaint' | 'cap', label: string) => (
    <button type="button" className={c[k] ? 'active' : ''} onClick={() => setC({ ...c, [k]: !c[k] })}>{label}</button>
  )

  return (
    <>
      <section className="card avatar-stage">
        <AvatarFigure avatar={preview} photoUrl={photoUrl} celebrate={celebrate} />
        <div className="muted small">
          Skan: {avatar.standName} · {new Date(avatar.scannedAt).toLocaleDateString('pl-PL')} · {avatar.heightCm} cm
        </div>
        <button onClick={cheer}>Cieszynka!</button>
      </section>

      <section className="card">
        <h3>Szatnia cyfrowa</h3>
        <div className="row">
          <input value={c.jerseyName} maxLength={12} onChange={(e) => setC({ ...c, jerseyName: e.target.value.toUpperCase() })} placeholder="Nazwisko" />
          <input type="number" min={1} max={99} value={c.jerseyNumber} style={{ flex: '0 0 80px' }}
            onChange={(e) => setC({ ...c, jerseyNumber: Number(e.target.value) })} />
        </div>
        <div className="segmented">
          <button type="button" className={!c.awayKit ? 'active' : ''} onClick={() => setC({ ...c, awayKit: false })}>Strój domowy</button>
          <button type="button" className={c.awayKit ? 'active' : ''} onClick={() => setC({ ...c, awayKit: true })}>Wyjazdowy</button>
        </div>
        <div className="segmented wrap">
          {toggle('scarf', 'Szalik')}
          {toggle('facePaint', 'Barwy')}
          {toggle('cap', 'Czapka')}
        </div>
        <button className="primary" onClick={save}>Zapisz awatara</button>
        {msg && <p className="small">{msg}</p>}
      </section>
      <p className="muted small">Najlepsi kibice meczu pojawią się na telebimie jako awatary wykonujące cieszynkę po golu.</p>
    </>
  )
}
