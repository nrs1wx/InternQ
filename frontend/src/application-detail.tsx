import { useState } from "react"
import { ExternalLink, Mail, Pencil } from "lucide-react"
import { Link, useNavigate } from "react-router-dom"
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
  const navigate = useNavigate()
  const [message, setMessage] = useState(false)
  const [target, setTarget] = useState("")
  const [notes, setNotes] = useState(false)
  const options = choices(app.status, data.actor.role)
  async function update(detail: Record<string, string> = {}) {
    await act("status", { application: app.id, status: target, detail }); setTarget("")
  }
  return <Modal title="Application details" onClose={onClose} wide><div className="apply-content">
    <div className="apply-job"><CompanyMark name={app.company_name}/><div><h3>{app.job_title}</h3><p>{app.company_name} · <Link to={`/in/${app.person_id}`}>{app.person_name}</Link>{app.person_city ? ` · ${app.person_city}` : ""}</p></div></div>
    <div className="inline-actions"><StatusBadge status={app.status}/><Score score={app.score}/><span className="muted">at application</span></div>
    {app.letter && <div><h3>{t("Cover letter")}</h3><p className="preserve">{app.letter}</p></div>}
    {data.actor.role === "employer" && <div className="candidate-detail-actions">{app.resume_id && <a className="button secondary" href={`/api/v1/resumes/${app.person_id}/pdf?resume=${app.resume_id}`} target="_blank" rel="noreferrer"><ExternalLink size={15}/>{t("Download resume PDF")}</a>}<button className="button primary" onClick={() => setMessage(true)}><Mail size={15}/>{t("Write to candidate")}</button></div>}
    {app.answers && Object.keys(app.answers).length > 0 && <section><h3>{t("Answers to your questions")}</h3><div className="candidate-answers">{Object.entries(app.answers).map(([question, answer]) => <div key={question}><strong>{question}</strong><p className="preserve">{answer}</p></div>)}</div></section>}
    <h3>Timeline</h3><div className="timeline">{app.history.map((h, i) => <div key={i}><i/><span><strong>{h.status}</strong><small>{new Date(h.at).toLocaleDateString()}</small>{Object.entries(h.detail || {}).map(([key, value]) => <small key={key}>{t(key)}: {value}</small>)}</span></div>)}</div>
    {data.actor.role === "student" && app.status === "Interview" && <div className="candidate-detail-actions">
      <button className="button primary" onClick={() => void act("interview_response", { application: app.id, response: "Confirmed" }).catch(() => {})}>{t("Confirm interview")}</button>
      <button className="button secondary" onClick={() => setTarget("Propose a new time")}>{t("Suggest another time")}</button>
    </div>}
    {options.length > 0 && <div className="inline-actions">{options.map(s => <button className="button secondary" key={s} onClick={() => {
      if (s === "Interview" || s === "Rejected") setTarget(s); else void act("status", { application: app.id, status: s }).catch(() => {})
    }}>{s}</button>)}</div>}
    {data.actor.role === "employer" && <button className="button secondary align-start" onClick={() => setNotes(true)}><Pencil size={15}/> Candidate notes</button>}
    {target && <FormModal title={target} fields={target === "Interview" || target === "Propose a new time" ? [{ name: "date", label: "Interview date", type: "date", required: true }, { name: "time", label: "Interview time", type: "time", required: true }, { name: "location", label: "Address or online meeting link" }] :
      [{ name: "reason", label: "Reason", type: "select", options: ["Missing required skill", "Position filled", "Experience level", "Other"], required: true }]}
      onClose={() => setTarget("")} onSubmit={target === "Propose a new time" ? async v => { await act("interview_response", { application: app.id, response: "Proposed", ...v }); setTarget("") } : update}/>}
    {message && <FormModal title={t("Write to candidate")} fields={[{ name: "body", label: t("Message"), type: "textarea", required: true }]}
      onClose={() => setMessage(false)} onSubmit={async v => { const result = await act("message", { person: app.person_id, body: v.body }); setMessage(false); onClose(); const thread = (result as { id?: string } | undefined)?.id; if (thread) navigate(`/messaging/${thread}`); else navigate("/messaging") }}/>}
    {notes && <FormModal title="Candidate notes" initial={{ notes: app.notes, rating: String(app.rating || "") }} fields={[
      { name: "notes", label: "Notes", type: "textarea" }, { name: "rating", label: "Rating", type: "select", options: ["", "1", "2", "3", "4", "5"] }]}
      onClose={() => setNotes(false)} onSubmit={async v => { await act("application_notes", { application: app.id, ...v }) }}/>}
  </div></Modal>
}

