import { useState } from 'react'
import { questionsApi } from '../../api/endpoints'
import type { AdminQuestion, QuestionAudience } from '../../api/types'
import { usePolling } from '../../hooks/usePolling'
import { mmss, secondsLeft, useNow } from '../../hooks/useNow'

/** Gotowce dla realizatora — jedno kliknięcie i pytanie jest w formularzu. */
const TEMPLATES: { text: string; options: string[]; audience: QuestionAudience; points: number; sponsor?: string }[] = [
  { text: 'Kto wygra konkurs strzałów w przerwie?', options: ['Sektor A', 'Sektor B', 'Sektor C', 'Sektor D'], audience: 'Stadium', points: 100 },
  { text: 'Który sektor głośniej zaśpiewa hymn?', options: ['Północ', 'Południe', 'Wschód', 'Zachód'], audience: 'Stadium', points: 80 },
  { text: 'Ile rzutów rożnych do przerwy?', options: ['0–3', '4–6', '7+'], audience: 'All', points: 50 },
  { text: 'Czy w tym meczu padnie gol z rzutu karnego?', options: ['Tak', 'Nie'], audience: 'All', points: 40, sponsor: 'Partner Kadry' },
  { text: 'Ilu kibiców jest dziś na stadionie?', options: ['< 40 tys.', '40–50 tys.', '> 50 tys.'], audience: 'All', points: 60 },
]

export function QuestionsAdmin({ matchId, canCreate }: { matchId: number; canCreate: boolean }) {
  const { data, setData } = usePolling(() => questionsApi.adminList(matchId), 4000, [matchId])
  const now = useNow()
  const [text, setText] = useState('')
  const [options, setOptions] = useState('')
  const [audience, setAudience] = useState<QuestionAudience>('All')
  const [sponsor, setSponsor] = useState('')
  const [points, setPoints] = useState(50)
  const [minutes, setMinutes] = useState(5)
  const [msg, setMsg] = useState<string | null>(null)

  const replace = (q: AdminQuestion) => setData((data ?? []).map((x) => (x.id === q.id ? q : x)))

  async function run(fn: () => Promise<void>) {
    setMsg(null)
    try {
      await fn()
    } catch (e) {
      setMsg((e as Error).message)
    }
  }

  async function create() {
    await run(async () => {
      const q = await questionsApi.create(matchId, {
        text,
        options: options.split('\n').map((o) => o.trim()).filter(Boolean),
        audience,
        sponsor: sponsor.trim() || null,
        points,
        durationMinutes: minutes,
      })
      setData([q, ...(data ?? [])])
      setText('')
      setOptions('')
      setSponsor('')
      setMsg('Pytanie opublikowane — kibice widzą je w aplikacji, telebimie i nakładce TV.')
    })
  }

  return (
    <section className="card">
      <h3>❓ Pytania specjalne</h3>
      {canCreate && (
        <>
          <div className="chips">
            {TEMPLATES.map((t) => (
              <button
                key={t.text}
                className="small"
                onClick={() => {
                  setText(t.text)
                  setOptions(t.options.join('\n'))
                  setAudience(t.audience)
                  setPoints(t.points)
                  setSponsor(t.sponsor ?? '')
                }}
              >
                {t.audience === 'Stadium' ? '🏟️ ' : ''}{t.text}
              </button>
            ))}
          </div>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Treść pytania" maxLength={140} />
          <textarea value={options} onChange={(e) => setOptions(e.target.value)} placeholder={'Odpowiedzi (2–4), każda w nowej linii'} rows={4} />
          <div className="row">
            <select value={audience} onChange={(e) => setAudience(e.target.value as QuestionAudience)}>
              <option value="All">Wszyscy zameldowani</option>
              <option value="Stadium">🏟️ Tylko stadion</option>
            </select>
            <input value={sponsor} onChange={(e) => setSponsor(e.target.value)} placeholder="Sponsor (opcjonalnie)" maxLength={40} />
          </div>
          <div className="row">
            <label className="field">Punkty <input type="number" min={10} max={500} value={points} onChange={(e) => setPoints(Number(e.target.value))} /></label>
            <label className="field">Minuty <input type="number" min={1} max={30} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} /></label>
          </div>
          <button className="primary" onClick={create}>📣 Opublikuj pytanie</button>
        </>
      )}
      {msg && <p className="small">{msg}</p>}

      {data?.map((q) => {
        const left = secondsLeft(q.closesAt, now)
        const open = q.state === 'Open' && left > 0
        return (
          <div key={q.id} className="admin-question">
            <div className="question-meta">
              {q.audience === 'Stadium' && <span className="pill stadium">🏟️ Stadion</span>}
              {q.sponsor && <span className="pill sponsor">⭐ {q.sponsor}</span>}
              <span className="pill">{q.points} pkt</span>
              <span className="pill">{open ? `⏱ ${mmss(left)}` : q.state === 'Resolved' ? `✅ ${q.winners}/${q.totalAnswers} trafiło` : 'Zamknięte'}</span>
            </div>
            <strong>{q.text}</strong>
            <ul className="admin-options">
              {q.options.map((o, i) => (
                <li key={i} className={q.correctOption === i ? 'correct' : ''}>
                  <span>{o}</span>
                  <span className="muted">{q.counts[i]} głos.</span>
                  {q.state !== 'Resolved' && (
                    <button className="small" onClick={() => run(async () => replace(await questionsApi.resolve(q.id, i)))}>
                      ✅ Poprawna
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {open && (
              <button className="ghost small" onClick={() => run(async () => replace(await questionsApi.close(q.id)))}>
                ⏹ Zamknij głosowanie teraz
              </button>
            )}
          </div>
        )
      })}
    </section>
  )
}
