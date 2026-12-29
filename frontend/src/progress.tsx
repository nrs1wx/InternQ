import { useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { ArrowRight, ClipboardList } from "lucide-react"
import { useApp } from "./api"
import { CompanyMark, Empty, Modal, PageHeading, Score, StatusBadge, StyledSelect } from "./ui"
import { AnalyticsContent } from "./workspace"
import { ExternalApplications } from "./community"
import { ApplicationDetail } from "./application-detail"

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
    <div className="jobs-toolbar"><StyledSelect label="Application status" value={status} onChange={setStatus} options={["All", "Applied", "Shortlisted", "Interview", "Offer", "Accepted", "Declined", "Rejected", "Withdrawn"].map(s => [s, s])}/>
      {data.actor.role === "employer" && <div className="inline-actions">
        <button className="button secondary" onClick={() => { setCompare(!compare); setPicked([]) }}>{compare ? "Cancel selection" : "Select candidates"}</button>
        {compare && <><button className="button primary" disabled={picked.length < 2} onClick={() => setShowCompare(true)}>Compare {picked.length}/3</button>
          <button className="button secondary" disabled={!picked.length || picked.some(id => data.applications.find(a => a.id === id)?.status !== "Applied")}
            onClick={() => void act("bulk_status", { applications: picked, status: "Shortlisted" }).then(() => { setCompare(false); setPicked([]) }).catch(() => {})}>Shortlist selected</button></>}
      </div>}
      <div className="segmented">{["List", "Board"].map(v => <button className={view === v ? "active" : ""} key={v} onClick={() => setView(v)}>{v}</button>)}</div></div>
    <div className={view === "Board" ? "application-board" : "narrow"}>{apps.map(a => <button className={`card application-row ${picked.includes(a.id) ? "is-selected" : ""}`} key={a.id} onClick={() => selectApp(a.id)}>
      <CompanyMark name={a.company_name}/><span><strong>{a.job_title}</strong><small>{a.company_name} · {data.actor.role === "employer" ? a.person_name : new Date(a.created_at).toLocaleDateString()}</small></span>
      <StatusBadge status={a.status}/><Score score={a.score}/><ArrowRight size={16}/></button>)}</div>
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
    {invites.map(i => <div className="card content-card" key={i.id}><div className="section-title"><h2>{i.job_title}</h2><StatusBadge status={i.status}/></div>
      <Link className="text-link" to={`/jobs/${i.job_id}`}>View internship <ArrowRight size={15}/></Link>
      {i.status === "Pending" && <div className="inline-actions">{["Accepted", "Declined"].map(status => <button className="button secondary" key={status}
        onClick={() => void act("invite_reply", { id: i.id, status }).catch(() => {})}>{status}</button>)}</div>}</div>)}
    {!invites.length && <Empty title="No invitations yet"><ClipboardList size={18}/></Empty>}</div></>
}

export function AnalyticsPage() {
  const { t } = useApp()
  return <><PageHeading eyebrow="Career workspace" title={t("Analytics")} subtitle="Insights calculated from your workspace data."/><AnalyticsContent/></>
}
