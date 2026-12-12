import { useState } from 'react'
import { questionsApi } from '../../api/endpoints'
import type { AdminQuestion, QuestionAudience } from '../../api/types'
import { usePolling } from '../../hooks/usePolling'
import { mmss, secondsLeft, useNow } from '../../hooks/useNow'
import { Button, Card, CardTitle, Field, Input, Muted, Pill, Select, Textarea } from '../../components/ui'
import { cn } from '../../lib/cn'
import { CircleHelp, Clock, Megaphone, Star } from 'lucide-react'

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
    <Card>
      <CardTitle icon={CircleHelp}>Pytania specjalne</CardTitle>
      {canCreate && (
        <>
          <div className="flex flex-wrap gap-1.5">
            {TEMPLATES.map((t) => (
              <Button size="sm"
                key={t.text}
                className="min-h-[30px] text-[0.76rem]"
                onClick={() => {
                  setText(t.text)
                  setOptions(t.options.join('\n'))
                  setAudience(t.audience)
                  setPoints(t.points)
                  setSponsor(t.sponsor ?? '')
                }}
              >
                {t.text}
              </Button>
            ))}
          </div>
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Treść pytania" maxLength={140} />
          <Textarea value={options} onChange={(e) => setOptions(e.target.value)} placeholder={'Odpowiedzi (2–4), każda w nowej linii'} rows={4} />
          <div className="flex gap-2">
            <Select value={audience} onChange={(e) => setAudience(e.target.value as QuestionAudience)}>
              <option value="All">Wszyscy zameldowani</option>
              <option value="Stadium">Tylko stadion</option>
            </Select>
            <Input value={sponsor} onChange={(e) => setSponsor(e.target.value)} placeholder="Sponsor (opcjonalnie)" maxLength={40} />
          </div>
          <div className="flex gap-2">
            <Field label="Punkty"><Input type="number" min={10} max={500} value={points} onChange={(e) => setPoints(Number(e.target.value))} /></Field>
            <Field label="Czas (minuty)"><Input type="number" min={1} max={30} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} /></Field>
          </div>
          <Button variant="primary" icon={Megaphone} onClick={create}>Opublikuj pytanie</Button>
        </>
      )}
      {msg && <Muted>{msg}</Muted>}

      {data?.map((q) => {
        const left = secondsLeft(q.closesAt, now)
        const open = q.state === 'Open' && left > 0
        return (
          <div key={q.id} className="flex flex-col gap-1.5 border-t border-line pt-3">
            <div className="flex flex-wrap gap-1.5">
              {q.audience === 'Stadium' && <Pill tone="brand">Stadion</Pill>}
              {q.sponsor && <Pill tone="accent" icon={Star}>{q.sponsor}</Pill>}
              <Pill>{q.points} pkt</Pill>
              <Pill tone={open ? 'accent' : 'neutral'} icon={open ? Clock : undefined}>{open ? `${mmss(left)}` : q.state === 'Resolved' ? `${q.winners}/${q.totalAnswers} trafiło` : 'Zamknięte'}</Pill>
            </div>
            <strong className="font-semibold">{q.text}</strong>
            <ul className="grid gap-1">
              {q.options.map((o, i) => (
                <li key={i} className={cn('grid grid-cols-[1fr_auto_auto] items-center gap-2 rounded-lg bg-surface-2 px-2.5 py-1.5 text-[0.9rem]', q.correctOption === i && 'bg-ok-soft shadow-[inset_0_0_0_1px_var(--color-ok)]')}>
                  <span>{o}</span>
                  <span className="text-muted">{q.counts[i]} głos.</span>
                  {q.state !== 'Resolved' && (
                    <Button size="sm" onClick={() => run(async () => replace(await questionsApi.resolve(q.id, i)))}>
                      Poprawna
                    </Button>
                  )}
                </li>
              ))}
            </ul>
            {open && (
              <Button variant="ghost" size="sm" onClick={() => run(async () => replace(await questionsApi.close(q.id)))}>
                Zamknij głosowanie teraz
              </Button>
            )}
          </div>
        )
      })}
    </Card>
  )
}
