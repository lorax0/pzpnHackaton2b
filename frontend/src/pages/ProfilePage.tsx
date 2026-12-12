import { ChartColumn, ChevronRight, Landmark, ScanFace, Tv } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { avatarApi, usersApi } from '../api/endpoints'
import { AvatarFigure } from '../components/AvatarFigure'
import type { Profile } from '../api/types'
import { usePolling } from '../hooks/usePolling'
import { useUser } from '../hooks/UserContext'
import { formatKickoff } from '../lib/format'

export function ProfilePage() {
  const { logout, refresh } = useUser()
  const { data: profile, error, reload } = usePolling(usersApi.profile, 0)
  const { data: avatar } = usePolling(avatarApi.get, 0)

  if (error) return <p className="error">{error}</p>
  if (!profile) return <p className="muted">Ładowanie paszportu…</p>

  const { user, stats } = profile
  const progress = profile.nextLevelXp > user.xp ? Math.min(100, (100 * user.xp) / profile.nextLevelXp) : 100

  return (
    <>
      <section className="card passport">
        <Link to="/awatar" className="avatar" title="Mój awatar">
          {user.photoUrl ? (
            <img src={user.photoUrl} alt="" className="portrait-fill" />
          ) : avatar ? (
            <AvatarFigure avatar={avatar} bust size={64} />
          ) : (
            user.nick.slice(0, 2).toUpperCase()
          )}
        </Link>
        <div>
          <h2>{user.nick}</h2>
          <div className="level">{profile.level}</div>
        </div>
        <div className="xpbar"><div style={{ width: `${progress}%` }} /></div>
        <div className="muted small">
          {user.xp} XP{profile.nextLevelXp > user.xp ? ` · do następnego poziomu: ${profile.nextLevelXp - user.xp}` : ' · maksymalny poziom'}
          {' · '}{user.zety} Zetów do wydania
        </div>
      </section>

      <section className="stats">
        <Stat value={stats.matchesPlayed} label="mecze z kartą" />
        <Stat value={stats.stadiumVisits} label="na stadionie" />
        <Stat value={stats.currentStadiumStreak} label="seria stadionowa" hint={`rekord: ${stats.bestStadiumStreak}`} />
        <Stat value={stats.bestMatchPoints} label="rekord pkt w meczu" />
        <Stat value={`${stats.accuracy}%`} label="trafność typów" hint={`${stats.correctPredictions}/${stats.settledPredictions} · seria ${stats.bestCorrectStreak}`} />
        <Stat value={stats.favouritePlayer?.name.split(' ').at(-1) ?? '—'} label="ulubiony strzelec" />
      </section>

      {(stats.ageGroupPercentile != null || stats.cityStadiumPercentile != null) && (
        <section className="card insights">
          {stats.ageGroupPercentile != null && (
            <p><ChartColumn size={16} className="icon" aria-hidden /><span>Masz więcej XP niż <strong>{stats.ageGroupPercentile}%</strong> kibiców w grupie {stats.ageGroup}.</span></p>
          )}
          {stats.cityStadiumPercentile != null && (
            <p><Landmark size={16} className="icon" aria-hidden /><span>Byłeś na stadionie częściej niż <strong>{stats.cityStadiumPercentile}%</strong> kibiców z miasta {user.city}.</span></p>
          )}
        </section>
      )}

      {!avatar && !user.photoUrl && (
        <Link to="/awatar" className="card cta">
          <span className="card-icon"><ScanFace size={18} className="icon" aria-hidden /></span>
          <div>
            <strong>Dodaj portret do profilu</strong>
            <span className="muted small">Twoja twarz w rankingach i na telebimie · skan na standzie AI +300 XP</span>
          </div>
          <ChevronRight size={18} className="chev" aria-hidden />
        </Link>
      )}

      <ProfileForm profile={profile} onSaved={() => { void reload(); void refresh() }} />

      <h2>Odznaki <span className="muted small">{profile.badges.filter((b) => b.earned).length}/{profile.badges.length}</span></h2>
      <div className="badges">
        {profile.badges.map((b) => (
          <div key={b.code} className={`badge-tile${b.earned ? ' earned' : ''}`} title={b.description}>
            <span className="badge-emoji">{b.emoji}</span>
            <strong>{b.name}</strong>
            <small>{b.earned ? b.description : b.goal > 1 ? `${b.progress}/${b.goal}` : b.description}</small>
          </div>
        ))}
      </div>

      <h2>Cyfrowe pamiątki</h2>
      {profile.souvenirs.length === 0 && <p className="muted">Zagraj kartą meczową, a pamiątka trafi tutaj.</p>}
      <div className="souvenirs">
        {profile.souvenirs.map((s) => (
          <Link key={s.cardId} to={`/mecz/${s.match.id}`} className={`souvenir ${s.mode === 'Stadium' ? 'gold' : ''}`}>
            <div className="souvenir-top">
              <span>{s.match.competition}</span>
              <span>{s.mode === 'Stadium' ? <><Landmark size={13} className="icon" aria-hidden />{s.sector ? `Sektor ${s.sector}` : 'Stadion'}</> : <><Tv size={13} className="icon" aria-hidden />TV</>}</span>
            </div>
            <div className="souvenir-score">
              {s.match.home.shortName} {s.match.status === 'Scheduled' ? 'vs' : `${s.match.homeScore}:${s.match.awayScore}`} {s.match.away.shortName}
            </div>
            <div className="souvenir-bottom">
              <span>{formatKickoff(s.match.kickoffAt)}</span>
              <strong>{s.points} pkt · {s.correctPredictions}/{s.totalPredictions} trafione</strong>
            </div>
          </Link>
        ))}
      </div>

      <h2>Historia punktów</h2>
      <ul className="history">
        {profile.recentTransactions.map((t) => (
          <li key={t.id}>
            <span>{t.reason}</span>
            <strong>+{t.xp} XP</strong>
          </li>
        ))}
        {profile.recentTransactions.length === 0 && <li className="muted">Brak punktów — czas to zmienić!</li>}
      </ul>

      <button className="ghost" onClick={logout}>Wyloguj</button>
    </>
  )
}

function Stat({ value, label, hint }: { value: number | string; label: string; hint?: string }) {
  return (
    <div className="stat" title={hint}>
      <strong>{value}</strong>
      <span>{label}</span>
      {hint && <small>{hint}</small>}
    </div>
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
    <details className="card">
      <summary>Uzupełnij profil, żeby zobaczyć porównania</summary>
      <form onSubmit={submit} className="profile-form">
        <input inputMode="numeric" placeholder="Rok urodzenia" value={birthYear} onChange={(e) => setBirthYear(e.target.value)} />
        <input placeholder="Miasto" value={city} onChange={(e) => setCity(e.target.value)} />
        <button type="submit">Zapisz</button>
        {msg && <span className="small">{msg}</span>}
      </form>
    </details>
  )
}
