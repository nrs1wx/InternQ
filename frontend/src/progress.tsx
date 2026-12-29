import { useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { ArrowRight, ClipboardList, Mail, ChartNoAxesCombined } from "lucide-react"
import { useApp } from "./api"
import { CompanyMark, Modal, Score, StatusBadge, StyledSelect } from "./ui"
import { CareerEmpty, CareerPage } from "./career-layout"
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
  return <CareerPage title={t("Your applications")} description={t("Track each application from submission to decision.")} icon={ClipboardList}>
    {(data.applications.length > 0 || status !== "All") && <div className="jobs-toolbar"><StyledSelect label={t("Application status")} value={status} onChange={setStatus} options={["All", "Applied", "Shortlisted", "Interview", "Offer", "Accepted", "Declined", "Rejected", "Withdrawn"].map(s => [s, t(s)])}/>
      {data.actor.role === "employer" && <div className="inline-actions">
        <button className="button secondary" onClick={() => { setCompare(!compare); setPicked([]) }}>{compare ? "Cancel selection" : "Select candidates"}</button>
        {compare && <><button className="button primary" disabled={picked.length < 2} onClick={() => setShowCompare(true)}>Compare {picked.length}/3</button>
          <button className="button secondary" disabled={!picked.length || picked.some(id => data.applications.find(a => a.id === id)?.status !== "Applied")}
            onClick={() => void act("bulk_status", { applications: picked, status: "Shortlisted" }).then(() => { setCompare(false); setPicked([]) }).catch(() => {})}>Shortlist selected</button></>}
      </div>}
      <div className="segmented">{["List", "Board"].map(v => <button className={view === v ? "active" : ""} key={v} onClick={() => setView(v)}>{t(v)}</button>)}</div></div>}
    <div className={view === "Board" ? "application-board" : "career-list"}>{apps.map(a => <button className={`card application-row ${picked.includes(a.id) ? "is-selected" : ""}`} key={a.id} onClick={() => selectApp(a.id)}>
      <CompanyMark name={a.company_name}/><span><strong>{a.job_title}</strong><small>{a.company_name} · {data.actor.role === "employer" ? a.person_name : new Date(a.created_at).toLocaleDateString()}</small></span>
      <StatusBadge status={a.status}/><Score score={a.score}/><ArrowRight size={16}/></button>)}</div>
    {!apps.length && <CareerEmpty icon={ClipboardList} title={t(data.applications.length ? "No matching applications" : "No applications yet")}
      description={t(data.applications.length ? "Try another status filter." : "Your applications and their progress will appear here.")}>
      {data.applications.length ? <button className="button secondary" onClick={() => setStatus("All")}>{t("Reset filters")}</button> :
        <Link to="/jobs" className="button primary">{t("Explore internships")} <ArrowRight size={16}/></Link>}
    </CareerEmpty>}
    {app && <ApplicationDetail app={app} onClose={() => setSelected("")}/>}
    {showCompare && <Modal title="Compare candidates" wide onClose={() => setShowCompare(false)}><div className="apply-content">
      {data.applications.filter(a => picked.includes(a.id)).map(a => <div className="list-entry" key={a.id}><div><strong>{a.person_name}</strong><p>{a.job_title} · {a.status}</p></div><Score score={a.current_score}/></div>)}
    </div></Modal>}
    {data.actor.role === "student" && <ExternalApplications/>}
  </CareerPage>
}

export function InvitationsPage() {
  const { data, act, t } = useApp()
  const invites = data.invitations.filter(i => i.person_id === data.actor.id)
  return <CareerPage title={t("Invitations")} description={t("Review invitations from employers.")} icon={Mail}><div className="career-list">
    {invites.map(i => <div className="card content-card" key={i.id}><div className="section-title"><h2>{i.job_title}</h2><StatusBadge status={i.status}/></div>
      <Link className="text-link" to={`/jobs/${i.job_id}`}>View internship <ArrowRight size={15}/></Link>
      {i.status === "Pending" && <div className="inline-actions">{["Accepted", "Declined"].map(status => <button className="button secondary" key={status}
        onClick={() => void act("invite_reply", { id: i.id, status }).catch(() => {})}>{status}</button>)}</div>}</div>)}
    {!invites.length && <CareerEmpty icon={Mail} title={t("No invitations yet")} description={t("Employer invitations will appear here when you receive them.")}>
      <Link className="button primary" to="/jobs">{t("Explore internships")} <ArrowRight size={16}/></Link></CareerEmpty>}</div></CareerPage>
}

export function AnalyticsPage() {
  const { t } = useApp()
  return <CareerPage title={t("Analytics")} description={t("Insights calculated from your workspace data.")} icon={ChartNoAxesCombined}>
    <div className="analytics-dashboard"><AnalyticsContent/></div>
  </CareerPage>
}
