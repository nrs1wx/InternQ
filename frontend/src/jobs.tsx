import { useEffect, useMemo, useRef, useState } from "react"
import { Link, useParams, useSearchParams } from "react-router-dom"
import { Bookmark, Heart, MapPin, SlidersHorizontal, Search, Check, ArrowLeft, ArrowRight, Share2, EyeOff, X, Building2, ChevronLeft, ChevronRight, BookmarkPlus, Mail, ClipboardList, Bot } from "lucide-react"
import { useApp, sendAction } from "./api"
import { useQuery } from "@tanstack/react-query"
import { CompanyMark, Empty, FormModal, Modal, PageHeading, Score, Tag, relativeTime, StyledSelect } from "./ui"
import type { Job } from "./types"
import { ExplanationResult, type MatchExplanation, type MatchTip } from "./explanation"
import { CareerEmpty, CareerPage } from "./career-layout"

export function ApplyModal({ job, onClose }: { job: Job; onClose: () => void }) {
  const { data, act, t, toast } = useApp()
  const storageKey = `internq-draft-${data.actor.id}-${job.id}`
  const draft = useMemo(() => {
    try { return JSON.parse(localStorage.getItem(storageKey) || "{}") as { letter?: string; resume?: string; answers?: Record<string, string> } }
    catch { return {} }
  }, [storageKey])
  const [step, setStep] = useState(0)
  const [letter, setLetter] = useState(draft.letter || "")
  const [resume, setResume] = useState(draft.resume || data.actor.resumes.find(r => r.primary)?.id || "")
  const [answers, setAnswers] = useState<Record<string, string>>(draft.answers || {})
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => { localStorage.setItem(storageKey, JSON.stringify({ letter, resume, answers })) }, [storageKey, letter, resume, answers])
  async function submit() {
    setBusy(true)
    try {
      await act("apply", { job: job.id, letter, resume, answers })
      localStorage.removeItem(storageKey); toast("Application submitted"); onClose()
    } catch { setBusy(false) }
  }
  async function generate() {
    try { const result = await act("letter", { job: job.id }); setLetter(String(result.letter || "")) } catch { return }
  }
  return <Modal title={t("Apply now")} onClose={onClose} wide>
    <div className="apply-content"><div className="apply-job"><CompanyMark name={job.company_name}/><div><strong>{job.title}</strong><p>{job.company_name}</p></div></div>
      <div className="step-bar">{["Profile", "Letter", "Review"].map((s, i) => <span key={s} className={i <= step ? "done" : ""}>{i + 1}. {s}</span>)}</div>
      {step === 0 && <div className="form-stack"><h3>Information shared with the company</h3><p>{data.actor.name} · {data.actor.headline} · {data.actor.city}</p>
        <div className="tags">{data.actor.skills.map(s => <Tag key={s}>{s}</Tag>)}</div>
        <div className="field"><span>Resume</span><StyledSelect label="Resume" value={resume} onChange={setResume}
          options={[["", "Profile only"], ...data.actor.resumes.map(r => [r.id, r.title] as [string, string])]}/></div></div>}
      {step === 1 && <div className="form-stack"><label className="field"><span>{t("Cover letter")}</span><textarea rows={6} maxLength={2000} value={letter} onChange={e => setLetter(e.target.value)}/></label>
        <button className="button secondary align-start" onClick={() => void generate()}>{t("Draft letter")}</button>
        {job.questions.map(q => <label className="field" key={q}><span>{q}</span><textarea value={answers[q] || ""} onChange={e => setAnswers({ ...answers, [q]: e.target.value })}/></label>)}</div>}
      {step === 2 && <div className="form-stack"><h3>Review your application</h3><p>{data.actor.name} · {job.title}</p><Score score={job.match?.score}/>
        {letter && <p className="preserve">{letter}</p>}<label className="check-label"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)}/> I agree to share the displayed information with {job.company_name}.</label></div>}
      <div className="modal-actions"><button className="button secondary" onClick={() => step ? setStep(step - 1) : onClose()}>{step ? t("Back") : t("Cancel")}</button>
        {step < 2 ? <button className="button primary" onClick={() => setStep(step + 1)}>Continue <ArrowRight size={15}/></button> :
        <button className="button primary" disabled={!consent || busy} onClick={() => void submit()}>{t("Submit application")}</button>}</div>
    </div>
  </Modal>
}

export function JobDetail({ job }: { job: Job }) {
  const { data, act, t, toast, lang } = useApp()
  const [params, setParams] = useSearchParams()
  const [apply, setApply] = useState(() => params.get("apply") === "1" && data.actor.role === "student")
  const [explain, setExplain] = useState<MatchExplanation | null>(null)
  const [explaining, setExplaining] = useState(false)
  const viewed = useRef("")
  useEffect(() => {
    const key = data.actor.id + ":" + job.id
    if (viewed.current !== key && data.actor.role === "student") {
      viewed.current = key
      void act("view_job", { job: job.id }).catch(() => {})
    }
  }, [act, data.actor.id, data.actor.role, job.id])
  const activity = data.activity[job.id]
  const application = data.applications.find(a => a.job_id === job.id)
  async function explainMatch() {
    setExplaining(true)
    try {
      const result = await act("assistant", { job: job.id, mode: "Explain match", language: lang })
      setExplain({ summary: String(result.summary || ""), tips: Array.isArray(result.tips) ? result.tips as MatchTip[] : [],
        source: String(result.source || "Rules") })
    } catch { toast(t("Unable to load explanation")) } finally { setExplaining(false) }
  }
  async function share() {
    try { await navigator.clipboard.writeText(location.origin + "/jobs/" + job.id); toast(t("Link copied")) } catch { toast(t("Could not copy link")) }
  }
  function closeApply() {
    setApply(false)
    if (params.has("apply")) { const next = new URLSearchParams(params); next.delete("apply"); setParams(next, { replace: true }) }
  }
  const match = job.match
  const missingSkill = match?.requirements.find(r => r.type === "skill" && r.status === "missing" && typeof r.value === "string")?.value
  const skill = typeof missingSkill === "string" ? missingSkill : ""
  const simulation = useQuery({ queryKey: ["vacancy-simulation", data.actor.id, job.id, skill, data.actor.skills],
    enabled: !!skill && data.actor.role === "student",
    queryFn: async () => await sendAction("simulate", { job: job.id, skills: [skill] }) as { after: { score: number | null } } })
  return <div className="vacancy-detail-layout">
    <div className="vacancy-main">
      <article className="card vacancy-summary">
        <div className="vacancy-date">{t("Published")} {new Date(job.created_at).toLocaleDateString(lang)} · {relativeTime(job.created_at)}</div>
        <h1>{job.title}</h1>
        {job.stipend != null && <div className="vacancy-pay">{job.stipend.toLocaleString(lang)} KZT <span>{t("per month")}</span></div>}
        <div className="vacancy-facts">
          <div><span>{t("City")}</span><strong><MapPin size={15}/> {job.city}</strong></div>
          <div><span>{t("Schedule")}</span><strong>{t(job.employment)}</strong></div>
          <div><span>{t("Work format")}</span><strong>{t(job.format)}</strong></div>
          <div><span>{t("Deadline")}</span><strong>{job.deadline ? new Date(job.deadline + "T12:00:00").toLocaleDateString(lang) : t("No deadline")}</strong></div>
        </div>
        <div className="job-actions">
          {data.actor.role === "student" && (application ? <Link className="button primary" to="/applications"><Check size={16}/> {t("Applied")}</Link> :
            <button className="button primary" onClick={() => setApply(true)} disabled={job.status !== "published"}>{t("Apply now")} <ArrowRight size={16}/></button>)}
          {data.actor.role === "student" && <button className={`button secondary ${activity?.saved ? "is-selected" : ""}`} onClick={() => void act("job_activity", { job: job.id, field: "saved" }).catch(() => {})}><Bookmark size={16}/> {t("Save")}</button>}
          {data.actor.role === "student" && <button className={`icon-button bordered ${activity?.liked ? "is-selected" : ""}`} aria-label="Like internship" onClick={() => void act("job_activity", { job: job.id, field: "liked" }).catch(() => {})}><Heart size={17}/></button>}
          <button className="icon-button bordered" aria-label="Copy link" onClick={() => void share()}><Share2 size={16}/></button>
          {data.actor.role === "student" && <button className="icon-button bordered" aria-label="Hide internship" onClick={() => void act("job_activity", { job: job.id, field: "hidden" }).catch(() => {})}><EyeOff size={16}/></button>}
        </div>
      </article>
      <section className="card vacancy-description"><h2>{t("About the internship")}</h2><p>{job.description}</p>
        <h2>{t("Responsibilities")}</h2><p>{job.responsibilities}</p>
        <h2>{t("Requirements")}</h2><div className="tags">{job.requirements.map((r, i) => <Tag key={i}>{Array.isArray(r.value) ? r.value.join(", ") : r.value}{r.level && (r.type !== "skill" || ["Basic", "Intermediate", "Advanced"].includes(r.level)) ? " · " + t(r.level) : ""}</Tag>)}</div>
        <p>{job.beginner.reason}</p>
      </section>
    </div>
    <aside className="vacancy-aside">
      <section className="card vacancy-company"><CompanyMark name={job.company_name}/><div><small>{t("Company")}</small><Link to={`/companies/${job.company_id}`}>{job.company_name}</Link></div></section>
      {match && <section className="card vacancy-match">
        <div className="match-heading"><div><h2>{t("Match score")}</h2><p>{t(match.score == null ? "Unknown" : match.score >= 75 ? "High match" : match.score >= 40 ? "Partial match" : "Low match")}</p></div>
          <strong className="match-percentage">{match.score == null ? "—" : match.score + "%"}</strong></div>
        {match.score != null && <div className="match-meter"><i style={{ width: match.score + "%" }}/></div>}
        <p className="match-summary">{match.earned} {t("of")} {match.possible} {t("points")} · {t("Required")} {match.required_matched} {t("of")} {match.required}</p>
        {([["matched", "Why it fits"], ["missing", "Why it does not fit"], ["unknown", "Not verified"]] as const).map(([status, label]) => {
          const rows = match.requirements.filter(r => status === "unknown" ? !["matched", "missing"].includes(r.status || "") : r.status === status)
          return rows.length > 0 && <div className="match-group" key={status}><h3>{t(label)}</h3>
            {rows.map((r, i) => <div className="match-row" key={i}><span className={`match-status ${status}`}>{status === "matched" ? <Check size={14}/> : status === "missing" ? <X size={14}/> : "?"}</span>
              <span className="match-value">{Array.isArray(r.value) ? r.value.join(", ") : r.value}{r.level && (r.type !== "skill" || ["Basic", "Intermediate", "Advanced"].includes(r.level)) ? " · " + t(r.level) : ""}
                <small className="match-reason">{r.candidate_level ? t("Your level") + ": " + t(r.candidate_level) + " · " : ""}{t(status === "matched" ? "Confirmed by your profile" : status === "missing" ? "Requirement not met in your profile" : "Profile information is incomplete")}</small></span>
              <small>{t(r.importance)} · {r.points ?? 0} {t("of")} {r.possible_points ?? 0} {t("pts")}</small></div>)}</div>
        })}
        {skill && simulation.data?.after.score != null && <p className="simulation-note">{t("If you add")} {skill}, {t("it becomes")} {simulation.data.after.score}%</p>}
      </section>}
      {match && data.actor.role === "student" && <section className="card vacancy-ai"><h2><Bot size={18}/> {t("AI career assistant")}</h2>
        <p>{t("Get an explanation of your fit and what to improve.")}</p>
        <button className="button secondary" disabled={explaining} onClick={() => void explainMatch()}>{explaining ? t("Loading") : t("Explain match")}</button>
        {explain && <ExplanationResult result={explain}/>}
      </section>}
    </aside>
    {apply && <ApplyModal job={job} onClose={closeApply}/>}
  </div>
}

export function JobsPage() {
  const { data, act, t, toast } = useApp()
  const [params, setParams] = useSearchParams()
  const [filters, setFilters] = useState(false)
  const [saveSearch, setSaveSearch] = useState(false)
  const [page, setPage] = useState(0)
  const q = params.get("q") || "", city = params.get("city") || "", field = params.get("field") || "", format = params.get("format") || ""
  const sort = params.get("sort") || "Match"
  function change(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value); else next.delete(key)
    next.delete("selected"); setPage(0); setParams(next, { replace: true })
  }
  const searchParams = new URLSearchParams(params)
  searchParams.delete("selected")
  searchParams.set("actor", data.actor.id)
  searchParams.set("page", String(page))
  const searchKey = searchParams.toString()
  const query = useQuery({ queryKey: ["jobs", searchKey], queryFn: async () => {
    const response = await fetch("/api/v1/internships?" + searchKey)
    if (!response.ok) throw new Error("Unable to load internships")
    return response.json() as Promise<{ results: Job[]; count: number }>
  } })
  const jobs = query.data?.results || []
  const count = query.data?.count || 0
  const options = (key: "city" | "field" | "format") => [...new Set(data.jobs.map(j => j[key]))].sort()
  const savedCount = Object.values(data.activity).filter(a => a.saved).length
  return <div className="vacancy-board">
    <form className="vacancy-search" onSubmit={e => { e.preventDefault(); change("q", q.trim()) }}>
      <label className="search-box"><Search size={20}/><input placeholder={t("Search internships")} value={q} onChange={e => change("q", e.target.value)}/></label>
      <button type="button" className="button secondary" aria-expanded={filters} onClick={() => setFilters(!filters)}><SlidersHorizontal size={17}/> {t("Filters")}</button>
      <button className="button primary">{t("Find")}</button>
    </form>
    {filters && <div className="card extra-filters">
      {([["city", city, "All cities"], ["field", field, "All fields"], ["format", format, "All formats"]] as const).map(([key, value, label]) =>
        <StyledSelect key={key} label={t(label)} value={value} onChange={v => change(key, v)}
          options={[["", t(label)], ...options(key).map(o => [o, t(o)] as [string, string])]}/>)}
      <label className="check-label"><input type="checkbox" checked={!!params.get("mine")} onChange={e => change("mine", e.target.checked ? "1" : "")}/> {t("Search my skills")}</label>
      <label className="check-label"><input type="checkbox" checked={!!params.get("unapplied")} onChange={e => change("unapplied", e.target.checked ? "1" : "")}/> {t("Not applied")}</label>
      <label className="check-label"><input type="checkbox" checked={!!params.get("required")} onChange={e => change("required", e.target.checked ? "1" : "")}/> {t("All required matched")}</label>
      <div className="field inline"><span>{t("Posted")}</span><StyledSelect label="Posted" value={params.get("days") || ""} onChange={v => change("days", v)}
        options={[["", t("Any time")], ...[1, 7, 30, 60].map(n => [String(n), n + " days"] as [string, string])]}/></div>
      <label className="field inline"><span>Min KZT</span><input type="number" min="0" step="10000" value={params.get("stipend") || ""} onChange={e => change("stipend", e.target.value)}/></label>
      <div className="field inline"><span>{t("Employment")}</span><StyledSelect label="Employment" value={params.get("employment") || ""} onChange={v => change("employment", v)}
        options={[["", t("Any")], ...["Part-time", "Full-time", "Flexible"].map(x => [x, t(x)] as [string, string])]}/></div>
      <div className="field inline"><span>{t("Company")}</span><StyledSelect label="Company" value={params.get("company") || ""} onChange={v => change("company", v)}
        options={[["", t("Any")], ...data.companies.map(c => [c.id, c.name] as [string, string])]}/></div>
      <label className="check-label"><input type="checkbox" checked={!!params.get("beginner")} onChange={e => change("beginner", e.target.checked ? "1" : "")}/> {t("Beginner suitable")}</label>
      <div className="field inline"><span>{t("Minimum match")}</span><StyledSelect label="Minimum match" value={params.get("min") || ""} onChange={v => change("min", v)}
        options={[["", t("Any")], ...[40, 75, 90].map(n => [String(n), n + "%"] as [string, string])]}/></div>
      <button className="button secondary" onClick={() => { setParams({}); setPage(0) }}>{t("Reset filters")}</button>
    </div>}
    <div className="vacancy-board-grid">
      <aside className="vacancy-shortcuts">
        <section className="card shortcut-list">
          <Link to="/applications"><Mail size={18}/><span>{t("Applications and invitations")}</span><b>{data.applications.length + data.invitations.filter(i => i.status === "Pending").length}</b></Link>
          <Link to="/saved"><Heart size={18}/><span>{t("Saved internships")}</span><b>{savedCount}</b></Link>
          <Link to="/applications"><ClipboardList size={18}/><span>{t("My applications")}</span><ChevronRight size={15}/></Link>
          <button onClick={() => setSaveSearch(true)}><BookmarkPlus size={18}/><span>{t("Save search")}</span></button>
        </section>
        <section className="card shortcut-note"><h3>{t("Your profile")}</h3><p>{data.actor.headline}</p><Link className="text-link" to="/in/me">{t("View profile")} <ArrowRight size={15}/></Link></section>
        {data.saved_searches.length > 0 && <section className="card shortcut-note"><h3>{t("Saved searches")}</h3>
          {data.saved_searches.map(s => <div className="saved-search-item" key={s.id}><button className="text-link" onClick={() => { setParams(s.filters); setPage(0) }}>{s.name}</button>
            <button className="icon-button" aria-label={"Delete search " + s.name} onClick={() => void act("delete_search", { id: s.id }).catch(() => {})}><X size={14}/></button></div>)}</section>}
      </aside>
      <main className="vacancy-results">
        <div className="vacancy-chips">
          <button className={!format && !params.get("employment") && !params.get("beginner") ? "active" : ""} onClick={() => {
            const next = new URLSearchParams(params); ["format", "employment", "beginner"].forEach(k => next.delete(k)); next.set("sort", "Match"); setParams(next); setPage(0)
          }}>{t("For you")}</button>
          <button className={format === "Remote" ? "active" : ""} onClick={() => change("format", format === "Remote" ? "" : "Remote")}>{t("Remote")}</button>
          <button className={params.get("employment") === "Part-time" ? "active" : ""} onClick={() => change("employment", params.get("employment") === "Part-time" ? "" : "Part-time")}>{t("Part-time")}</button>
          <button className={params.get("beginner") ? "active" : ""} onClick={() => change("beginner", params.get("beginner") ? "" : "1")}>{t("Beginner suitable")}</button>
        </div>
        <div className="vacancy-results-heading"><strong>{count} {t("internships found")}</strong>
          <StyledSelect label="Sort internships" value={sort} onChange={v => change("sort", v)} options={["Match", "Newest", "Deadline", "Stipend", "Popular"].map(o => [o, t(o)])}/></div>
        {jobs.map(job => <VacancyCard key={job.id} job={job}/>)}
        {query.isLoading ? <Empty title={t("Loading")}/> : query.isError ? <Empty title={t("Unable to load internships")}/> : !jobs.length && <Empty title={t("No results found")}/>}
        {count > 20 && <div className="pagination"><button className="icon-button bordered" disabled={page === 0} onClick={() => setPage(page - 1)}><ChevronLeft size={17}/></button>
          <span>{page + 1} / {Math.ceil(count / 20)}</span><button className="icon-button bordered" disabled={(page + 1) * 20 >= count} onClick={() => setPage(page + 1)}><ChevronRight size={17}/></button></div>}
      </main>
    </div>
    {saveSearch && <FormModal title={t("Save search")} fields={[{ name: "name", label: "Search name", required: true }]} onClose={() => setSaveSearch(false)}
      onSubmit={async v => { await act("saved_search", { name: v.name, filters: Object.fromEntries(params) }); toast(t("Search saved")) }}/>}
  </div>
}

function VacancyCard({ job }: { job: Job }) {
  const { data, act, t } = useApp()
  const activity = data.activity[job.id]
  const applied = data.applications.some(a => a.job_id === job.id)
  return <article className="card vacancy-card">
    <div className="vacancy-card-top"><div className="vacancy-date">{relativeTime(job.created_at)}</div>
      {data.actor.role === "student" && <div className="inline-actions">
        <button className={`icon-button ${activity?.hidden ? "is-selected" : ""}`} aria-label={t("Hide internship")} onClick={() => void act("job_activity", { job: job.id, field: "hidden" }).catch(() => {})}><EyeOff size={18}/></button>
        <button className={`icon-button ${activity?.saved ? "is-selected" : ""}`} aria-label={t("Save")} onClick={() => void act("job_activity", { job: job.id, field: "saved" }).catch(() => {})}><Heart size={18}/></button>
      </div>}</div>
    <h2><Link className="vacancy-card-link" to={`/jobs/${job.id}`}>{job.title}</Link></h2>
    {job.stipend != null && <div className="vacancy-pay">{job.stipend.toLocaleString()} KZT <span>{t("per month")}</span></div>}
    <div className="vacancy-tags"><span>{t(job.employment)}</span><span>{t(job.format)}</span>{job.entry && <span>{t("Beginner suitable")}</span>}</div>
    <div className="vacancy-card-company"><CompanyMark name={job.company_name} size="sm"/><span>{job.company_name}</span></div>
    <div className="vacancy-location"><MapPin size={15}/> {job.city}</div>
    <div className="vacancy-card-bottom">
      {data.actor.role === "student" && <Link className="button primary" to={`/jobs/${job.id}${applied ? "" : "?apply=1"}`}>{t(applied ? "Applied" : "Apply now")}</Link>}
      <Link className="text-link" to={`/jobs/${job.id}`}>{t("Details")} <ArrowRight size={15}/></Link>
      {job.match?.score != null && <span className="vacancy-card-match"><Score score={job.match.score} compact/> {t("match")}</span>}
    </div>
  </article>
}

export function JobDetailPage() {
  const { id } = useParams()
  const { data, t } = useApp()
  const job = data.jobs.find(j => j.id === id)
  return <div className="vacancy-detail-page"><Link to="/jobs" className="back-link"><ArrowLeft size={16}/> {t("Internships")}</Link>
    {job ? <JobDetail key={job.id} job={job}/> : <Empty title={t("Internship not found")}/>}</div>
}
export function SavedPage() {
  const { data, t } = useApp()
  const jobs = data.jobs.filter(j => data.activity[j.id]?.saved)
  return <CareerPage title={t("Saved internships")} description={t("Keep internships you want to revisit in one place.")} icon={Bookmark}><div className="career-list">{jobs.length ? jobs.map(j =>
    <Link key={j.id} className="card person-mini" to={`/jobs/${j.id}`}><CompanyMark name={j.company_name}/><span><strong>{j.title}</strong><small>{j.company_name} · {j.city}</small></span><Score score={j.match?.score}/></Link>) :
    <CareerEmpty icon={Bookmark} title={t("No saved internships yet")} description={t("Save an internship using the bookmark button and it will appear here.")}>
      <Link className="button primary" to="/jobs">{t("Explore internships")} <ArrowRight size={16}/></Link></CareerEmpty>}</div></CareerPage>
}
export function CompanyPage() {
  const { id } = useParams()
  const { data, t, act } = useApp()
  const company = data.companies.find(c => c.id === id)
  if (!company) return <Empty title="Company not found"/>
  return <><PageHeading eyebrow="Company" title={company.name} subtitle={company.industry}/>
    <section className="card prose-card"><CompanyMark name={company.name} size="lg"/><h2>{company.name}</h2><p>{company.description}</p>
      <div className="meta-line"><MapPin size={15}/> {company.industry} · {company.city} · {company.size}</div>
      <button className="button secondary" onClick={() => void act("company_follow", { id: company.id }).catch(() => {})}>
        {data.community.companies_followed.includes(company.id) ? "Unfollow company" : "Follow company"}</button></section>
    <h2 className="section-gap">{t("Internships")}</h2><div className="simple-grid">{data.jobs.filter(j => j.company_id === id && j.status === "published").map(j =>
      <Link className="card person-mini" to={`/jobs/${j.id}`} key={j.id}><Building2 size={20}/><span><strong>{j.title}</strong><small>{j.city}</small></span></Link>)}</div></>
}
