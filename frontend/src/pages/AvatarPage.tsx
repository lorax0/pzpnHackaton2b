import { Camera, Film, ScanFace, ShieldCheck, Shirt } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { avatarApi } from '../api/endpoints'
import type { Avatar, AvatarCustomization } from '../api/types'
import { AvatarFigure } from '../components/AvatarFigure'
import { FaceCapture } from '../components/FaceCapture'
import { useUser } from '../hooks/UserContext'
import { BackLink, Button, Card, CardTitle, Checkbox, Input, LinkCard, Msg, Muted, Option, PageTitle } from '../components/ui'

/** Cyfrowa sylwetka ze standu AI + szatnia cyfrowa (koszulka, szalik, barwy). */
export function AvatarPage() {
  const { user, refresh } = useUser()
  const [params] = useSearchParams()
  const [capturing, setCapturing] = useState(false)
  const [avatar, setAvatar] = useState<Avatar | null | undefined>(undefined)
  const [paired, setPaired] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [pendingCode, setPendingCode] = useState<string | null>(null)
  const [consents, setConsents] = useState({ scan: false, portrait: false })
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
      setPendingCode(null)
      setPaired(s.standName)
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message })
    }
  }

  useEffect(() => {
    const c = params.get('stand')
    if (c && !autoPaired.current) {
      autoPaired.current = true
      setPendingCode(c.toUpperCase())
    }
  }, [params])

  if (avatar === undefined) return <Muted className="text-[0.92rem]">Ładowanie…</Muted>

  return (
    <>
      <BackLink to="/profil">Paszport</BackLink>
      <PageTitle>Mój awatar</PageTitle>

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
        <Card className="flex-row items-center gap-4">
          {user?.photoUrl ? (
            <img src={user.photoUrl} alt="Mój pikselowy portret" className="pixelated size-28 shrink-0 rounded-xl border border-line" />
          ) : (
            <div className="grid size-28 shrink-0 place-items-center rounded-xl bg-surface-2 text-muted"><ScanFace size={40} aria-hidden /></div>
          )}
          <div className="flex min-w-0 flex-col gap-1.5">
            <strong>Pikselowy portret</strong>
            <span className="text-[0.84rem] text-muted">Twoja twarz w stylu pixel-art — w rankingach, na telebimie i na awatarze.</span>
            <Button variant="primary" icon={Camera} onClick={() => setCapturing(true)}>{user?.photoUrl ? 'Zrób nowy' : 'Zeskanuj twarz'}</Button>
            {user?.photoUrl && (
              <Button variant="ghost" size="sm"
                onClick={async () => {
                  if (!confirm('Usunąć pikselowy portret?')) return
                  await avatarApi.deletePhoto()
                  await refresh()
                }}
              >
                Usuń portret
              </Button>
            )}
          </div>
        </Card>
      )}

      {paired && (
        <Card className="items-center border-accent text-center shadow-[inset_0_0_0_1px_var(--gold)]">
          <div className="scan-anim"><span /></div>
          <strong>Połączono ze standem: {paired}</strong>
          <Muted>Stań na znaczniku przed standem i obróć się powoli. Skan trwa ok. 10 sekund…</Muted>
        </Card>
      )}

      {pendingCode && !paired && (
        <Card>
          <CardTitle icon={ShieldCheck}>Zanim stand Cię zeskanuje</CardTitle>
          <Muted>Stand {pendingCode} jest gotowy. Potwierdź zgody — bez nich skan się nie rozpocznie.</Muted>
          <Checkbox
            checked={consents.scan}
            onChange={(e) => setConsents({ ...consents, scan: e.target.checked })}
            label="Zgadzam się na skan sylwetki przez stand (wzrost i proporcje do awatara, bez nagrywania wideo)."
          />
          <Checkbox
            checked={consents.portrait}
            onChange={(e) => setConsents({ ...consents, portrait: e.target.checked })}
            label="Zgadzam się na pikselowy portret twarzy. Oryginalne zdjęcie nie opuszcza standu, a portret mogę w każdej chwili usunąć."
          />
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setPendingCode(null)}>Anuluj</Button>
            <Button variant="primary" icon={ScanFace} disabled={!consents.scan || !consents.portrait} onClick={() => pair(pendingCode)}>
              Zgadzam się, skanuj
            </Button>
          </div>
        </Card>
      )}

      {!avatar && !paired && !pendingCode && (
        <Card>
          <p><strong>Zeskanuj swoją sylwetkę na standzie AI Orange</strong> przy bramach stadionu i zdobądź <strong className="text-accent-ink">+300 XP</strong>.</p>
          <ol className="m-0 list-decimal space-y-1 pl-5 text-[0.84rem] text-muted">
            <li>Podejdź do standu i zeskanuj kod QR z jego ekranu (albo wpisz kod poniżej).</li>
            <li>Potwierdź zgody, stań na znaczniku i obróć się — skan trwa ok. 10 s.</li>
            <li>Gotowe! Ubierz awatara w barwy kadry.</li>
          </ol>
          <div className="flex gap-2">
            <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Kod ze standu" autoCapitalize="characters" />
            <Button variant="primary" className="w-28 shrink-0" disabled={code.trim().length < 4} onClick={() => setPendingCode(code.trim().toUpperCase())}>Połącz</Button>
          </div>
        </Card>
      )}

      {msg && <Msg ok={msg.ok}>{msg.text}</Msg>}
      <LinkCard to="/klip" icon={Film} title="12. Zawodnik: nagraj swoją cieszynkę">
        10-sekundowy pionowy klip z Twoim awatarem, gotowy na TikTok i Reels
      </LinkCard>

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
    <Option type="button" active={c[k]} onClick={() => setC({ ...c, [k]: !c[k] })}>{label}</Option>
  )

  return (
    <>
      <Card className="items-center bg-gradient-to-b from-[#f7f8fa] to-[#eef1f4]">
        <AvatarFigure avatar={preview} photoUrl={photoUrl} celebrate={celebrate} />
        <div className="text-[0.84rem] text-muted">
          Skan: {avatar.standName} · {new Date(avatar.scannedAt).toLocaleDateString('pl-PL')} · {avatar.heightCm} cm
        </div>
        <Button onClick={cheer}>Cieszynka!</Button>
      </Card>

      <Card>
        <CardTitle icon={Shirt}>Szatnia cyfrowa</CardTitle>
        <div className="flex gap-2">
          <Input value={c.jerseyName} maxLength={12} onChange={(e) => setC({ ...c, jerseyName: e.target.value.toUpperCase() })} placeholder="Nazwisko" />
          <Input type="number" min={1} max={99} value={c.jerseyNumber} className="w-20 shrink-0"
            onChange={(e) => setC({ ...c, jerseyNumber: Number(e.target.value) })} />
        </div>
        <div className="flex gap-1.5">
          <Option type="button" active={!c.awayKit} onClick={() => setC({ ...c, awayKit: false })}>Strój domowy</Option>
          <Option type="button" active={c.awayKit} onClick={() => setC({ ...c, awayKit: true })}>Wyjazdowy</Option>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {toggle('scarf', 'Szalik')}
          {toggle('facePaint', 'Barwy')}
          {toggle('cap', 'Czapka')}
        </div>
        <Button variant="primary" onClick={save}>Zapisz awatara</Button>
        {msg && <Muted>{msg}</Muted>}
      </Card>
      <Muted>Najlepsi kibice meczu pojawią się na telebimie jako awatary wykonujące cieszynkę po golu.</Muted>
    </>
  )
}
