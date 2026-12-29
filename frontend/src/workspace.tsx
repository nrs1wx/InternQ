import { lazy, Suspense, useState, type ReactNode } from "react"
import { Link, useLocation, useNavigate, useParams } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
const SkillsChart = lazy(() => import("./skills-chart"))
import { ArrowRight, Copy, Download, Pencil, Plus, Trash2 } from "lucide-react"
import { useApp } from "./api"
import { Avatar, CompanyMark, Empty, FormModal, PageHeading, Tag, StatusBadge, StyledSelect, type Field } from "./ui"
import { ApplicationDetail } from "./application-detail"
import { AvatarEditor } from "./avatar-editor"
import type { Application, Job, Match, Profile } from "./types"

const text = (name: string, label: string, required = false): Field => ({ name, label, required })
const area = (name: string, label: string, required = false): Field => ({ name, label, required, type: "textarea" })

export function ProfilePage() {
  const { id } = useParams()
  const { data, act, t } = useApp()
  const own = id === "me" || id === data.actor.id
  const query = useQuery({ queryKey: ["person", id], enabled: !own, queryFn: async () => {
    const response = await fetch("/api/v1/people/" + id)
    if (!response.ok) throw new Error("Profile not found")
    return response.json() as Promise<Profile>
  } })
  const profile = own ? data.actor : query.data
  const [editor, setEditor] = useState<{ title: string; fields: Field[]; initial: Record<string, string>; save: (v: Record<string, string>) => Promise<void> } | null>(null)
  const [resumeEdit, setResumeEdit] = useState<string | null>(null)
  const [photoEdit, setPhotoEdit] = useState(false)
  if (!profile) return <Empty title={query.isLoading ? "Loading profile…" : "Profile not found"}/>
  function basic() {
    if (!profile) return
    setEditor({ title: t("Edit profile"), fields: [text("name", "Name", true), text("headline", "Headline"), text("city", "City"), area("about", "About")],
      initial: { name: profile.name, headline: profile.headline, city: profile.city, about: profile.about },
      save: async v => { await act("profile", v) } })
  }
  function editSkills() {
    if (!profile) return
    setEditor({ title: t("Skills"), fields: [area("skills", "Skills, separated by commas")], initial: { skills: profile.skills.join(", ") },
      save: async v => { await act("profile", { skills: v.skills.split(",").map(s => s.trim()).filter(Boolean) }) } })
  }
  function listEditor(key: "education" | "experience" | "projects" | "certificates", fields: Field[], index?: number) {
    if (!profile) return
    const list = profile[key] as Record<string, string | number>[]
    const current = index === undefined ? {} : list[index]
    setEditor({ title: t(key[0].toUpperCase() + key.slice(1)), fields, initial: Object.fromEntries(Object.entries(current).map(([k, v]) => [k, String(v)])),
      save: async v => {
        const updated = [...list]
        if (index === undefined) updated.push(v); else updated[index] = v
        await act("profile", { [key]: updated })
      } })
  }
  function editLanguages() {
    if (!profile) return
    setEditor({ title: "Languages", fields: [area("languages", "Languages (e.g. English: B2, Russian: C1)")],
      initial: { languages: Object.entries(profile.languages).map(([k, v]) => k + ": " + v).join(", ") },
      save: async v => {
        const entries = v.languages.split(",").map(s => s.split(":").map(p => p.trim())).filter(([k, l]) => k && l)
        await act("profile", { languages: Object.fromEntries(entries) })
      } })
  }
  const blocks: { key: "education" | "experience" | "projects" | "certificates"; label: string; fields: Field[] }[] = [
    { key: "education", label: "Education", fields: [text("university", "University", true), text("major", "Major"), text("degree", "Degree"), text("year", "Graduation year")] },
    { key: "experience", label: "Experience", fields: [text("title", "Position", true), text("organization", "Organization"), text("start", "Start"), text("end", "End"), area("description", "Description")] },
    { key: "projects", label: "Projects", fields: [text("title", "Project name", true), area("description", "Description"), text("link", "Link")] },
    { key: "certificates", label: "Certificates", fields: [text("title", "Certificate", true), text("issuer", "Issuer"), { name: "date", label: "Date", type: "date" }] }
  ]
  const filled = [profile.headline, profile.city, profile.about, profile.education.length, profile.skills.length, Object.keys(profile.languages).length, Object.keys(profile.preferences).length].filter(Boolean).length
  const percent = Math.round(filled / 7 * 100)
  return <><div className="profile-layout"><div>
      <section className="card large-profile"><div className="large-profile-cover" aria-hidden="true"/><div className="large-profile-body"><Avatar name={profile.name} photo={profile.links.avatar} size="xl"/>
        {own && <button className="button secondary" onClick={() => setPhotoEdit(true)}>{t("Edit photo")}</button>}
        {own ? <button className="button secondary profile-header-action" onClick={basic}><Pencil size={16}/> {t("Edit profile")}</button> :
          <button className="button secondary profile-header-action" onClick={() => void act("recommend_request", { person: profile.id }).catch(() => {})}>Request recommendation</button>}
        <h1>{profile.name}</h1><p>{profile.headline}</p><small>{profile.city}, Kazakhstan</small></div></section>
      <section className="card content-card"><div className="section-title"><h2>{t("About")}</h2>{own && <button className="icon-button" onClick={basic} aria-label="Edit about"><Pencil size={16}/></button>}</div><p>{profile.about || "Add an introduction to your profile."}</p></section>
      <section className="card content-card"><div className="section-title"><h2>{t("Skills")}</h2>{own && <button className="icon-button" onClick={editSkills} aria-label="Edit skills"><Pencil size={16}/></button>}</div>
        <div className="tags">{profile.skills.map(s => <Tag key={s}>{s}</Tag>)}</div>
        {own && <button className="text-link" onClick={() => setEditor({ title: "Suggest a skill", fields: [text("name", "Skill name", true)], initial: {},
          save: async v => { await act("skill_propose", v) } })}>Suggest a new skill</button>}</section>
      {blocks.map(block => <section className="card content-card" key={block.key}><div className="section-title"><h2>{t(block.label)}</h2>
        {own && <button className="icon-button" onClick={() => listEditor(block.key, block.fields)} aria-label={"Add " + block.label}><Plus size={17}/></button>}</div>
        {(profile[block.key] as Record<string, string | number>[]).map((item, i) => <div className="list-entry" key={i}>
          <div><strong>{Object.values(item)[0]}</strong><p>{Object.values(item).slice(1).join(" · ")}</p></div>
          {own && <div className="inline-actions"><button className="icon-button" onClick={() => listEditor(block.key, block.fields, i)} aria-label="Edit entry"><Pencil size={15}/></button>
            <button className="icon-button" aria-label="Delete entry" onClick={() => { if (window.confirm("Delete this entry?")) void act("profile", { [block.key]: (profile[block.key] as unknown[]).filter((_, n) => n !== i) }).catch(() => {}) }}><Trash2 size={15}/></button></div>}</div>)}
      </section>)}
      <section className="card content-card"><div className="section-title"><h2>Languages</h2>{own && <button className="icon-button" aria-label="Edit languages" onClick={editLanguages}><Pencil size={16}/></button>}</div>
        <div className="tags">{Object.entries(profile.languages).map(([k, v]) => <Tag key={k}>{k} · {v}</Tag>)}</div></section>
    </div><aside>
      <section className="card content-card"><div className="section-title"><h2>{t("Profile completeness")}</h2><strong>{percent}%</strong></div>
        <div className="progress-track"><i style={{ width: percent + "%" }}/></div></section>
      <section className="card content-card"><h2>{t("Resumes")}</h2>{profile.resumes.map(r => <div className="list-entry resume-entry" key={r.id}><div><strong>{r.title}</strong><p>{r.primary ? "Primary resume" : "Resume"}</p></div>
        {own && <div className="inline-actions"><a className="icon-button" aria-label="Download resume PDF" href={`/api/v1/resumes/${profile.id}/pdf?resume=${r.id}`}><Download size={15}/></a>
          <button className="icon-button" aria-label="Copy resume" onClick={() => void act("resume", { title: r.title + " copy", skills: r.skills, preferences: r.preferences }).catch(() => {})}><Copy size={15}/></button>
          <button className="icon-button" aria-label="Edit resume" onClick={() => setResumeEdit(r.id)}><Pencil size={15}/></button>
          <button className="icon-button" aria-label="Delete resume" onClick={() => { if (window.confirm("Delete this resume?")) void act("delete_resume", { id: r.id }).catch(() => {}) }}><Trash2 size={15}/></button></div>}</div>)}
        {own && <button className="button secondary" onClick={() => setResumeEdit("new")}><Plus size={15}/> Add resume</button>}</section>
      {own && <section className="card content-card"><h2>Preferences</h2>
        <label className="check-label"><input type="checkbox" checked={profile.open_to_work} onChange={e => void act("profile", { open_to_work: e.target.checked }).catch(() => {})}/> Open to internships</label><p>{Object.values(profile.preferences).join(" · ") || "No preferences yet"}</p>
        <button className="button secondary" onClick={() => setEditor({ title: "Internship preferences", fields: [text("field", "Field"), text("city", "City"),
          { name: "format", label: "Format", type: "select", options: ["Hybrid", "Remote", "On-site"] }], initial: profile.preferences,
          save: async v => { await act("profile", { preferences: v }) } })}><Pencil size={15}/> Edit preferences</button></section>}
    </aside></div>
    {editor && <FormModal title={editor.title} fields={editor.fields} initial={editor.initial} onSubmit={editor.save} onClose={() => setEditor(null)}/>}
    {photoEdit && own && <AvatarEditor onClose={() => setPhotoEdit(false)}/>}
    {resumeEdit && own && <ResumeEditor id={resumeEdit} onClose={() => setResumeEdit(null)}/>}
  </>
}

function ResumeEditor({ id, onClose }: { id: string; onClose: () => void }) {
  const { data, act } = useApp()
  const resume = data.actor.resumes.find(r => r.id === id)
  return <FormModal title={resume ? "Edit resume" : "New resume"} fields={[text("title", "Title", true), area("skills", "Skills, separated by commas"),
    { name: "primary", label: "Primary", type: "select", options: ["Yes", "No"] }]}
    initial={{ title: resume?.title || "", skills: (resume?.skills || data.actor.skills).join(", "), primary: resume?.primary ? "Yes" : "No" }}
    onClose={onClose} onSubmit={async v => { await act("resume", { ...v, id: resume?.id, skills: v.skills.split(",").map(s => s.trim()).filter(Boolean), primary: v.primary === "Yes" }) }}/>
}

export function SettingsPage() {
  const { lang, setLang, theme, setTheme, t } = useApp()
  return <><PageHeading title={t("Settings")}/><div className="narrow">
    <section className="card content-card"><h2>{t("Language")}</h2><div className="field"><span>Interface language</span><StyledSelect label="Interface language" value={lang} onChange={setLang} options={[["en", "English"], ["ru", "Русский"]]}/></div></section>
    <section className="card content-card"><h2>{t("Theme")}</h2><div className="field"><span>Appearance</span><StyledSelect label="Appearance" value={theme} onChange={setTheme} options={[["light", t("Light")], ["dark", t("Dark")]]}/></div></section>
  </div></>
}

function WorkspaceTabs({ links }: { links: [string, string][] }) {
  const location = useLocation()
  return <nav className="workspace-tabs">{links.map(([label, path]) => <Link className={location.pathname === path ? "active" : ""} key={path} to={path}>{label}</Link>)}</nav>
}

export function EmployerPage() {
  const { data, act, t } = useApp()
  const location = useLocation()
  const navigate = useNavigate()
  const company = data.companies.find(c => c.owner_id === data.actor.id)
  const jobs = data.jobs.filter(j => j.company_id === company?.id)
  const [companyEdit, setCompanyEdit] = useState(false)
  const path = location.pathname
  const links: [string, string][] = [[t("Company dashboard"), "/employer"], [t("Company profile"), "/employer/company"], [t("My internships"), "/employer/jobs"], [t("Candidates"), "/employer/candidates"], [t("Analytics"), "/employer/analytics"]]
  const editId = path.match(/^\/employer\/jobs\/([^/]+)\/edit$/)?.[1]
  const editor = path === "/employer/jobs/new" || !!editId
  const selected = jobs.find(j => j.id === editId)
  if (data.actor.role !== "employer") return <Empty title="Choose an employer demo workspace"><Link to="/feed" className="button secondary">Return home</Link></Empty>
  let content: ReactNode
  if (editor) content = <JobEditor job={selected} companyId={company?.id} onDone={() => navigate("/employer/jobs")}/>
  else if (path === "/employer/company") content = <section className="card content-card"><div className="section-title"><h2>{company?.name || "Create company"}</h2>
    <button className="button secondary" onClick={() => setCompanyEdit(true)}><Pencil size={15}/> {t("Edit")}</button></div>
    {company && <><CompanyMark name={company.name} size="lg"/><p>{company.description}</p><p>{company.industry} · {company.city} · {company.size}</p></>}</section>
  else if (path === "/employer/jobs") content = <section className="card content-card"><div className="section-title"><h2>{t("My internships")}</h2><Link to="/employer/jobs/new" className="button primary"><Plus size={16}/> {t("New internship")}</Link></div>
    {jobs.map(j => <div className="list-entry" key={j.id}><div><strong>{j.title}</strong><p>{j.city} · {j.status}</p></div><div className="inline-actions">
      <Link to={`/employer/jobs/${j.id}/edit`} className="button secondary">{t("Edit")}</Link>
      <Link to={`/applications?job=${j.id}`} className="button secondary">Candidates</Link>
      <button className="button secondary" onClick={() => void act("copy_job", { job: j.id }).catch(() => {})}>Copy</button>
      <button className="icon-button" aria-label="Delete internship" onClick={() => { if (window.confirm("Delete this internship and its applications?")) void act("delete_job", { job: j.id }).catch(() => {}) }}><Trash2 size={15}/></button>
      <button className="button secondary" onClick={() => void act("job_status", { job: j.id, status: j.status === "published" ? "closed" : "published" }).catch(() => {})}>{j.status === "published" ? "Close" : "Publish"}</button></div></div>)}</section>
  else if (path === "/employer/candidates") content = <><section className="card content-card"><h2>Applications</h2>
    <EmployerApplicationsTable applications={data.applications} jobs={jobs}/></section>
    <section className="card content-card"><h2>Student directory</h2>
    {data.people.filter(p => p.role === "student" && p.open_to_work).slice(0, 20).map(p => <div className="list-entry" key={p.id}><div className="inline-actions"><Avatar name={p.name} size="sm"/><Link to={`/in/${p.id}`}><strong>{p.name}</strong><p>{p.headline}</p></Link></div>
      {jobs[0] && <button className="button secondary" onClick={() => void act("invite", { person: p.id, job: jobs[0].id }).catch(() => {})}>Invite to {jobs[0].title}</button>}</div>)}</section></>
  else if (path === "/employer/analytics") content = <AnalyticsContent/>
  else content = <>
    <div className="card employer-stats">{[["Active internships", jobs.filter(j => j.status === "published").length],
      ["Applications", data.applications.length], ["Unviewed", data.applications.filter(a => !a.viewed).length]].map(([label, value]) =>
        <div key={String(label)}><strong>{value}</strong><span>{label}</span></div>)}</div>
    <section className="card content-card"><div className="section-title"><h2>Recent applications</h2><Link className="text-link" to="/applications">View all <ArrowRight size={15}/></Link></div>
      <EmployerApplicationsTable applications={data.applications.slice(0, 8)} jobs={jobs}/>
    </section></>
  return <><PageHeading title={t("Company dashboard")} subtitle={company?.name}/><WorkspaceTabs links={links}/>{content}
    {companyEdit && <FormModal title="Company profile" fields={[text("name", "Company name", true), text("industry", "Industry"), text("city", "City"), text("size", "Size"), text("website", "Website"), area("description", "Description")]}
      initial={company ? { name: company.name, industry: company.industry, city: company.city, size: company.size, website: company.website, description: company.description } : {}} onClose={() => setCompanyEdit(false)} onSubmit={async v => { await act("company", { ...v, id: company?.id }) }}/>}
  </>
}

function JobEditor({ job, companyId, onDone }: { job?: Job; companyId?: string; onDone: () => void }) {
  const { act } = useApp()
  const [values, setValues] = useState<Record<string, string>>({ title: job?.title || "", field: job?.field || "", city: job?.city || "Almaty",
    format: job?.format || "Hybrid", employment: job?.employment || "Part-time", stipend: String(job?.stipend ?? ""),
    description: job?.description || "", responsibilities: job?.responsibilities || "", deadline: job?.deadline || "",
    min_years: String(job?.min_years ?? 0), experience_text: job?.experience_text || "No previous experience required.",
    questions: job?.questions.join("\n") || "" })
  const [requirements, setRequirements] = useState<{ type: string; value: string; importance: string; level: string }[]>(
    job?.requirements.map(r => ({ type: r.type, value: Array.isArray(r.value) ? r.value.join(", ") : r.value, importance: r.importance, level: r.level || "B1" }))
      || [{ type: "skill", value: "", importance: "Required", level: "B1" }])
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  async function save(status: string) {
    setBusy(true)
    try {
      await act("job", { ...values, id: job?.id, company: companyId, status, entry: Number(values.min_years) === 0,
        questions: values.questions.split("\n").filter(Boolean),
        requirements: requirements.filter(r => r.value.trim()).map(r => ({ ...r, value: r.type === "major" ? r.value.split(",").map(v => v.trim()) : r.value })) })
      onDone()
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to save"); setBusy(false) }
  }
  return <section className="card content-card narrow"><h2>{job ? "Edit internship" : "New internship"}</h2>
    <form className="form-stack" onSubmit={e => { e.preventDefault(); void save("published") }}>
      <div className="form-grid">{[["title", "Title"], ["field", "Field"], ["city", "City"], ["stipend", "Stipend (KZT)"], ["deadline", "Deadline"], ["min_years", "Minimum years"]].map(([key, label]) =>
        <label className="field" key={key}><span>{label}</span><input required={["title", "field", "city"].includes(key)} type={key === "deadline" ? "date" : ["stipend", "min_years"].includes(key) ? "number" : "text"} min="0" value={values[key]} onChange={e => setValues({ ...values, [key]: e.target.value })}/></label>)}
        <div className="field"><span>Employment</span><StyledSelect label="Employment" value={values.employment} onChange={v => setValues({ ...values, employment: v })}
          options={["Part-time", "Full-time", "Flexible"].map(x => [x, x])}/></div>
        <div className="field"><span>Format</span><StyledSelect label="Format" value={values.format} onChange={v => setValues({ ...values, format: v })}
          options={["Hybrid", "Remote", "On-site"].map(x => [x, x])}/></div></div>
      {(["description", "responsibilities", "experience_text"] as const).map(key => <label className="field" key={key}><span>{key.replace("_", " ")}</span>
        <textarea required={key === "description"} value={values[key]} onChange={e => setValues({ ...values, [key]: e.target.value })}/></label>)}
      <h3>Requirements</h3>
      {requirements.map((r, i) => <div className="requirement-editor" key={i}>
        <StyledSelect label="Requirement type" value={r.type} onChange={v => setRequirements(requirements.map((x, n) => n === i ? { ...x, type: v } : x))}
          options={["skill", "language", "major"].map(x => [x, x])}/>
        <input placeholder="Value" value={r.value} onChange={e => setRequirements(requirements.map((x, n) => n === i ? { ...x, value: e.target.value } : x))}/>
        <StyledSelect label="Importance" value={r.importance} onChange={v => setRequirements(requirements.map((x, n) => n === i ? { ...x, importance: v } : x))}
          options={["Required", "Preferred", "Optional", "Unspecified"].map(x => [x, x])}/>
        <button type="button" className="icon-button" aria-label="Remove requirement" onClick={() => setRequirements(requirements.filter((_, n) => n !== i))}><Trash2 size={16}/></button>
        {r.type === "language" && <StyledSelect label="Language level" value={r.level} onChange={v => setRequirements(requirements.map((x, n) => n === i ? { ...x, level: v } : x))}
          options={["A1", "A2", "B1", "B2", "C1", "C2"].map(x => [x, x])}/>}</div>)}
      {!requirements.some(r => r.importance === "Required") && <small className="muted">No required items have been added.</small>}
      {requirements.filter(r => r.importance === "Required").length > 6 && <small className="form-error">More than six required items.</small>}
      {new Set(requirements.map(r => r.type + r.value.toLowerCase().trim())).size < requirements.length && <small className="form-error">Duplicate requirements found.</small>}
      <button type="button" className="button secondary align-start" onClick={() => setRequirements([...requirements, { type: "skill", value: "", importance: "Preferred", level: "B1" }])}><Plus size={16}/> Add requirement</button>
      <label className="field"><span>Candidate questions, one per line</span><textarea value={values.questions} onChange={e => setValues({ ...values, questions: e.target.value })}/></label>
      {error && <p className="form-error">{error}</p>}
      <div className="modal-actions"><button type="button" disabled={busy} className="button secondary" onClick={() => void save("draft")}>Save draft</button><button className="button primary" disabled={busy || !companyId}>Publish</button></div>
    </form></section>
}

type Analytics = { totals: Record<string, number>; bands: Record<string, number>; skills: [string, number][];
  applications: Record<string, number>; gaps: { skill: string; additional_high_matches: number }[] }

export function AnalyticsContent() {
  const { data, act } = useApp()
  const query = useQuery({ queryKey: ["analytics", data.actor.id], queryFn: async () => {
    const response = await fetch("/api/v1/analytics?actor=" + data.actor.id)
    if (!response.ok) throw new Error("Analytics unavailable")
    return response.json() as Promise<Analytics>
  } })
  const [job, setJob] = useState("")
  const [index, setIndex] = useState("0")
  const [simulation, setSimulation] = useState<{ count: number; before: number | null; after: number | null } | null>(null)
  if (query.isLoading) return <Empty title="Calculating analytics…"/>
  if (!query.data) return <Empty title="Analytics unavailable"/>
  const counts = query.data
  const chart = counts.skills.map(([name, count]) => ({ name, count }))
  const jobs = data.jobs.filter(j => j.company_id === data.companies.find(c => c.owner_id === data.actor.id)?.id)
  const chosen = jobs.find(j => j.id === job) || jobs[0]
  return <><div className="stat-grid">{Object.entries(counts.totals).map(([label, n]) => <div className="card stat-card" key={label}>
    <strong>{n}</strong><small>{label}</small></div>)}</div>
    <section className="card content-card"><h2>Match distribution</h2><div className="stat-grid">
      {["High", "Partial", "Low", "Unknown"].map(level => <div className="stat-card" key={level}><strong>{counts.bands[level] || 0}</strong><small>{level} match</small></div>)}</div></section>
    <section className="card content-card"><h2>Most requested skills</h2>{chart.length ? <div className="chart-wrap">
      <Suspense fallback={<p>Loading chart…</p>}><SkillsChart data={chart}/></Suspense></div> : <Empty/>}</section>
    <section className="card content-card"><h2>Application funnel</h2>{Object.entries(counts.applications).map(([status, n]) =>
      <div className="list-entry" key={status}><span>{status}</span><strong>{n}</strong></div>)}</section>
    {counts.gaps.length > 0 && <section className="card content-card"><h2>Skills to consider</h2>{counts.gaps.map(g =>
      <div className="list-entry" key={g.skill}><span>{g.skill}</span><strong>+{g.additional_high_matches} high matches</strong></div>)}</section>}
    {data.actor.role === "employer" && chosen && <section className="card content-card"><h2>Requirement simulation</h2>
      <div className="form-stack lab-form"><div className="field"><span>Internship</span><StyledSelect label="Internship" value={chosen.id} onChange={v => { setJob(v); setIndex("0"); setSimulation(null) }}
        options={jobs.map(j => [j.id, j.title])}/></div>
        <div className="field"><span>Make this requirement optional</span><StyledSelect label="Requirement" value={index} onChange={setIndex}
          options={chosen.requirements.map((r, i) => [String(i), String(r.value)])}/></div>
        <button className="button primary align-start" disabled={!chosen.requirements.length} onClick={() => void act("simulate_requirement", { job: chosen.id, index: Number(index) })
          .then(r => setSimulation(r as unknown as { count: number; before: number | null; after: number | null })).catch(() => {})}>Simulate</button>
        {simulation && <p>{simulation.count} applications · average match {simulation.before ?? "—"}% → {simulation.after ?? "—"}%</p>}</div>
    </section>}
  </>
}

export function AdminPage() {
  const { data, act } = useApp()
  if (data.actor.role !== "admin") return <Empty title="Choose the administrator demo workspace"/>
  return <><PageHeading eyebrow="Community workspace" title="Administration" subtitle="Review the demonstration community."/>
    <div className="stat-grid">{[["People", data.people.length], ["Companies", data.companies.length], ["Internships", data.jobs.length]].map(([label, count]) =>
      <div className="card stat-card" key={label}><strong>{count}</strong><small>{label}</small></div>)}</div>
    <section className="card content-card"><h2>Premium requests</h2>{data.premium_requests.filter(r => r.status === "Pending").map(r =>
      <div className="list-entry" key={r.id}><strong>{r.company}</strong><div className="inline-actions">{[true, false].map(approve =>
        <button className="button secondary" key={String(approve)} onClick={() => void act("premium_decide", { id: r.id, approve }).catch(() => {})}>{approve ? "Approve" : "Decline"}</button>)}</div></div>)}</section>
    <section className="card content-card"><h2>Skill proposals</h2>{data.community.proposals.filter(p => p.status === "Pending").map(p =>
      <div className="list-entry" key={p.id}><strong>{p.name}</strong><div className="inline-actions">{[true, false].map(approve =>
        <button className="button secondary" key={String(approve)} onClick={() => void act("skill_decide", { id: p.id, approve }).catch(() => {})}>{approve ? "Approve" : "Decline"}</button>)}</div></div>)}</section>
    <section className="card content-card"><h2>Review moderation</h2>{data.community.reviews.filter(r => r.status === "Pending").map(r =>
      <div className="list-entry" key={r.id}><div><strong>{r.company}</strong><p>{r.pros} · {r.cons}</p></div><div className="inline-actions">{[true, false].map(approve =>
        <button className="button secondary" key={String(approve)} onClick={() => void act("review_moderate", { id: r.id, approve }).catch(() => {})}>{approve ? "Approve" : "Decline"}</button>)}</div></div>)}</section>
    <section className="card content-card"><h2>Company verification</h2>{data.companies.map(c => <div className="list-entry" key={c.id}><div className="inline-actions"><CompanyMark name={c.name} size="sm"/><strong>{c.name}</strong></div>
      <button className="button secondary" onClick={() => void act("verify_company", { id: c.id }).catch(() => {})}>{c.verified ? "Remove verification" : "Verify"}</button></div>)}</section></>
}

function EmployerApplicationsTable({ applications, jobs }: { applications: Application[]; jobs: Job[] }) {
  const { act } = useApp()
  const [selected, setSelected] = useState("")
  const matches = useQuery({ queryKey: ["employer-table-matches", applications.map(a => a.id)], enabled: applications.length > 0,
    queryFn: async () => Promise.all(applications.map(async a => {
      const response = await fetch(`/api/v1/matches/${a.job_id}?actor=${a.person_id}`)
      if (!response.ok) return null
      const result = await response.json() as { match: Match }
      return result.match
    })) })
  const app = applications.find(a => a.id === selected)
  if (!applications.length) return <Empty title="No applications yet"/>
  return <>
    <div className="application-table" role="table" aria-label="Applications">
      <div className="application-table-head" role="row">{["Candidate", "Internship", "Match", "Required", "Date", "Status", "Actions"].map(h => <span role="columnheader" key={h}>{h}</span>)}</div>
      {applications.map((a, i) => <div className="application-table-row" role="row" key={a.id}>
        <span role="cell" data-label="Candidate"><Link to={`/in/${a.person_id}`}>{a.person_name}</Link></span>
        <span role="cell" data-label="Internship">{jobs.find(j => j.id === a.job_id)?.title || a.job_title}</span>
        <span role="cell" data-label="Match">{matches.data?.[i]?.score != null ? matches.data[i]!.score + "%" : a.current_score != null ? a.current_score + "%" : "—"}</span>
        <span role="cell" data-label="Required">{matches.data?.[i] ? `${matches.data[i]!.required_matched} / ${matches.data[i]!.required}` : "—"}</span>
        <span role="cell" data-label="Date">{new Date(a.created_at).toLocaleDateString()}</span>
        <span role="cell" data-label="Status"><StatusBadge status={a.status}/></span>
        <span role="cell" data-label="Actions"><button className="button secondary" onClick={() => {
          setSelected(a.id)
          if (!a.viewed) void act("view_application", { application: a.id }).catch(() => {})
        }}>View</button></span>
      </div>)}
    </div>
    {app && <ApplicationDetail app={app} onClose={() => setSelected("")}/>}
  </>
}
