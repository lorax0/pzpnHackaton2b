import { ChartColumn, Landmark, ScanFace, Tv } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { avatarApi, usersApi } from '../api/endpoints'
import { AvatarFigure } from '../components/AvatarFigure'
import type { Profile } from '../api/types'
import { usePolling } from '../hooks/usePolling'
import { useUser } from '../hooks/UserContext'
import { formatKickoff } from '../lib/format'
import { Button, Card, Input, LinkCard, Msg, Muted, ProgressBar, SectionTitle, Stat } from '../components/ui'
import { cardClass, listClass } from '../lib/ui'
import { cn } from '../lib/cn'

export function ProfilePage() {
  const { logout, refresh } = useUser()
  const { data: profile, error, reload } = usePolling(usersApi.profile, 0)
  const { data: avatar } = usePolling(avatarApi.get, 0)

  if (error) return <Msg>{error}</Msg>
  if (!profile) return <Muted className="text-[0.92rem]">Ładowanie paszportu…</Muted>

  const { user, stats } = profile
  const progress = profile.nextLevelXp > user.xp ? Math.min(100, (100 * user.xp) / profile.nextLevelXp) : 100

  return (
    <>
      <Card className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3">
        <Link to="/awatar" className="grid size-16 place-items-center overflow-hidden rounded-full border-3 border-surface bg-brand text-[1.4rem] font-bold text-white no-underline shadow-[0_0_0_1px_var(--color-line)] [&_svg]:bg-gradient-to-b [&_svg]:from-[#2a6bd6] [&_svg]:to-[#1b4c9c]" title="Mój awatar">
          {user.photoUrl ? (
            <img src={user.photoUrl} alt="" className="pixelated size-full object-cover" />
          ) : avatar ? (
            <AvatarFigure avatar={avatar} bust size={64} />
          ) : (
            user.nick.slice(0, 2).toUpperCase()
          )}
        </Link>
        <div>
          <h2 className="text-[1.15rem] font-semibold tracking-tight">{user.nick}</h2>
          <div className="text-[0.9rem] font-semibold text-accent-ink">{profile.level}</div>
        </div>
        <ProgressBar value={progress} className="col-span-2" />
        <div className="col-span-2 text-[0.84rem] text-muted">
          {user.xp} XP{profile.nextLevelXp > user.xp ? ` · do następnego poziomu: ${profile.nextLevelXp - user.xp}` : ' · maksymalny poziom'}
          {' · '}{user.zety} Zetów do wydania
        </div>
      </Card>

      <section className="my-3 grid grid-cols-3 gap-2">
        <Stat value={stats.matchesPlayed} label="mecze z kartą" />
        <Stat value={stats.stadiumVisits} label="na stadionie" />
        <Stat value={stats.currentStadiumStreak} label="seria stadionowa" hint={`rekord: ${stats.bestStadiumStreak}`} />
        <Stat value={stats.bestMatchPoints} label="rekord pkt w meczu" />
        <Stat value={`${stats.accuracy}%`} label="trafność typów" hint={`${stats.correctPredictions}/${stats.settledPredictions} · seria ${stats.bestCorrectStreak}`} />
        <Stat value={stats.favouritePlayer?.name.split(' ').at(-1) ?? '—'} label="ulubiony strzelec" />
      </section>

      {(stats.ageGroupPercentile != null || stats.cityStadiumPercentile != null) && (
        <Card className="[&_p]:flex [&_p]:items-start [&_p]:gap-2 [&_svg]:mt-0.5 [&_svg]:text-brand">
          {stats.ageGroupPercentile != null && (
            <p><ChartColumn size={16} className="shrink-0" aria-hidden /><span>Masz więcej XP niż <strong>{stats.ageGroupPercentile}%</strong> kibiców w grupie {stats.ageGroup}.</span></p>
          )}
          {stats.cityStadiumPercentile != null && (
            <p><Landmark size={16} className="shrink-0" aria-hidden /><span>Byłeś na stadionie częściej niż <strong>{stats.cityStadiumPercentile}%</strong> kibiców z miasta {user.city}.</span></p>
          )}
        </Card>
      )}

      {!avatar && !user.photoUrl && (
        <LinkCard to="/awatar" icon={ScanFace} title="Dodaj portret do profilu">
          Twoja twarz w rankingach i na telebimie · skan na standzie AI +300 XP
        </LinkCard>
      )}

      <ProfileForm profile={profile} onSaved={() => { void reload(); void refresh() }} />

      <SectionTitle action={<span className="text-[0.84rem] text-muted">{profile.badges.filter((b) => b.earned).length}/{profile.badges.length}</span>}>Odznaki</SectionTitle>
      <div className="grid grid-cols-3 gap-2">
        {profile.badges.map((b) => (
          <div key={b.code} className={cn('flex flex-col items-center gap-1 rounded-xl border border-line bg-surface px-1.5 pt-3 pb-2.5 text-center', b.earned && 'border-accent/60 shadow-xs')} title={b.description}>
            <span className={cn('mb-0.5 grid size-11 place-items-center rounded-full text-[1.35rem]', b.earned ? 'bg-accent-soft shadow-[inset_0_0_0_2px_var(--gold)]' : 'bg-surface-2 opacity-45 grayscale')}>{b.emoji}</span>
            <strong className={cn('text-[0.76rem] font-semibold', !b.earned && 'text-muted')}>{b.name}</strong>
            <small className="text-[0.66rem] leading-tight text-muted">{b.earned ? b.description : b.goal > 1 ? `${b.progress}/${b.goal}` : b.description}</small>
          </div>
        ))}
      </div>

      <SectionTitle>Cyfrowe pamiątki</SectionTitle>
      {profile.souvenirs.length === 0 && <Muted className="text-[0.92rem]">Zagraj kartą meczową, a pamiątka trafi tutaj.</Muted>}
      <div className="grid gap-2.5">
        {profile.souvenirs.map((s) => (
          <Link key={s.cardId} to={`/mecz/${s.match.id}`} className={cn('flex flex-col gap-1.5 rounded-xl border border-l-4 border-line border-l-line-strong bg-surface px-4 py-3.5 no-underline shadow-xs', s.mode === 'Stadium' && 'border-l-accent')}>
            <div className="flex items-center justify-between text-[0.78rem] text-muted">
              <span>{s.match.competition}</span>
              <span className="inline-flex items-center gap-1">{s.mode === 'Stadium' ? <><Landmark size={13} className="shrink-0" aria-hidden />{s.sector ? `Sektor ${s.sector}` : 'Stadion'}</> : <><Tv size={13} className="shrink-0" aria-hidden />TV</>}</span>
            </div>
            <div className="text-center text-[1.35rem] font-bold tracking-wide">
              {s.match.home.shortName} {s.match.status === 'Scheduled' ? 'vs' : `${s.match.homeScore}:${s.match.awayScore}`} {s.match.away.shortName}
            </div>
            <div className="flex items-center justify-between text-[0.78rem] text-muted">
              <span>{formatKickoff(s.match.kickoffAt)}</span>
              <strong className="text-ink">{s.points} pkt · {s.correctPredictions}/{s.totalPredictions} trafione</strong>
            </div>
          </Link>
        ))}
      </div>

      <SectionTitle>Historia punktów</SectionTitle>
      <ul className={listClass}>
        {profile.recentTransactions.map((t) => (
          <li key={t.id}>
            <span>{t.reason}</span>
            <strong className="whitespace-nowrap text-ok tabular-nums">+{t.xp} XP</strong>
          </li>
        ))}
        {profile.recentTransactions.length === 0 && <li className="text-muted">Brak punktów — czas to zmienić!</li>}
      </ul>

      <Button variant="ghost" onClick={logout}>Wyloguj</Button>
    </>
  )
}


function ProfileForm({ profile, onSaved }: { profile: Profile; onSaved: () => void }) {
  const [birthYear, setBirthYear] = useState(profile.user.birthYear?.toString() ?? '')
  const [city, setCity] = useState(profile.user.city ?? '')
  const [msg, setMsg] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    try {
      await usersApi.update({ birthYear: birthYear ? Number(birthYear) : null, city: city || null })
      setMsg('Zapisano.')
      onSaved()
    } catch (err) {
      setMsg((err as Error).message)
    }
  }

  return (
    <details className={cn(cardClass, '[&_summary]:cursor-pointer [&_summary]:font-semibold')}>
      <summary>Uzupełnij profil, żeby zobaczyć porównania</summary>
      <form onSubmit={submit} className="mt-2 flex flex-col gap-2">
        <Input inputMode="numeric" placeholder="Rok urodzenia" value={birthYear} onChange={(e) => setBirthYear(e.target.value)} />
        <Input placeholder="Miasto" value={city} onChange={(e) => setCity(e.target.value)} />
        <Button type="submit">Zapisz</Button>
        {msg && <span className="text-[0.84rem]">{msg}</span>}
      </form>
    </details>
  )
}
