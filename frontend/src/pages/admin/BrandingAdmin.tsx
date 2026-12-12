import { useState, type FormEvent } from 'react'
import { put } from '../../api/client'
import { useBranding } from '../../hooks/useBranding'
import { brandInitials, DEFAULT_BRANDING, type Branding } from '../../lib/branding'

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
      <h2>Marka aplikacji (white-label)</h2>
      <form className="card form branding-form" onSubmit={save}>
        <div className="row wrap">
          {presets.map((p) => (
            <button key={p.label} type="button" className="ghost small" onClick={() => setForm({ ...p.b, sponsor: form.sponsor })}>{p.label}</button>
          ))}
        </div>
        <div className="brand-preview" style={{ ['--p' as string]: form.primaryColor, ['--a' as string]: form.accentColor }}>
          <span className="brand"><span className="brand-mark" style={{ background: form.primaryColor }}>{brandInitials(form.appName)}</span>{form.appName}</span>
          <span className="pill-a">120 XP</span>
          <button type="button" className="btn-p">Typuj</button>
          <span className="muted small">{form.hashtag}{form.sponsor ? ` · partner: ${form.sponsor}` : ''}</span>
        </div>
        <div className="row">
          <input value={form.logoEmoji} onChange={(e) => set('logoEmoji', e.target.value)} aria-label="Logo (emoji)" className="emoji-input" />
          <input value={form.appName} onChange={(e) => set('appName', e.target.value)} maxLength={30} aria-label="Nazwa aplikacji" />
        </div>
        <div className="row">
          <label className="color">Kolor główny <input type="color" value={form.primaryColor} onChange={(e) => set('primaryColor', e.target.value)} /></label>
          <label className="color">Akcent <input type="color" value={form.accentColor} onChange={(e) => set('accentColor', e.target.value)} /></label>
        </div>
        <div className="row">
          <input value={form.hashtag} onChange={(e) => set('hashtag', e.target.value)} maxLength={25} aria-label="Hashtag (klipy)" placeholder="#Hashtag" />
          <input value={form.sponsor ?? ''} onChange={(e) => set('sponsor', e.target.value)} maxLength={40} aria-label="Sponsor" placeholder="Sponsor (opcjonalnie)" />
        </div>
        <button className="primary" type="submit">Zapisz markę</button>
        {msg && <p className={msg.ok ? 'success' : 'error'}>{msg.text}</p>}
      </form>
    </section>
  )
}
