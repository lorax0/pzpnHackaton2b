import { useState, type FormEvent } from 'react'
import { put } from '../../api/client'
import { useBranding } from '../../hooks/useBranding'
import { brandInitials, DEFAULT_BRANDING, type Branding } from '../../lib/branding'
import { Button, Field, Input, Msg, SectionTitle } from '../../components/ui'
import { cardClass } from '../../lib/ui'

const presets: { label: string; b: Branding }[] = [
  { label: 'Kadra (domyślny)', b: DEFAULT_BRANDING },
  { label: 'Klub żużlowy', b: { appName: 'Karta Kibica Speedway', logoEmoji: '🏍️', primaryColor: '#ff6b00', accentColor: '#ffd23f', hashtag: '#NaTorze', sponsor: null } },
  { label: 'Siatkówka', b: { appName: 'Karta Kibica Volley', logoEmoji: '🏐', primaryColor: '#1f6feb', accentColor: '#f5c542', hashtag: '#BlokAs', sponsor: null } },
  { label: 'Koszykówka', b: { appName: 'Karta Kibica Basket', logoEmoji: '🏀', primaryColor: '#7c3aed', accentColor: '#22d3ee', hashtag: '#ZaTrzy', sponsor: null } },
]

/** White-label: jedna instancja aplikacji pod markę klubu, ligi albo kadry. */
export function BrandingAdmin() {
  const { branding, setBranding } = useBranding()
  const [form, setForm] = useState<Branding>(branding)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const set = <K extends keyof Branding>(k: K, v: Branding[K]) => setForm({ ...form, [k]: v })

  async function save(e: FormEvent) {
    e.preventDefault()
    setMsg(null)
    try {
      setBranding(await put<Branding>('/admin/branding', { ...form, sponsor: form.sponsor || null }))
      setMsg({ ok: true, text: 'Zapisano — kibice zobaczą nową markę w ciągu minuty.' })
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message })
    }
  }

  return (
    <section>
      <SectionTitle>Marka aplikacji (white-label)</SectionTitle>
      <form className={cardClass} onSubmit={save} aria-label="Marka aplikacji">
        <div className="flex flex-wrap gap-1.5">
          {presets.map((p) => (
            <Button key={p.label} variant="ghost" size="sm" className="border-line bg-surface" onClick={() => setForm({ ...p.b, sponsor: form.sponsor })}>{p.label}</Button>
          ))}
        </div>

        {/* podgląd na żywo — kolory z formularza, nie z bieżącej marki */}
        <div className="flex flex-wrap items-center gap-2.5 rounded-lg border-t-3 bg-surface-2 px-3.5 py-3" style={{ borderTopColor: form.primaryColor }}>
          <span className="flex items-center gap-2 font-bold">
            <span className="grid size-[30px] place-items-center rounded-lg text-[0.74rem] font-extrabold text-white" style={{ background: form.primaryColor }}>{brandInitials(form.appName)}</span>
            {form.appName}
          </span>
          <span className="rounded-full px-2.5 py-0.5 text-[0.8rem] font-bold text-[#111]" style={{ background: form.accentColor }}>120 XP</span>
          <span className="rounded-lg px-3.5 py-1.5 text-[0.85rem] font-semibold text-white" style={{ background: form.primaryColor }}>Typuj</span>
          <span className="text-[0.84rem] text-muted">{form.hashtag}{form.sponsor ? ` · partner: ${form.sponsor}` : ''}</span>
        </div>

        <div className="flex gap-2">
          <Field label="Logo" className="max-w-20">
            <Input value={form.logoEmoji} onChange={(e) => set('logoEmoji', e.target.value)} aria-label="Logo (emoji)" className="text-center text-[1.3rem]" />
          </Field>
          <Field label="Nazwa aplikacji">
            <Input value={form.appName} onChange={(e) => set('appName', e.target.value)} maxLength={30} aria-label="Nazwa aplikacji" />
          </Field>
        </div>
        <div className="flex gap-2">
          <ColorField label="Kolor główny" value={form.primaryColor} onChange={(v) => set('primaryColor', v)} />
          <ColorField label="Akcent" value={form.accentColor} onChange={(v) => set('accentColor', v)} />
        </div>
        <div className="flex gap-2">
          <Field label="Hashtag (klipy)">
            <Input value={form.hashtag} onChange={(e) => set('hashtag', e.target.value)} maxLength={25} aria-label="Hashtag (klipy)" placeholder="#Hashtag" />
          </Field>
          <Field label="Sponsor">
            <Input value={form.sponsor ?? ''} onChange={(e) => set('sponsor', e.target.value)} maxLength={40} aria-label="Sponsor" placeholder="opcjonalnie" />
          </Field>
        </div>
        <Button variant="primary" type="submit">Zapisz markę</Button>
        {msg && <Msg ok={msg.ok}>{msg.text}</Msg>}
      </form>
    </section>
  )
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <Field label={label}>
      <span className="flex min-h-11 items-center gap-2.5 rounded-lg border border-line-strong bg-surface px-2">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-7 w-10 cursor-pointer border-0 bg-transparent p-0" />
        <code className="font-mono text-[0.85rem] text-ink-2 uppercase">{value}</code>
      </span>
    </Field>
  )
}
