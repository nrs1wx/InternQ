import { useContext, useEffect, useRef, useState, type ReactNode } from "react"
import { Link } from "react-router-dom"
import { useForm, Controller } from "react-hook-form"
import { z } from "zod"
import { X, ArrowRight, BriefcaseBusiness, Check, MapPin, ChevronDown } from "lucide-react"
import { AppContext, useApp } from "./api"
import type { Job } from "./types"

export function initials(name: string) { return name.split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join("").toUpperCase() }
export function Avatar({ name, size = "md", tone = 0, photo }: { name: string; size?: string; tone?: number; photo?: string }) {
  const app = useContext(AppContext)
  const source = photo ?? (app?.data.actor.name === name ? app.data.actor.links.avatar : app?.data.people.find(p => p.name === name)?.photo)
  const [failed, setFailed] = useState<string | undefined>()
  return <span className={`avatar avatar-${size} tone-${tone % 6}`} aria-label={name}>
    {source && failed !== source ? <img src={source} alt="" onError={() => setFailed(source)}/> : initials(name)}
  </span>
}
export function CompanyMark({ name, size = "md" }: { name: string; size?: string }) {
  const tone = [...name].reduce((sum, c) => sum + c.charCodeAt(0), 0) % 6
  return <span className={`company-mark mark-${size} tone-${tone}`} aria-label={name}>{initials(name)}</span>
}
export function Score({ score, compact = false }: { score?: number | null; compact?: boolean }) {
  const { t } = useApp()
  const level = score == null ? "unknown" : score >= 75 ? "high" : score >= 40 ? "partial" : "low"
  return <span className={`score score-${level} ${compact ? "score-compact" : ""}`} title={t("Match score")}>
    <span className="score-dot" />{score == null ? "—" : score + "%"}
  </span>
}
export function Empty({ title, children }: { title?: string; children?: ReactNode }) {
  const { t } = useApp()
  return <div className="empty"><span className="empty-icon"><BriefcaseBusiness size={22} /></span><h3>{title || t("No items yet")}</h3>{children}</div>
}
export function PageHeading({ title, action }: { eyebrow?: string; title: string; subtitle?: string; action?: ReactNode }) {
  return <div className="page-heading"><h1>{title}</h1>{action}</div>
}
export function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") onClose() }
    document.addEventListener("keydown", key)
    return () => document.removeEventListener("keydown", key)
  }, [onClose])
  return <div className="modal-backdrop" onMouseDown={onClose}><section className={`modal ${wide ? "modal-wide" : ""}`} role="dialog" aria-modal="true" aria-label={title} onMouseDown={e => e.stopPropagation()}>
    <div className="modal-head"><h2>{title}</h2><button className="icon-button" aria-label="Close" onClick={onClose}><X size={19} /></button></div>{children}
  </section></div>
}
export type Field = { name: string; label: string; type?: "text" | "textarea" | "number" | "date" | "time" | "datetime-local" | "select"; options?: string[]; optionLabels?: string[]; required?: boolean; placeholder?: string; max?: number }
export function FormModal({ title, fields, initial = {}, onClose, onSubmit, submitLabel }: {
  title: string; fields: Field[]; initial?: Record<string, string>; onClose: () => void;
  onSubmit: (values: Record<string, string>) => Promise<void>; submitLabel?: string
}) {
  const { t } = useApp()
  const { register, control, handleSubmit, formState: { errors, isSubmitting } } = useForm<Record<string, string>>({
    defaultValues: { ...Object.fromEntries(fields.filter(f => f.type === "select").map(f => [f.name, f.options?.[0] || ""])), ...initial }
  })
  const [error, setError] = useState("")
  const submit = handleSubmit(async values => {
    const parsed = z.record(z.string()).safeParse(values)
    if (!parsed.success) { setError("Please check the form."); return }
    try { await onSubmit(parsed.data); onClose() } catch (e) { setError(e instanceof Error ? e.message : "Unable to save") }
  })
  return <Modal title={title} onClose={onClose}><form onSubmit={submit} className="form-stack">
    {fields.map(f => <label className="field" key={f.name}><span>{t(f.label)}{f.required && " *"}</span>
      {f.type === "textarea" ? <textarea rows={4} placeholder={f.placeholder} {...register(f.name, { required: f.required, maxLength: f.max })} /> :
      f.type === "select" ? <Controller name={f.name} control={control} rules={{ required: f.required }}
        render={({ field }) => <StyledSelect label={t(f.label)} value={field.value || ""} onChange={field.onChange}
          options={(f.options || []).map((o, i) => [o, t(f.optionLabels?.[i] || o)])}/>}/> :
      <input type={f.type || "text"} placeholder={f.placeholder} min={f.type === "number" ? 0 : undefined} {...register(f.name, { required: f.required, maxLength: f.max })} />}
      {errors[f.name] && <small className="form-error">Please enter a valid value.</small>}</label>)}
    {error && <div className="form-error" role="alert">{error}</div>}
    <div className="modal-actions"><button type="button" className="button secondary" onClick={onClose}>{t("Cancel")}</button>
      <button className="button primary" disabled={isSubmitting}>{submitLabel || t("Save")}</button></div>
  </form></Modal>
}
export function JobMini({ job }: { job: Job }) {
  return <Link className="job-mini" to={`/jobs/${job.id}`}>
    <CompanyMark name={job.company_name} size="sm" />
    <div className="job-mini-info"><strong>{job.title}</strong><span>{job.company_name}</span>
      <small><MapPin size={12} /> {job.city}</small></div>
    <Score score={job.match?.score} compact />
  </Link>
}
export function SectionTitle({ title, to, label }: { title: string; to?: string; label?: string }) {
  const { t } = useApp()
  return <div className="section-title"><h2>{title}</h2>{to && <Link className="text-link" to={to}>{label || t("View all")} <ArrowRight size={14} /></Link>}</div>
}
export function Tag({ children, checked = false }: { children: ReactNode; checked?: boolean }) {
  return <span className={`tag ${checked ? "tag-checked" : ""}`}>{checked && <Check size={12} />}{children}</span>
}

export function relativeTime(date: string) {
  const seconds = Math.round((new Date(date).getTime() - Date.now()) / 1000)
  if (!Number.isFinite(seconds)) return ""
  const units: [Intl.RelativeTimeFormatUnit, number][] = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60], ["second", 1]]
  const [unit, divisor] = units.find(([, n]) => Math.abs(seconds) >= n) || units[units.length - 1]
  const locale = localStorage.getItem("internq-lang") || document.documentElement.lang || "en"
  return new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "short" }).format(Math.round(seconds / divisor), unit)
}

export function StyledSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: [string, string][] }) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    const dismiss = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener("pointerdown", dismiss)
    return () => document.removeEventListener("pointerdown", dismiss)
  }, [open])
  function show() { setActive(Math.max(0, options.findIndex(([v]) => v === value))); setOpen(true) }
  function choose(index: number) { onChange(options[index][0]); setOpen(false); trigger.current?.focus() }
  return <div className="styled-select" ref={root} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}>
    <button ref={trigger} type="button" className="select-trigger" aria-label={label} aria-haspopup="listbox" aria-expanded={open}
      onClick={() => open ? setOpen(false) : show()} onKeyDown={e => {
        if (e.key === "Escape") setOpen(false)
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault()
          if (!open) show()
          else setActive(i => (i + (e.key === "ArrowDown" ? 1 : -1) + options.length) % options.length)
        }
        if (open && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); choose(active) }
      }}>
      <span>{options.find(([v]) => v === value)?.[1] || label}</span><ChevronDown size={15}/>
    </button>
    {open && <div className="select-options" role="listbox" aria-label={label}>
      {options.map(([v, text], i) => <button key={v} type="button" role="option" aria-selected={v === value} tabIndex={-1}
        className={i === active ? "active-option" : ""} onMouseEnter={() => setActive(i)} onClick={() => choose(i)}>{text}{v === value && <Check size={14}/>}</button>)}
    </div>}
  </div>
}

export function StatusBadge({ status }: { status: string }) {
  const tone = ["Accepted", "Offer", "published", "Suitable", "Verified"].includes(status) ? "success" :
    ["Rejected", "Declined", "Withdrawn", "closed", "Not suitable"].includes(status) ? "danger" :
    ["Pending", "Interview", "Shortlisted", "Applied"].includes(status) ? "warning" : "neutral"
  return <span className={`status-badge status-${tone}`}>{status}</span>
}
