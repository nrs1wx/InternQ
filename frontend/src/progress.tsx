import { useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { ArrowRight, ClipboardList, Pencil } from "lucide-react"
import { useApp } from "./api"
import { CompanyMark, Empty, FormModal, Modal, PageHeading, Score } from "./ui"
import { AnalyticsContent } from "./workspace"
import { ExternalApplications } from "./community"
import type { Application } from "./types"

const next: Record<string, string[]> = {
  Applied: ["Shortlisted", "Interview", "Rejected", "Withdrawn"],
  Shortlisted: ["Interview", "Rejected", "Withdrawn"], Interview: ["Offer", "Rejected", "Withdrawn"],
  Offer: ["Accepted", "Declined"]
}
function choices(status: string, role: string) {
  return (next[status] || []).filter(s => role === "student" ? ["Withdrawn", "Accepted", "Declined"].includes(s) : !["Withdrawn", "Accepted", "Declined"].includes(s))
}

function ApplicationDetail({ app, onClose }: { app: Application; onClose: () => void }) {
  const { data, act, t } = useApp()
  const [target, setTarget] = useState("")
  const [notes, setNotes] = useState(false)
  const options = choices(app.status, data.actor.role)
  async function update(detail: Record<string, string> = {}) {
    await act("status", { application: app.id, status: target, detail }); setTarget("")
  }
  return <Modal title="Application details" onClose={onClose} wide><div className="apply-content">
    <div className="apply-job"><CompanyMark name={app.company_name}/><div><h3>{app.job_title}</h3><p>{app.company_name} · {app.person_name}</p></div></div>
    <div className="inline-actions"><span className="tag">{app.status}</span><Score score={app.score}/><span className="muted">at application</span></div>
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

export function ApplicationsPage() {
  const { data, t, act } = useApp()
  const [params] = useSearchParams()
  const [compare, setCompare] = useState(false)
  const [picked, setPicked] = useState<string[]>([])
  const [showCompare, setShowCompare] = useState(false)
  const [selected, setSelected] = useState("")
  const [status, setStatus] = useState("All")
  const [view, setView] = useState("List")
  const apps = data.applications.filter(a => (status === "All" || a.status === status) && (!params.get("job") || a.job_id === params.get("job")))
  function selectApp(id: string) {
    if (compare) { setPicked(current => current.includes(id) ? current.filter(x => x !== id) : current.length < 3 ? [...current, id] : current); return }
    setSelected(id)
    const app = apps.find(a => a.id === id)
    if (data.actor.role === "employer" && app && !app.viewed) void act("view_application", { application: id }).catch(() => {})
  }
  const app = data.applications.find(a => a.id === selected)
  return <><PageHeading eyebrow="Career workspace" title={t("Your applications")} subtitle="Track each application from submission to decision."/>
    <div className="jobs-toolbar"><select value={status} onChange={e => setStatus(e.target.value)}>{["All", "Applied", "Shortlisted", "Interview", "Offer", "Accepted", "Declined", "Rejected", "Withdrawn"].map(s => <option key={s}>{s}</option>)}</select>
      {data.actor.role === "employer" && <div className="inline-actions">
        <button className="button secondary" onClick={() => { setCompare(!compare); setPicked([]) }}>{compare ? "Cancel selection" : "Select candidates"}</button>
        {compare && <><button className="button primary" disabled={picked.length < 2} onClick={() => setShowCompare(true)}>Compare {picked.length}/3</button>
          <button className="button secondary" disabled={!picked.length || picked.some(id => data.applications.find(a => a.id === id)?.status !== "Applied")}
            onClick={() => void act("bulk_status", { applications: picked, status: "Shortlisted" }).then(() => { setCompare(false); setPicked([]) }).catch(() => {})}>Shortlist selected</button></>}
      </div>}
      <div className="segmented">{["List", "Board"].map(v => <button className={view === v ? "active" : ""} key={v} onClick={() => setView(v)}>{v}</button>)}</div></div>
    <div className={view === "Board" ? "application-board" : "narrow"}>{apps.map(a => <button className={`card application-row ${picked.includes(a.id) ? "is-selected" : ""}`} key={a.id} onClick={() => selectApp(a.id)}>
      <CompanyMark name={a.company_name}/><span><strong>{a.job_title}</strong><small>{a.company_name} · {data.actor.role === "employer" ? a.person_name : new Date(a.created_at).toLocaleDateString()}</small></span>
      <span className="tag">{a.status}</span><Score score={a.score}/><ArrowRight size={16}/></button>)}</div>
    {!apps.length && <Empty title="No applications yet"><Link to="/jobs" className="button primary">Explore internships</Link></Empty>}
    {app && <ApplicationDetail app={app} onClose={() => setSelected("")}/>}
    {showCompare && <Modal title="Compare candidates" wide onClose={() => setShowCompare(false)}><div className="apply-content">
      {data.applications.filter(a => picked.includes(a.id)).map(a => <div className="list-entry" key={a.id}><div><strong>{a.person_name}</strong><p>{a.job_title} · {a.status}</p></div><Score score={a.current_score}/></div>)}
    </div></Modal>}
    {data.actor.role === "student" && <ExternalApplications/>}
  </>
}

export function InvitationsPage() {
  const { data, act, t } = useApp()
  const invites = data.invitations.filter(i => i.person_id === data.actor.id)
  return <><PageHeading title={t("Invitations")} eyebrow="Career workspace"/><div className="narrow">
    {invites.map(i => <div className="card content-card" key={i.id}><div className="section-title"><h2>{i.job_title}</h2><span className="tag">{i.status}</span></div>
      <Link className="text-link" to={`/jobs/${i.job_id}`}>View internship <ArrowRight size={15}/></Link>
      {i.status === "Pending" && <div className="inline-actions">{["Accepted", "Declined"].map(status => <button className="button secondary" key={status}
        onClick={() => void act("invite_reply", { id: i.id, status }).catch(() => {})}>{status}</button>)}</div>}</div>)}
    {!invites.length && <Empty title="No invitations yet"><ClipboardList size={18}/></Empty>}</div></>
}

export function AnalyticsPage() {
  const { t } = useApp()
  return <><PageHeading eyebrow="Career workspace" title={t("Analytics")} subtitle="Insights calculated from your workspace data."/><AnalyticsContent/></>
}
