import { useEffect, useMemo, useRef, useState } from "react"
import { Link, useParams, useSearchParams, useNavigate } from "react-router-dom"
import { Bookmark, Heart, MapPin, Clock, SlidersHorizontal, Search, BriefcaseBusiness, Check, ArrowLeft, ArrowRight, Share2, EyeOff, Sparkles, Building2, ChevronLeft, ChevronRight, BookmarkPlus } from "lucide-react"
import { useApp } from "./api"
import { useQuery } from "@tanstack/react-query"
import { CompanyMark, Empty, FormModal, Modal, PageHeading, Score, Tag } from "./ui"
import type { Job } from "./types"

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
        <label className="field"><span>Resume</span><select value={resume} onChange={e => setResume(e.target.value)}><option value="">Profile only</option>
          {data.actor.resumes.map(r => <option value={r.id} key={r.id}>{r.title}</option>)}</select></label></div>}
      {step === 1 && <div className="form-stack"><label className="field"><span>{t("Cover letter")}</span><textarea rows={6} maxLength={2000} value={letter} onChange={e => setLetter(e.target.value)}/></label>
        <button className="button secondary align-start" onClick={() => void generate()}><Sparkles size={16}/> {t("Draft letter")}</button>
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
  const { data, act, t, toast } = useApp()
  const [apply, setApply] = useState(false)
  const [explain, setExplain] = useState("")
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
    try {
      const response = await fetch(`/api/v1/matches/${job.id}?actor=${data.actor.id}`)
      const result = await response.json()
      setExplain(result.explanation || "No explanation available")
    } catch { toast("Unable to load explanation") }
  }
  async function share() {
    try { await navigator.clipboard.writeText(location.origin + "/jobs/" + job.id); toast("Link copied") } catch { toast("Could not copy link") }
  }
  return <article className="card job-detail">
    <div className="job-detail-head"><CompanyMark name={job.company_name} size="lg"/>
      <div className="job-detail-title"><h2>{job.title}</h2><Link to={`/companies/${job.company_id}`}>{job.company_name}</Link>
        <div className="meta-line"><MapPin size={14}/> {job.city} · {job.format} · {job.employment}</div></div>
    </div>
    <div className="job-actions">
      {data.actor.role === "student" && (application ? <Link className="button primary" to="/applications"><Check size={16}/> Applied</Link> :
        <button className="button primary" onClick={() => setApply(true)} disabled={job.status !== "published"}>{t("Apply now")} <ArrowRight size={16}/></button>)}
      {data.actor.role === "student" && <>
        <button className={`button secondary ${activity?.saved ? "is-selected" : ""}`} onClick={() => void act("job_activity", { job: job.id, field: "saved" }).catch(() => {})}><Bookmark size={16}/> {t("Save")}</button>
        <button className={`icon-button bordered ${activity?.liked ? "is-selected" : ""}`} aria-label="Like internship" onClick={() => void act("job_activity", { job: job.id, field: "liked" }).catch(() => {})}><Heart size={17}/></button>
      </>}
      <button className="icon-button bordered" aria-label="Copy link" onClick={() => void share()}><Share2 size={16}/></button>
      {data.actor.role === "student" && <button className="icon-button bordered" aria-label={activity?.hidden ? "Unhide internship" : "Hide internship"} onClick={() => void act("job_activity", { job: job.id, field: "hidden" }).then(() => toast("Internship visibility updated")).catch(() => {})}><EyeOff size={16}/></button>}
    </div>
    {job.match && <section className="match-panel"><div className="match-heading"><div><div className="eyebrow">InternQ Match</div><h3>{t("Match score")}</h3></div><Score score={job.match.score}/></div>
      <p>{job.match.earned} / {job.match.possible} points · {job.match.required_matched} / {job.match.required} required</p>
      {job.match.incomplete && <small>Some requirements could not be evaluated.</small>}
      <div className="match-rows">{job.match.requirements.map((r, i) => <div key={i}><span className={`match-status ${r.status}`}>{r.status === "matched" ? <Check size={13}/> : "·"}</span>
        <span>{Array.isArray(r.value) ? r.value.join(", ") : r.value}{r.level ? " · " + r.level : ""}</span><small>{r.status}</small></div>)}</div>
      <button className="text-link" onClick={() => void explainMatch()}><Sparkles size={15}/> Explain match</button>
      <Link className="text-link lab-link" to={`/lab?job=${job.id}`}><Sparkles size={15}/> Match lab</Link>
      {explain && <p className="explanation">{explain}</p>}
    </section>}
    <section className="detail-section"><h3>About the internship</h3><p>{job.description}</p><p>{job.responsibilities}</p></section>
    <section className="detail-section"><h3>{t("Requirements")}</h3><div className="tags">{job.requirements.map((r, i) => <Tag key={i}>{Array.isArray(r.value) ? r.value.join(", ") : r.value}{r.level ? " " + r.level : ""}</Tag>)}</div></section>
    <section className="detail-section"><h3>Internship details</h3><div className="detail-facts">
      <span><BriefcaseBusiness size={16}/> {job.stipend != null ? job.stipend.toLocaleString() + " KZT / month" : "Stipend not specified"}</span>
      <span><Clock size={16}/> {job.deadline ? "Apply by " + job.deadline : "No deadline"}</span>
      <span><Check size={16}/> {job.beginner.reason}</span></div></section>
    {apply && <ApplyModal job={job} onClose={() => setApply(false)}/>}
  </article>
}

export function JobsPage() {
  const { data, act, t, toast } = useApp()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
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
  const selected = jobs.find(j => j.id === params.get("selected")) || jobs[0]
  const options = (key: "city" | "field" | "format") => [...new Set(data.jobs.map(j => j[key]))].sort()
  function select(id: string) { if (window.matchMedia("(max-width: 767px)").matches) { navigate("/jobs/" + id); return }; const next = new URLSearchParams(params); next.set("selected", id); setParams(next, { replace: true }) }
  return <>
    <PageHeading eyebrow="Opportunity board" title={t("Internships")} subtitle="Explore opportunities and understand how they match your profile."/>
    <section className="card filter-bar"><label className="search-box"><Search size={18}/><input placeholder={t("Search internships")} value={q} onChange={e => change("q", e.target.value)}/></label>
      {([["city", city, "All cities"], ["field", field, "All fields"], ["format", format, "All formats"]] as const).map(([key, value, label]) =>
        <select key={key} aria-label={label} value={value} onChange={e => change(key, e.target.value)}><option value="">{t(label)}</option>
          {options(key).map(o => <option key={o}>{o}</option>)}</select>)}
      <button className="button secondary" onClick={() => setFilters(!filters)}><SlidersHorizontal size={16}/> Filters</button>
    </section>
    {filters && <div className="card extra-filters">
      <label className="check-label"><input type="checkbox" checked={!!params.get("mine")} onChange={e => change("mine", e.target.checked ? "1" : "")}/> Search my skills</label>
      <label className="check-label"><input type="checkbox" checked={!!params.get("unapplied")} onChange={e => change("unapplied", e.target.checked ? "1" : "")}/> Not applied</label>
      <label className="check-label"><input type="checkbox" checked={!!params.get("required")} onChange={e => change("required", e.target.checked ? "1" : "")}/> All required matched</label>
      <label className="field inline"><span>Posted</span><select value={params.get("days") || ""} onChange={e => change("days", e.target.value)}>
        <option value="">Any time</option>{[1, 7, 30, 60].map(n => <option key={n} value={n}>{n} days</option>)}</select></label>
      <label className="field inline"><span>Min KZT</span><input type="number" min="0" step="10000" value={params.get("stipend") || ""} onChange={e => change("stipend", e.target.value)}/></label>
      <label className="field inline"><span>Employment</span><select value={params.get("employment") || ""} onChange={e => change("employment", e.target.value)}>
        <option value="">Any</option>{["Part-time", "Full-time", "Flexible"].map(x => <option key={x}>{x}</option>)}</select></label>
      <label className="field inline"><span>Company</span><select value={params.get("company") || ""} onChange={e => change("company", e.target.value)}>
        <option value="">Any</option>{data.companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label className="check-label"><input type="checkbox" checked={!!params.get("beginner")} onChange={e => change("beginner", e.target.checked ? "1" : "")}/> Beginner suitable</label>
      <label className="field inline"><span>Minimum match</span><select value={params.get("min") || ""} onChange={e => change("min", e.target.value)}><option value="">Any</option>{[40, 75, 90].map(n => <option key={n} value={n}>{n}%</option>)}</select></label>
      <button className="button secondary" onClick={() => { setParams({}); setPage(0) }}>Reset filters</button></div>}
    <div className="jobs-toolbar"><strong>{count} results</strong><div><button className="text-link" onClick={() => setSaveSearch(true)}><BookmarkPlus size={16}/> Save search</button>
      <select aria-label="Sort internships" value={sort} onChange={e => change("sort", e.target.value)}>{["Match", "Newest", "Deadline", "Stipend", "Popular"].map(o => <option key={o}>{o}</option>)}</select></div></div>
    {data.saved_searches.length > 0 && <div className="saved-searches">{data.saved_searches.map(s => <span className="inline-actions" key={s.id}>
      <button className="tag" onClick={() => { setParams(s.filters); setPage(0) }}>{s.name}</button>
      <button className="text-link" onClick={() => void act("delete_search", { id: s.id }).catch(() => {})} aria-label={"Delete search " + s.name}>×</button></span>)}</div>}
    <div className="jobs-split"><div className="jobs-list">
      {jobs.map(j => <button key={j.id} className={`card job-list-card ${selected?.id === j.id ? "selected" : ""}`} onClick={() => select(j.id)}>
        <CompanyMark name={j.company_name}/><span className="job-list-info"><strong>{j.title}</strong><span>{j.company_name}</span><small><MapPin size={13}/> {j.city} · {j.format}</small></span>
        <Score score={j.match?.score} compact/></button>)}
      {query.isLoading ? <Empty title="Loading internships…"/> : query.isError ? <Empty title="Unable to load internships"/> : !jobs.length && <Empty title={t("No results found")}/>}
      {count > 20 && <div className="pagination"><button className="icon-button bordered" disabled={page === 0} onClick={() => setPage(page - 1)}><ChevronLeft size={17}/></button>
        <span>{page + 1} / {Math.ceil(count / 20)}</span><button className="icon-button bordered" disabled={(page + 1) * 20 >= count} onClick={() => setPage(page + 1)}><ChevronRight size={17}/></button></div>}
    </div><div className="desktop-job-detail">{selected && <JobDetail key={selected.id} job={selected}/>}</div></div>
    {selected && params.get("selected") && <div className="mobile-job-detail"><Link to={`/jobs/${selected.id}`} className="button primary">Open {selected.title} <ArrowRight size={16}/></Link></div>}
    {saveSearch && <FormModal title="Save search" fields={[{ name: "name", label: "Search name", required: true }]} onClose={() => setSaveSearch(false)}
      onSubmit={async v => { await act("saved_search", { name: v.name, filters: Object.fromEntries(params) }); toast("Search saved") }}/>}
  </>
}

export function JobDetailPage() {
  const { id } = useParams()
  const { data, t } = useApp()
  const job = data.jobs.find(j => j.id === id)
  return <><Link to="/jobs" className="back-link"><ArrowLeft size={16}/> {t("Internships")}</Link>
    <div className="narrow">{job ? <JobDetail job={job}/> : <Empty title="Internship not found"/>}</div></>
}
export function SavedPage() {
  const { data, t } = useApp()
  const jobs = data.jobs.filter(j => data.activity[j.id]?.saved)
  return <><PageHeading title={t("Saved internships")}/><div className="narrow">{jobs.length ? jobs.map(j =>
    <Link key={j.id} className="card person-mini" to={`/jobs/${j.id}`}><CompanyMark name={j.company_name}/><span><strong>{j.title}</strong><small>{j.company_name} · {j.city}</small></span><Score score={j.match?.score}/></Link>) :
    <Empty><Link className="button primary" to="/jobs">{t("Explore internships")}</Link></Empty>}</div></>
}
export function CompanyPage() {
  const { id } = useParams()
  const { data, t, act } = useApp()
  const company = data.companies.find(c => c.id === id)
  if (!company) return <Empty title="Company not found"/>
  return <><PageHeading eyebrow="Company" title={company.name} subtitle={company.industry}/>
    <section className="card prose-card"><CompanyMark name={company.name} size="lg"/><h2>{company.name}</h2><p>{company.description}</p>
      <div className="meta-line"><MapPin size={15}/> {company.city} · {company.size}</div>
      <button className="button secondary" onClick={() => void act("company_follow", { id: company.id }).catch(() => {})}>
        {data.community.companies_followed.includes(company.id) ? "Unfollow company" : "Follow company"}</button></section>
    <h2 className="section-gap">{t("Internships")}</h2><div className="simple-grid">{data.jobs.filter(j => j.company_id === id && j.status === "published").map(j =>
      <Link className="card person-mini" to={`/jobs/${j.id}`} key={j.id}><Building2 size={20}/><span><strong>{j.title}</strong><small>{j.city}</small></span></Link>)}</div></>
}
