import { useState } from "react"
import { Pencil } from "lucide-react"
import { useApp } from "./api"
import { CompanyMark, FormModal, Modal, Score, StatusBadge } from "./ui"
import type { Application } from "./types"

const next: Record<string, string[]> = {
  Applied: ["Shortlisted", "Interview", "Rejected", "Withdrawn"],
  Shortlisted: ["Interview", "Rejected", "Withdrawn"], Interview: ["Offer", "Rejected", "Withdrawn"],
  Offer: ["Accepted", "Declined"]
}
function choices(status: string, role: string) {
  return (next[status] || []).filter(s => role === "student" ? ["Withdrawn", "Accepted", "Declined"].includes(s) : !["Withdrawn", "Accepted", "Declined"].includes(s))
}

export function ApplicationDetail({ app, onClose }: { app: Application; onClose: () => void }) {
  const { data, act, t } = useApp()
  const [target, setTarget] = useState("")
  const [notes, setNotes] = useState(false)
  const options = choices(app.status, data.actor.role)
  async function update(detail: Record<string, string> = {}) {
    await act("status", { application: app.id, status: target, detail }); setTarget("")
  }
  return <Modal title="Application details" onClose={onClose} wide><div className="apply-content">
    <div className="apply-job"><CompanyMark name={app.company_name}/><div><h3>{app.job_title}</h3><p>{app.company_name} · {app.person_name}</p></div></div>
    <div className="inline-actions"><StatusBadge status={app.status}/><Score score={app.score}/><span className="muted">at application</span></div>
    {app.letter && <div><h3>{t("Cover letter")}</h3><p className="preserve">{app.letter}</p></div>}
    <h3>Timeline</h3><div className="timeline">{app.history.map((h, i) => <div key={i}><i/><span><strong>{h.status}</strong><small>{new Date(h.at).toLocaleDateString()}</small></span></div>)}</div>
    {options.length > 0 && <div className="inline-actions">{options.map(s => <button className="button secondary" key={s} onClick={() => {
      if (s === "Interview" || s === "Rejected") setTarget(s); else void act("status", { application: app.id, status: s }).catch(() => {})
    }}>{s}</button>)}</div>}
    {data.actor.role === "employer" && <button className="button secondary align-start" onClick={() => setNotes(true)}><Pencil size={15}/> Candidate notes</button>}
    {target && <FormModal title={target} fields={target === "Interview" ? [{ name: "date", label: "Interview date", type: "date", required: true }, { name: "location", label: "Location or link" }] :
      [{ name: "reason", label: "Reason", type: "select", options: ["Missing required skill", "Position filled", "Experience level", "Other"], required: true }]}
      onClose={() => setTarget("")} onSubmit={update}/>}
    {notes && <FormModal title="Candidate notes" initial={{ notes: app.notes, rating: String(app.rating || "") }} fields={[
      { name: "notes", label: "Notes", type: "textarea" }, { name: "rating", label: "Rating", type: "select", options: ["", "1", "2", "3", "4", "5"] }]}
      onClose={() => setNotes(false)} onSubmit={async v => { await act("application_notes", { application: app.id, ...v }) }}/>}
  </div></Modal>
}

