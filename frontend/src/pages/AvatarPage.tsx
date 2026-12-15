import { Camera, Film, Palette, ScanFace, Shirt } from 'lucide-react'
import { useEffect, useState } from 'react'
import { avatarApi } from '../api/endpoints'
import type { Avatar, AvatarOptions } from '../api/types'
import { AvatarFigure } from '../components/AvatarFigure'
import { FaceCapture } from '../components/FaceCapture'
import { useUser } from '../hooks/UserContext'
import { BackLink, Button, Card, CardTitle, Input, LinkCard, Msg, Muted, Option, PageTitle } from '../components/ui'
import { cn } from '../lib/cn'

const BUILD_LABELS: Record<Avatar['build'], string> = { slim: 'Szczupła', regular: 'Średnia', broad: 'Masywna' }

/** Kreator awatara: wygląd, strój i pikselowy portret z kamery. */
export function AvatarPage() {
  const { user, refresh } = useUser()
  const [capturing, setCapturing] = useState(false)
  const [avatar, setAvatar] = useState<Avatar | null | undefined>(undefined)
  const [options, setOptions] = useState<AvatarOptions | null>(null)

  useEffect(() => {
    void avatarApi.get().then((a) => setAvatar(a ?? null))
    void avatarApi.options().then(setOptions)
  }, [])

  if (avatar === undefined || !options || !user) return <Muted className="text-[0.92rem]">Ładowanie…</Muted>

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
          }}
        />
      ) : (
        <Card className="flex-row items-center gap-4">
          {user.photoUrl ? (
            <img src={user.photoUrl} alt="Mój pikselowy portret" className="pixelated size-28 shrink-0 rounded-xl border border-line" />
          ) : (
            <div className="grid size-28 shrink-0 place-items-center rounded-xl bg-surface-2 text-muted"><ScanFace size={40} aria-hidden /></div>
          )}
          <div className="flex min-w-0 flex-col gap-1.5">
            <strong>Pikselowy portret</strong>
            <span className="text-[0.84rem] text-muted">
              Twoja twarz w stylu pixel-art: na awatarze, w rankingach i na telebimie. Zdjęcie przetwarzamy w telefonie, na serwer trafia tylko mały portret.
            </span>
            <Button variant="primary" icon={Camera} onClick={() => setCapturing(true)}>{user.photoUrl ? 'Zrób nowy' : 'Zrób portret'}</Button>
            {user.photoUrl && (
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

      <Creator
        initial={avatar ?? defaultAvatar(user.nick, options)}
        isNew={!avatar}
        options={options}
        photoUrl={user.photoUrl}
        onSaved={(a) => {
          setAvatar(a)
          void refresh()
        }}
      />

      {avatar && (
        <LinkCard to="/klip" icon={Film} title="12. Zawodnik: nagraj swoją cieszynkę">
          10-sekundowy pionowy klip z Twoim awatarem, gotowy na TikTok i Reels
        </LinkCard>
      )}
    </>
  )
}

function defaultAvatar(nick: string, o: AvatarOptions): Avatar {
  return {
    build: 'regular',
    skinTone: o.skinTones[1] ?? o.skinTones[0],
    hairColor: o.hairColors[1] ?? o.hairColors[0],
    jerseyName: nick.replace(/[^\p{L}]/gu, '').slice(0, 12).toUpperCase() || 'KIBIC',
    jerseyNumber: 12,
    awayKit: false,
    scarf: true,
    facePaint: false,
    cap: false,
  }
}

function Creator({ initial, isNew, options, photoUrl, onSaved }: {
  initial: Avatar; isNew: boolean; options: AvatarOptions; photoUrl: string | null; onSaved: (a: Avatar) => void
}) {
  const [a, setA] = useState<Avatar>(initial)
  const [celebrate, setCelebrate] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const set = (patch: Partial<Avatar>) => setA((prev) => ({ ...prev, ...patch }))

  async function save() {
    try {
      const r = await avatarApi.save(a)
      onSaved(r.avatar)
      setMsg({ ok: true, text: r.awardedXp > 0 ? `Awatar gotowy! +${r.awardedXp} XP` : 'Zapisano.' })
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message })
    }
  }

  function cheer() {
    setCelebrate(true)
    setTimeout(() => setCelebrate(false), 1800)
  }

  const toggle = (k: 'awayKit' | 'scarf' | 'facePaint' | 'cap', label: string) => (
    <Option type="button" active={a[k]} onClick={() => set({ [k]: !a[k] })}>{label}</Option>
  )

  const swatches = (values: string[], current: string, pick: (v: string) => void, label: string) => (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
      {values.map((v) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={v === current}
          aria-label={`${label} ${v}`}
          onClick={() => pick(v)}
          className={cn('size-9 cursor-pointer rounded-full border-2 border-white shadow-[0_0_0_1px_var(--color-line)]',
            v === current && 'shadow-[0_0_0_2px_var(--color-brand)]')}
          style={{ background: v }}
        />
      ))}
    </div>
  )

  return (
    <>
      <Card className="items-center bg-gradient-to-b from-[#f7f8fa] to-[#eef1f4]">
        <AvatarFigure avatar={a} photoUrl={photoUrl} celebrate={celebrate} />
        <Button onClick={cheer}>Cieszynka!</Button>
      </Card>

      <Card>
        <CardTitle icon={Palette}>Wygląd</CardTitle>
        <span className="text-[0.84rem] font-semibold">Budowa ciała</span>
        <div className="flex gap-1.5">
          {options.builds.map((b) => (
            <Option key={b} type="button" active={a.build === b} onClick={() => set({ build: b })}>{BUILD_LABELS[b]}</Option>
          ))}
        </div>
        <span className="text-[0.84rem] font-semibold">Karnacja</span>
        {swatches(options.skinTones, a.skinTone, (v) => set({ skinTone: v }), 'Karnacja')}
        <span className="text-[0.84rem] font-semibold">Włosy</span>
        {swatches(options.hairColors, a.hairColor, (v) => set({ hairColor: v }), 'Kolor włosów')}
      </Card>

      <Card>
        <CardTitle icon={Shirt}>Strój</CardTitle>
        <div className="flex gap-2">
          <Input value={a.jerseyName} maxLength={12} aria-label="Nazwisko na koszulce"
            onChange={(e) => set({ jerseyName: e.target.value.toUpperCase() })} placeholder="Nazwisko" />
          <Input type="number" min={1} max={99} value={a.jerseyNumber} className="w-20 shrink-0" aria-label="Numer"
            onChange={(e) => set({ jerseyNumber: Number(e.target.value) })} />
        </div>
        <div className="flex gap-1.5">
          <Option type="button" active={!a.awayKit} onClick={() => set({ awayKit: false })}>Strój domowy</Option>
          <Option type="button" active={a.awayKit} onClick={() => set({ awayKit: true })}>Wyjazdowy</Option>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {toggle('scarf', 'Szalik')}
          {toggle('facePaint', 'Barwy')}
          {toggle('cap', 'Czapka')}
        </div>
        <Button variant="primary" onClick={save}>{isNew ? 'Utwórz awatara' : 'Zapisz awatara'}</Button>
        {msg && <Msg ok={msg.ok}>{msg.text}</Msg>}
      </Card>
      <Muted>Najlepsi kibice meczu pojawią się na telebimie jako awatary wykonujące cieszynkę po golu.</Muted>
    </>
  )
}
