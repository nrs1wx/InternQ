import { useEffect, useState, type ReactNode } from "react"
import { Link } from "react-router-dom"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { X, ArrowRight, BriefcaseBusiness, Check, MapPin } from "lucide-react"
import { useApp } from "./api"
import type { Job } from "./types"

export function initials(name: string) { return name.split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join("").toUpperCase() }
export function Avatar({ name, size = "md", tone = 0 }: { name: string; size?: string; tone?: number }) {
  return <span className={`avatar avatar-${size} tone-${tone % 6}`} aria-label={name}>{initials(name)}</span>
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
export function PageHeading({ eyebrow, title, subtitle, action }: { eyebrow?: string; title: string; subtitle?: string; action?: ReactNode }) {
  return <div className="page-heading"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{action}</div>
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
export type Field = { name: string; label: string; type?: "text" | "textarea" | "number" | "date" | "datetime-local" | "select"; options?: string[]; required?: boolean; placeholder?: string; max?: number }
export function FormModal({ title, fields, initial = {}, onClose, onSubmit, submitLabel }: {
  title: string; fields: Field[]; initial?: Record<string, string>; onClose: () => void;
  onSubmit: (values: Record<string, string>) => Promise<void>; submitLabel?: string
}) {
  const { t } = useApp()
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Record<string, string>>({ defaultValues: initial })
  const [error, setError] = useState("")
  const submit = handleSubmit(async values => {
    const parsed = z.record(z.string()).safeParse(values)
    if (!parsed.success) { setError("Please check the form."); return }
    try { await onSubmit(parsed.data); onClose() } catch (e) { setError(e instanceof Error ? e.message : "Unable to save") }
  })
  return <Modal title={title} onClose={onClose}><form onSubmit={submit} className="form-stack">
    {fields.map(f => <label className="field" key={f.name}><span>{t(f.label)}{f.required && " *"}</span>
      {f.type === "textarea" ? <textarea rows={4} placeholder={f.placeholder} {...register(f.name, { required: f.required, maxLength: f.max })} /> :
      f.type === "select" ? <select {...register(f.name, { required: f.required })}>{f.options?.map(o => <option key={o} value={o}>{o}</option>)}</select> :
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
