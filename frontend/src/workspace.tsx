import { lazy, Suspense, useState, type ReactNode } from "react"
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
const SkillsChart = lazy(() => import("./skills-chart"))
import { ArrowRight, Copy, Download, Pencil, Plus, Trash2, UserRound, Mail, Phone, MessageCircle, ChevronDown, Lightbulb, CheckCircle2, BriefcaseBusiness, Search, Eye, Archive, CalendarDays, ShieldCheck, Building2, UsersRound } from "lucide-react"
import { getSession, useApp } from "./api"
import { Avatar, CompanyMark, Empty, FormModal, Modal, PageHeading, Tag, StatusBadge, StyledSelect, type Field } from "./ui"
import { ApplicationDetail } from "./application-detail"
import { AvatarEditor } from "./avatar-editor"
import type { Application, Job, Profile } from "./types"
import { CareerEmpty, CareerPage } from "./career-layout"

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
  const session = useQuery({ queryKey: ["profile-session"], queryFn: getSession, enabled: own, staleTime: 60000 })
  const [editor, setEditor] = useState<{ title: string; fields: Field[]; initial: Record<string, string>; save: (v: Record<string, string>) => Promise<void> } | null>(null)
  const [resumeEdit, setResumeEdit] = useState<string | null>(null)
  const [skillEdit, setSkillEdit] = useState(false)
  const [photoEdit, setPhotoEdit] = useState(false)
  const [tipIndex, setTipIndex] = useState(0)
  const [manage, setManage] = useState<"education" | "experience" | "projects" | "certificates" | "resumes" | null>(null)
  if (!profile) return <Empty title={query.isLoading ? "Loading profile…" : "Profile not found"}/>
  function basic() {
    if (!profile) return
    setEditor({ title: t("Edit profile"), fields: [text("name", "Name", true), text("headline", "Headline"), text("city", "City"), area("about", "About")],
      initial: { name: profile.name, headline: profile.headline, city: profile.city, about: profile.about },
      save: async v => { await act("profile", v) } })
  }
  function editSkills() {
    if (!profile) return
    setSkillEdit(true)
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
  function editContacts() {
    if (!profile) return
    setEditor({ title: t("Contacts"), fields: [text("phone", "Phone"), text("email", "Contact email"), text("telegram", "Telegram")],
      initial: { phone: profile.links.phone || "", email: profile.links.email || "", telegram: profile.links.telegram || "" },
      save: async v => { await act("profile", { links: { ...profile.links, ...v } }) } })
  }
  function editPreferences() {
    if (!profile) return
    setEditor({ title: t("Search preferences"), fields: [text("home_city", "City"), text("field", "Field"), text("city", "Search city"),
      { name: "format", label: "Format", type: "select", options: ["Hybrid", "Remote", "On-site"] }],
      initial: { ...profile.preferences, home_city: profile.city },
      save: async ({ home_city, ...preferences }) => { await act("profile", { city: home_city, preferences }) } })
  }
  const tips = [
    { title: "Add a profile photo", detail: "Help employers recognize you.", action: () => setPhotoEdit(true), icon: <UserRound size={19}/> },
    { title: "Add your education", detail: "Show where and what you study.", action: () => listEditor("education", blocks[0].fields), icon: <Lightbulb size={19}/> },
    { title: "Add your skills", detail: "Improve your internship matches.", action: editSkills, icon: <CheckCircle2 size={19}/> },
    { title: "Set search preferences", detail: "Choose the work format and city.", action: editPreferences, icon: <Lightbulb size={19}/> }
  ]
  const tip = tips[tipIndex]
  const managedBlock = blocks.find(block => block.key === manage)
  return <div className="hh-profile">
    <aside className="hh-sidebar">
      <div className="hh-photo">
        {profile.links.avatar ? <img src={profile.links.avatar} alt={profile.name}/> :
          <svg className="hh-silhouette" viewBox="0 0 200 200" aria-hidden="true">
            <path fill="currentColor" d="M20 200c3-22 19-30 47-39 9-4 13-10 14-22-9-9-15-22-18-39-7-2-11-14-10-23 0-5 3-9 7-10-3-29 12-51 40-51s44 22 40 51c5 1 8 5 8 11 0 9-4 20-11 23-3 17-9 30-18 39 1 12 5 18 14 22 28 9 44 17 47 39Z"/>
          </svg>}
        {own && <div className="hh-photo-prompt"><span>{t("Profile photo")}</span>
          <button className="hh-primary" onClick={() => setPhotoEdit(true)}>{t(profile.links.avatar ? "Edit photo" : "Add")}</button></div>}
      </div>
      {own && <>
        <label className="hh-status"><select aria-label={t("Work status")} value={String(profile.open_to_work)}
          onChange={e => void act("profile", { open_to_work: e.target.value === "true" }).catch(() => {})}>
          <option value="true">{t("Open to internships")}</option><option value="false">{t("Not looking for work")}</option>
        </select><ChevronDown size={16}/></label>
        <div className="hh-tips">
          <h3>{t("Tips")} <small>{tips.length}</small></h3>
          <div className="hh-tip"><div className="hh-tip-heading"><strong>{t(tip.title)}</strong>{tip.icon}</div>
            <p>{t(tip.detail)}</p><button className="hh-link" onClick={tip.action}>{t("Add")}</button></div>
          <div className="hh-tip-nav"><button aria-label={t("Previous")} onClick={() => setTipIndex((tipIndex + tips.length - 1) % tips.length)}>‹</button>
            {tips.map((_, i) => <button key={i} className={i === tipIndex ? "selected" : ""} aria-label={t("Tip") + " " + (i + 1)} onClick={() => setTipIndex(i)}/>)}
            <button aria-label={t("Next")} onClick={() => setTipIndex((tipIndex + 1) % tips.length)}>›</button></div>
        </div>
      </>}
    </aside>
    <div className="hh-main">
      <div className="hh-name"><h1>{profile.name}</h1>{own ? <button className="hh-edit" aria-label={t("Edit profile")} onClick={basic}><Pencil size={19}/></button> :
        <button className="hh-primary" onClick={() => void act("recommend_request", { person: profile.id }).catch(() => {})}>{t("Request recommendation")}</button>}</div>
      <div className="hh-completeness"><span className="hh-ring" style={{ background: `conic-gradient(var(--profile-accent) ${percent}%, var(--profile-line) 0)` }}/>{t("Profile completeness")} — <strong>{percent}%</strong></div>
      <section className="hh-section"><div className="hh-heading"><h2>{t("My resumes")}</h2>
        {own && <button className="hh-link" onClick={() => profile.resumes.length ? setManage("resumes") : setResumeEdit("new")}>
          {profile.resumes.length ? <Pencil size={15}/> : <Plus size={15}/>} {t(profile.resumes.length ? "Edit" : "Create resume")}</button>}</div>
        <div className="hh-box">
          {profile.resumes.length ? profile.resumes.map(r => <div className="hh-resume" key={r.id}>
            <div><small>{t(r.primary ? "Primary resume" : "Resume")}</small><strong>{r.title}</strong><p>{r.skills.join(" · ") || t("Skills")}</p></div>
          </div>) : <div className="hh-empty">{t("No resumes yet")}</div>}
        </div>
      </section>
      <section className="hh-section"><div className="hh-heading"><h3>{t("Search preferences")}</h3>
        {own && <button className="hh-edit" aria-label={t("Edit preferences")} onClick={editPreferences}><Pencil size={17}/></button>}</div>
        <div className="hh-box"><div className="hh-row"><div><small>{t("City")}</small><p>{profile.city || t("Unspecified")}</p></div></div>
          <div className="hh-row"><div><small>{t("Work format")}</small><p>{profile.preferences.city || t("Unspecified")} · {t(profile.preferences.format || "Unspecified")}</p></div></div></div>
      </section>
      <section className="hh-section"><div className="hh-heading"><h3>{t("Contacts")}</h3>
        {own && <button className="hh-link" onClick={editContacts}><Pencil size={16}/> {t("Edit")}</button>}</div>
        <div className="hh-contacts">
          {(own || profile.links.phone) && <div><Phone size={21}/><span>{t("Phone")}<small>{profile.links.phone || t("Unspecified")}</small></span></div>}
          {(own || profile.links.email) && <div><Mail size={21}/><span>{t("Email")}<small>{profile.links.email || (own && session.data?.profile?.email) || t("Unspecified")}</small></span></div>}
          {profile.links.telegram && <div><MessageCircle size={21}/><span>Telegram<small>{profile.links.telegram}</small></span></div>}
        </div>
      </section>
      <section className="hh-section"><div className="hh-heading"><h3>{t("About")}</h3>{own && <button className="hh-edit" aria-label={t("Edit about")} onClick={basic}><Pencil size={17}/></button>}</div>
        <div className="hh-box"><div className="hh-row"><p>{profile.about || t("Unspecified")}</p></div></div></section>
      {[blocks[1], blocks[0], blocks[3], blocks[2]].map(block => <section className="hh-section" key={block.key}>
        <div className="hh-heading"><h3>{t(block.key === "projects" ? "Portfolio" : block.label)}</h3>
          {own && <button className="hh-link" onClick={() => profile[block.key].length ? setManage(block.key) : listEditor(block.key, block.fields)}>
            {profile[block.key].length ? <Pencil size={15}/> : <Plus size={15}/>} {t(profile[block.key].length ? "Edit" : "Add")}</button>}</div>
        <div className="hh-box">{(profile[block.key] as Record<string, string | number>[]).length ?
          (profile[block.key] as Record<string, string | number>[]).map((item, i) => <div className="hh-row" key={i}>
            <div><p>{Object.values(item)[0]}</p><small>{Object.values(item).slice(1).filter(Boolean).join(" · ")}</small></div>
          </div>) : <div className="hh-empty">{t("No entries yet")}</div>}</div>
      </section>)}
      <section className="hh-section"><div className="hh-heading"><h3>{t("Skills")}</h3>{own && <button className="hh-link" onClick={editSkills}>
        {profile.skills.length ? <Pencil size={15}/> : <Plus size={15}/>} {t(profile.skills.length ? "Edit" : "Add")}</button>}</div>
        <div className="hh-box"><div className="hh-row">{profile.skills.length ? <div className="profile-skill-list">{profile.skills.map(s => <span className="profile-skill" key={s}><Tag>{s}</Tag><small>{t(profile.skill_levels?.[s] || "Basic")}</small></span>)}</div> : <p>{t("No entries yet")}</p>}</div></div></section>
      <section className="hh-section"><div className="hh-heading"><h3>{t("Languages")}</h3>{own && <button className="hh-link" onClick={editLanguages}>
        {Object.keys(profile.languages).length ? <Pencil size={15}/> : <Plus size={15}/>} {t(Object.keys(profile.languages).length ? "Edit" : "Add")}</button>}</div>
        <div className="hh-box">{Object.entries(profile.languages).length ? Object.entries(profile.languages).map(([k, v]) => <div className="hh-row" key={k}><div><p>{k}</p><small>{v}</small></div>
          </div>) : <div className="hh-empty">{t("Unspecified")}</div>}</div></section>
    </div>
    {manage && own && <Modal title={t(manage === "resumes" ? "My resumes" : managedBlock?.label || "")} onClose={() => setManage(null)}>
      {manage === "resumes" ? <>
        {profile.resumes.map(r => <div className="hh-row" key={r.id}><strong>{r.title}</strong><div className="hh-resume-actions">
          <a className="hh-edit" aria-label={t("Download resume PDF")} href={`/api/v1/resumes/${profile.id}/pdf?resume=${r.id}`}><Download size={16}/></a>
          <button className="hh-edit" aria-label={t("Copy resume")} onClick={() => void act("resume", { title: r.title + " copy", skills: r.skills, preferences: r.preferences }).catch(() => {})}><Copy size={16}/></button>
          <button className="hh-edit" aria-label={t("Edit resume")} onClick={() => { setManage(null); setResumeEdit(r.id) }}><Pencil size={16}/></button>
          <button className="hh-edit" aria-label={t("Delete resume")} onClick={() => { if (window.confirm(t("Delete this resume?"))) void act("delete_resume", { id: r.id }).catch(() => {}) }}><Trash2 size={16}/></button>
        </div></div>)}
        <button className="hh-link" onClick={() => { setManage(null); setResumeEdit("new") }}><Plus size={15}/> {t("Create resume")}</button>
      </> : managedBlock && <>
        {(profile[managedBlock.key] as Record<string, string | number>[]).map((item, i) => <div className="hh-row" key={i}>
          <span>{Object.values(item)[0]}</span><div className="hh-resume-actions">
            <button className="hh-edit" aria-label={t("Edit entry")} onClick={() => { setManage(null); listEditor(managedBlock.key, managedBlock.fields, i) }}><Pencil size={16}/></button>
            <button className="hh-edit" aria-label={t("Delete entry")} onClick={() => { if (window.confirm(t("Delete this entry?"))) void act("profile", { [managedBlock.key]: (profile[managedBlock.key] as unknown[]).filter((_, n) => n !== i) }).catch(() => {}) }}><Trash2 size={16}/></button>
          </div></div>)}
        <button className="hh-link" onClick={() => { setManage(null); listEditor(managedBlock.key, managedBlock.fields) }}><Plus size={15}/> {t("Add")}</button>
      </>}
    </Modal>}
    {editor && <FormModal title={editor.title} fields={editor.fields} initial={editor.initial} onSubmit={editor.save} onClose={() => setEditor(null)}/>}
    {skillEdit && own && <SkillEditor profile={profile} onClose={() => setSkillEdit(false)}/>}
    {photoEdit && own && <AvatarEditor onClose={() => setPhotoEdit(false)}/>}
    {resumeEdit && own && <ResumeEditor id={resumeEdit} onClose={() => setResumeEdit(null)}/>}
  </div>
}

function SkillEditor({ profile, onClose }: { profile: Profile; onClose: () => void }) {
  const { data, act, t } = useApp()
  const [selected, setSelected] = useState<Record<string, string>>(() => Object.fromEntries(
    profile.skills.map(skill => [skill, profile.skill_levels?.[skill] || "Basic"])))
  const [query, setQuery] = useState("")
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  const names = Object.keys(selected)
  const options = data.skills.filter(skill => !selected[skill] && skill.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).slice(0, 12)
  function addSkill(skill: string) {
    const value = skill.trim().slice(0, 80)
    if (value && names.length < 50) setSelected(current => ({ ...current, [value]: "Basic" }))
    setQuery("")
  }
  async function save() {
    setSaving(true)
    try { await act("profile", { skills: names, skill_levels: selected }); onClose() }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to save"); setSaving(false) }
  }
  return <Modal title={t("Skills and proficiency")} onClose={onClose} wide>
    <div className="skill-editor">
      <p className="muted">{t("Choose skills and set your current level for each one.")}</p>
      <label className="field"><span>{t("Search skills")}</span><input autoFocus value={query} onChange={e => setQuery(e.target.value)} placeholder={t("Type a skill name")}/></label>
      <div className="skill-suggestions">
        {!query.trim() && <small className="muted">{t("Popular skills")}</small>}
        {options.map(skill => <button type="button" key={skill} onClick={() => addSkill(skill)}>{skill}<Plus size={15}/></button>)}
        {!!query.trim() && !data.skills.some(s => s.toLocaleLowerCase() === query.trim().toLocaleLowerCase()) && <button type="button" onClick={() => addSkill(query)}>{t("Add custom skill")}: {query}<Plus size={15}/></button>}
        {!!query.trim() && !options.length && data.skills.some(s => s.toLocaleLowerCase() === query.trim().toLocaleLowerCase()) && <small>{t("Already selected")}</small>}
      </div>
      <div className="skill-editor-list">{names.map(skill => <div key={skill} className="skill-editor-row"><strong>{skill}</strong>
        <select aria-label={t("Skill level") + ": " + skill} value={selected[skill]} onChange={e => setSelected(current => ({ ...current, [skill]: e.target.value }))}>
          {["Basic", "Intermediate", "Advanced"].map(level => <option key={level} value={level}>{t(level)}</option>)}
        </select><button className="icon-button" aria-label={t("Remove skill") + ": " + skill} onClick={() => setSelected(current => Object.fromEntries(Object.entries(current).filter(([name]) => name !== skill)))}><Trash2 size={16}/></button>
      </div>)}</div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="modal-actions"><button className="button secondary" onClick={onClose}>{t("Cancel")}</button><button className="button primary" disabled={saving} onClick={() => void save()}>{saving ? t("Saving") : t("Save")}</button></div>
    </div>
  </Modal>
}

function ResumeEditor({ id, onClose }: { id: string; onClose: () => void }) {
  const { data, act } = useApp()
  const resume = data.actor.resumes.find(r => r.id === id)
  return <FormModal title={resume ? "Edit resume" : "New resume"} fields={[text("title", "Title", true), area("skills", "Skills, separated by commas"),
    { name: "primary", label: "Primary", type: "select", options: ["Yes", "No"] }]}
    initial={{ title: resume?.title || "", skills: (resume?.skills || data.actor.skills).join(", "), primary: resume?.primary ? "Yes" : "No" }}
    onClose={onClose} onSubmit={async v => { await act("resume", { ...v, id: resume?.id, skills: v.skills.split(",").map(s => s.trim()).filter(Boolean), primary: v.primary === "Yes" }) }}/>
}

export function EmployerPage() {
  const { data, act, t } = useApp()
  const location = useLocation()
  const navigate = useNavigate()
  const company = data.companies.find(c => c.owner_id === data.actor.id)
  const jobs = data.jobs.filter(j => j.company_id === company?.id)
  const [companyEdit, setCompanyEdit] = useState(false)
  const [jobTab, setJobTab] = useState("Active")
  const [inviteCandidate, setInviteCandidate] = useState<string | null>(null)
  const path = location.pathname
  const editId = path.match(/^\/employer\/jobs\/([^/]+)\/edit$/)?.[1]
  const editor = path === "/employer/jobs/new" || !!editId
  const selected = jobs.find(j => j.id === editId)
  if (data.actor.role !== "employer") return <Empty title="Choose an employer demo workspace"><Link to="/feed" className="button secondary">Return home</Link></Empty>
  const applications = data.applications.filter(a => jobs.some(j => j.id === a.job_id))
  const active = jobs.filter(j => j.status === "published")
  const drafts = jobs.filter(j => j.status === "draft")
  const unviewed = applications.filter(a => !a.viewed)
  let content: ReactNode
  if (editor) content = <JobEditor job={selected} companyId={company?.id} onDone={() => navigate("/employer/jobs")}/>
  else if (path === "/employer/company") content = <section className="card content-card company-dashboard-card">
    <div className="company-dashboard-brand">{company?.logo ? <img className="company-logo" src={company.logo} alt={company.name}/> : <CompanyMark name={company?.name || "Company"} size="lg"/>}<div><h2>{company?.name || t("Create company")}</h2>
      {company?.verified ? <span className="verified-company"><ShieldCheck size={15}/>{t("Verified company")}</span> : <span className="muted">{t("Verification pending")}</span>}</div>
      <button className="button secondary" onClick={() => setCompanyEdit(true)}><Pencil size={15}/>{t(company ? "Edit" : "Create company")}</button></div>
    {company && <><p className="company-description">{company.description || t("Add a description so candidates can learn about your company.")}</p>
      <div className="company-info-grid"><div><small>{t("Industry")}</small><strong>{company.industry || "—"}</strong></div>
        <div><small>{t("City")}</small><strong>{company.city || "—"}</strong></div>
        <div><small>{t("Company size")}</small><strong>{company.size || "—"}</strong></div>
        <div><small>{t("Website")}</small><strong>{company.website || "—"}</strong></div><div><small>{t("Contact email")}</small><strong>{company.contact_email || "—"}</strong></div><div><small>{t("Phone")}</small><strong>{company.contact_phone || "—"}</strong></div></div></>}
  </section>
  else if (path === "/employer/jobs") {
    const visibleJobs = jobs.filter(j => jobTab === "Active" ? j.status === "published" : jobTab === "Drafts" ? j.status === "draft" : ["closed", "hidden"].includes(j.status))
    content = <section className="card content-card employer-jobs-card"><div className="section-title"><div><h2>{t("My internships")}</h2><p className="muted">{t("Manage openings and review their activity.")}</p></div>
      <Link to="/employer/jobs/new" className="button primary"><Plus size={16}/>{t("Create internship")}</Link></div>
      <div className="tabs employer-job-tabs">{["Active", "Drafts", "Archive"].map(tab => <button key={tab} className={jobTab === tab ? "active" : ""} onClick={() => setJobTab(tab)}>{t(tab)}
        <b>{jobs.filter(j => tab === "Active" ? j.status === "published" : tab === "Drafts" ? j.status === "draft" : ["closed", "hidden"].includes(j.status)).length}</b></button>)}</div>
      {visibleJobs.length ? visibleJobs.map(j => <div className="employer-job-row" key={j.id}><div className="employer-job-main">
        <span className={`employer-job-status ${j.status}`}>{t(j.status)}</span><strong>{j.title}</strong>
        <small>{j.city} · {j.field} · {j.deadline ? t("Deadline") + " " + j.deadline : t("No deadline")}</small>
        <div className="employer-job-metrics"><span><UsersRound size={14}/>{applications.filter(a => a.job_id === j.id).length} {t("applications")}</span><span><Eye size={14}/>{j.views} {t("views")}</span></div>
      </div><div className="inline-actions">
        <Link to={`/employer/jobs/${j.id}/edit`} className="button secondary">{t("Edit")}</Link>
        <Link to={`/employer/candidates?job=${j.id}`} className="button secondary">{t("Candidates")}</Link>
        <button className="button secondary" onClick={() => void act("copy_job", { job: j.id }).catch(() => {})}>{t("Copy")}</button>
        {j.status === "published" && <button className="button secondary" onClick={() => void act("job_status", { job: j.id, status: "closed" }).catch(() => {})}>{t("Close")}</button>}
        {j.status === "draft" && <button className="button primary" onClick={() => void act("job_status", { job: j.id, status: "published" }).catch(() => {})}>{t("Publish")}</button>}
        {["closed", "hidden"].includes(j.status) && <span className="employer-job-archived"><Archive size={14}/>{t("Archived")}</span>}
      </div></div>) : <CareerEmpty icon={jobTab === "Archive" ? Archive : BriefcaseBusiness}
        title={t(jobTab === "Active" ? "No active internships" : jobTab === "Drafts" ? "No drafts yet" : "Archive is empty")}
        description={t(jobTab === "Active" ? "Publish an internship to start receiving applications." : "Internships in this section will appear here.")}>
        {jobTab !== "Archive" && <Link className="button primary" to="/employer/jobs/new"><Plus size={16}/>{t("Create internship")}</Link>}
      </CareerEmpty>}
    </section>
  }
  else if (path === "/employer/candidates") content = <>
    <section className="card content-card"><div className="section-title"><div><h2>{t("Candidates")}</h2><p className="muted">{t("Review applicants and move them through your hiring stages.")}</p></div>
      <span className="candidate-total">{applications.length} {t("candidates")}</span></div>
      <EmployerApplicationsTable applications={applications} jobs={jobs}/>
    </section>
    <section className="card content-card employer-directory"><div className="section-title"><div><h2>{t("Student directory")}</h2><p className="muted">{t("Find students and invite them to an internship.")}</p></div></div>
      {data.people.filter(p => p.role === "student" && p.open_to_work).slice(0, 20).map(p => <div className="list-entry" key={p.id}>
        <div className="inline-actions"><Avatar name={p.name} photo={p.photo} size="sm"/><Link to={`/in/${p.id}`}><strong>{p.name}</strong><p>{p.headline} · {p.city}</p></Link></div>
        <button className="button secondary" onClick={() => setInviteCandidate(p.id)} disabled={!active.length}><Mail size={15}/>{t("Invite")}</button>
      </div>)}
      {!data.people.some(p => p.role === "student" && p.open_to_work) && <CareerEmpty icon={UsersRound} title={t("No students available")} description={t("Students who are open to internships will appear here.")}/>}
    </section>
  </>
  else if (path === "/employer/analytics") content = <AnalyticsContent/>
  else content = <>
    <div className="employer-dashboard-hero"><div><span className="employer-kicker">{t("Employer workspace")}</span><h2>{t("Good to see you")}, {data.actor.name.split(" ")[0]}</h2>
      <p>{company?.name || t("Set up your company profile to get started.")}</p></div>
      <div className="inline-actions"><Link className="button secondary" to="/employer/company">{t("Company profile")} <ArrowRight size={15}/></Link>
        <Link className="button primary" to="/employer/jobs/new"><Plus size={16}/>{t("Create internship")}</Link></div></div>
    <div className="employer-stats">{[[t("Active internships"), active.length, BriefcaseBusiness], [t("Applications"), applications.length, UsersRound],
      [t("Unviewed"), unviewed.length, Mail]].map(([label, value, Icon]) => {
        const MetricIcon = Icon as typeof BriefcaseBusiness
        return <div key={String(label)}><span className="employer-stat-icon"><MetricIcon size={18}/></span><strong>{value as number}</strong><span>{label as string}</span></div>
      })}</div>
    <div className="employer-dashboard-grid"><section className="card content-card employer-today"><div className="section-title"><h2>{t("What to do today")}</h2><CalendarDays size={18}/></div>
      <Link to="/employer/candidates" className={`employer-task ${unviewed.length ? "needs-action" : ""}`}><span className="employer-task-check">{unviewed.length ? unviewed.length : <CheckCircle2 size={16}/>}</span>
        <span><strong>{unviewed.length ? t("Review new applications") : t("Applications are up to date")}</strong><small>{unviewed.length ? t("New applications are waiting for review.") : t("No new applications need review.")}</small></span><ArrowRight size={16}/></Link>
      <Link to="/employer/jobs" className={`employer-task ${drafts.length ? "needs-action" : ""}`}><span className="employer-task-check">{drafts.length ? drafts.length : <CheckCircle2 size={16}/>}</span>
        <span><strong>{drafts.length ? t("Finish internship drafts") : t("No drafts to finish")}</strong><small>{drafts.length ? t("Complete and publish your draft internships.") : t("Your internship listings are up to date.")}</small></span><ArrowRight size={16}/></Link>
    </section><section className="card content-card employer-shortcuts"><h2>{t("Quick actions")}</h2>
      <Link to="/employer/jobs/new"><span><Plus size={17}/></span><strong>{t("Create internship")}</strong><ArrowRight size={15}/></Link>
      <Link to="/employer/company"><span><Building2 size={17}/></span><strong>{t("Edit company profile")}</strong><ArrowRight size={15}/></Link>
      <Link to="/employer/candidates"><span><UsersRound size={17}/></span><strong>{t("View candidates")}</strong><ArrowRight size={15}/></Link>
    </section></div>
    <section className="card content-card employer-recent"><div className="section-title"><div><h2>{t("Recent applications")}</h2><p className="muted">{t("Latest activity across your internships.")}</p></div><Link className="text-link" to="/employer/candidates">{t("View all")} <ArrowRight size={15}/></Link></div>
      {applications.length ? <EmployerApplicationsTable applications={applications.slice(0, 5)} jobs={jobs}/> :
        <CareerEmpty icon={UsersRound} title={t("No applications yet")} description={t("When students apply, their profiles will appear here.")}>
          <Link to="/employer/jobs/new" className="button primary"><Plus size={16}/>{t("Create internship")}</Link></CareerEmpty>}
    </section>
  </>
  const pageTitle = editor ? (selected ? t("Edit internship") : t("Create internship")) :
    path === "/employer/company" ? t("Company profile") : path === "/employer/jobs" ? t("My internships") :
    path === "/employer/candidates" ? t("Candidates") : path === "/employer/analytics" ? t("Analytics") : t("Company dashboard")
  return <CareerPage title={pageTitle} description={editor ? t("Create an opportunity for students.") : company?.name || t("Employer workspace")}
    icon={editor ? BriefcaseBusiness : path === "/employer/candidates" ? UsersRound : path === "/employer/company" ? Building2 : BriefcaseBusiness}>
    {content}
    {companyEdit && <FormModal title={company ? t("Edit company profile") : t("Create company")} fields={[text("name", "Company name", true), text("industry", "Industry"), text("city", "City"), text("size", "Size"), text("website", "Website"), text("logo", "Logo URL"), text("contact_email", "Contact email"), text("contact_phone", "Phone"), area("description", "Description")]}
      initial={company ? { name: company.name, industry: company.industry, city: company.city, size: company.size, website: company.website, logo: company.logo || "", contact_email: company.contact_email || "", contact_phone: company.contact_phone || "", description: company.description } : {}}
      onClose={() => setCompanyEdit(false)} onSubmit={async v => { await act("company", { ...v, id: company?.id }) }}/>}
    {inviteCandidate && <FormModal title={t("Invite to an internship")} fields={[{ name: "job", label: "Internship", type: "select", options: active.map(j => j.id), optionLabels: active.map(j => j.title), required: true }]}
      initial={{ job: active[0]?.id || "" }} onClose={() => setInviteCandidate(null)}
      onSubmit={async v => { await act("invite", { person: inviteCandidate, job: v.job }) }}/>}
  </CareerPage>
}

function JobEditor({ job, companyId, onDone }: { job?: Job; companyId?: string; onDone: () => void }) {
  const { act, data, t } = useApp()
  const [values, setValues] = useState<Record<string, string>>({ title: job?.title || "", field: job?.field || "", city: job?.city || "Almaty",
    format: job?.format || "Hybrid", employment: job?.employment || "Part-time", stipend: String(job?.stipend ?? ""),
    description: job?.description || "", responsibilities: job?.responsibilities || "", deadline: job?.deadline || "",
    min_years: String(job?.min_years ?? 0), experience_text: job?.experience_text || "No previous experience required.",
    questions: job?.questions.join("\n") || "" })
  const [requirements, setRequirements] = useState<{ type: string; value: string; importance: string; level: string }[]>(
    job?.requirements.map(r => ({ type: r.type, value: Array.isArray(r.value) ? r.value.join(", ") : r.value, importance: r.importance,
      level: r.type === "language" ? r.level || "B1" : r.type === "skill" ? ["Basic", "Intermediate", "Advanced"].includes(r.level || "") ? r.level! : "Basic" : "" }))
      || [{ type: "skill", value: "", importance: "Required", level: "Basic" }])
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  async function save(status: string) {
    setBusy(true)
    try {
      await act("job", { ...values, id: job?.id, company: companyId, status, entry: Number(values.min_years) === 0,
        questions: values.questions.split("\n").filter(Boolean),
        requirements: requirements.filter(r => r.value.trim()).map(r => ({ type: r.type, value: r.type === "major" ? r.value.split(",").map(v => v.trim()) : r.value,
          importance: r.importance, ...(r.type === "major" ? {} : { level: r.level }) })) })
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
        <StyledSelect label={t("Requirement type")} value={r.type} onChange={v => setRequirements(requirements.map((x, n) => n === i ? { ...x, type: v, level: v === "language" ? "B1" : v === "skill" ? "Basic" : "" } : x))}
          options={["skill", "language", "major"].map(x => [x, x])}/>
        <input list={r.type === "skill" ? "internq-skill-options" : undefined} placeholder={t(r.type === "skill" ? "Choose a skill" : "Value")} value={r.value} onChange={e => setRequirements(requirements.map((x, n) => n === i ? { ...x, value: e.target.value } : x))}/>
        {i === 0 && <datalist id="internq-skill-options">{data.skills.map(skill => <option key={skill} value={skill}/>)}</datalist>}
        <StyledSelect label={t("Importance")} value={r.importance} onChange={v => setRequirements(requirements.map((x, n) => n === i ? { ...x, importance: v } : x))}
          options={["Required", "Preferred", "Optional", "Unspecified"].map(x => [x, x])}/>
        {r.type !== "major" && <StyledSelect label={t(r.type === "language" ? "Language level" : "Required skill level")} value={r.level} onChange={v => setRequirements(requirements.map((x, n) => n === i ? { ...x, level: v } : x))}
          options={(r.type === "language" ? ["A1", "A2", "B1", "B2", "C1", "C2"] : ["Basic", "Intermediate", "Advanced"]).map(x => [x, t(x)])}/>}
        <button type="button" className="icon-button" aria-label="Remove requirement" onClick={() => setRequirements(requirements.filter((_, n) => n !== i))}><Trash2 size={16}/></button></div>)}
      {!requirements.some(r => r.importance === "Required") && <small className="muted">No required items have been added.</small>}
      {requirements.filter(r => r.importance === "Required").length > 6 && <small className="form-error">More than six required items.</small>}
      {new Set(requirements.map(r => r.type + r.value.toLowerCase().trim())).size < requirements.length && <small className="form-error">Duplicate requirements found.</small>}
      <button type="button" className="button secondary align-start" onClick={() => setRequirements([...requirements, { type: "skill", value: "", importance: "Preferred", level: "Basic" }])}><Plus size={16}/> Add requirement</button>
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
    const response = await fetch("/api/v1/analytics")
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
  return <><div className="analytics-total-grid">{Object.entries(counts.totals).map(([label, n]) => <div className="card stat-card" key={label}>
    <span className="analytics-stat-mark"><BriefcaseBusiness size={17}/></span><strong>{n}</strong><small>{label}</small></div>)}</div>
    <section className="card content-card analytics-card"><h2>Match distribution</h2><div className="stat-grid">
      {["High", "Partial", "Low", "Unknown"].map(level => <div className="stat-card" key={level}><strong>{counts.bands[level] || 0}</strong><small>{level} match</small></div>)}</div></section>
    <section className="card content-card analytics-card"><h2>Most requested skills</h2>{chart.length ? <div className="chart-wrap">
      <Suspense fallback={<p>Loading chart…</p>}><SkillsChart data={chart}/></Suspense></div> : <Empty/>}</section>
    <section className="card content-card analytics-card"><h2>Application funnel</h2>{Object.entries(counts.applications).length ? Object.entries(counts.applications).map(([status, n]) =>
      <div className="list-entry" key={status}><span>{status}</span><strong>{n}</strong></div>) : <p className="analytics-empty-note">Application stages will appear here as candidates apply.</p>}</section>
    {counts.gaps.length > 0 && <section className="card content-card analytics-card"><h2>Skills to consider</h2>{counts.gaps.map(g =>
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
  const { act, t } = useApp()
  const [selected, setSelected] = useState("")
  const [params] = useSearchParams()
  const [stage, setStage] = useState("All")
  const [query, setQuery] = useState("")
  const [city, setCity] = useState("")
  const [skill, setSkill] = useState("")
  const filtered = applications.filter(a => (!params.get("job") || a.job_id === params.get("job")) &&
    (stage === "All" || a.status === stage) &&
    (!query || `${a.person_name} ${a.job_title}`.toLocaleLowerCase().includes(query.toLocaleLowerCase())) &&
    (!city || (a.person_city || "").toLocaleLowerCase().includes(city.toLocaleLowerCase())) &&
    (!skill || (a.candidate_skills || []).some(s => s.toLocaleLowerCase().includes(skill.toLocaleLowerCase()))))
  const app = applications.find(a => a.id === selected)
  if (!applications.length) return <Empty title="No applications yet"/>
  return <>
    <div className="candidate-filters">
      <label className="search-box"><Search size={16}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder={t("Search candidates")}/></label>
      <input aria-label={t("Filter by city")} value={city} onChange={e => setCity(e.target.value)} placeholder={t("City")}/>
      <input aria-label={t("Filter by skill")} value={skill} onChange={e => setSkill(e.target.value)} placeholder={t("Skill")}/>
    </div>
    <div className="candidate-stages">{["All", "Applied", "Shortlisted", "Interview", "Offer", "Rejected"].map(s =>
      <button className={stage === s ? "active" : ""} key={s} onClick={() => setStage(s)}>
        {t(s === "Applied" ? "New" : s === "Shortlisted" ? "Selected" : s === "Rejected" ? "Declined" : s)}
        <b>{applications.filter(a => s === "All" || a.status === s).length}</b>
      </button>)}</div>
    <div className="application-table" role="table" aria-label="Applications">
      <div className="application-table-head" role="row">{["Candidate", "Internship", "Match", "City", "Date", "Stage", "Actions"].map(h => <span role="columnheader" key={h}>{t(h)}</span>)}</div>
      {filtered.map(a => {
        const missing = (a.match_requirements || []).filter(r => r.type === "skill" && r.status !== "matched").map(r => Array.isArray(r.value) ? r.value.join(", ") : r.value)
        const needed = (a.match_requirements || []).filter(r => r.type === "skill").length
        const met = needed - missing.length
        return <div className="application-table-row" role="row" key={a.id}>
        <span role="cell" data-label={t("Candidate")}><Link to={`/in/${a.person_id}`}>{a.person_name}</Link>
          {a.current_score != null && <small className="candidate-fit">{t("Suitable")} {a.current_score}%</small>}
          {!!missing.length && <small className="candidate-missing">{t("Missing skills")}: {missing.join(", ")}</small>}</span>
        <span role="cell" data-label={t("Internship")}>{jobs.find(j => j.id === a.job_id)?.title || a.job_title}</span>
        <span role="cell" data-label={t("Match")}>{a.current_score != null ? a.current_score + "%" : "—"}{needed > 0 && <small>{met}/{needed} {t("skills")}</small>}</span>
        <span role="cell" data-label={t("City")}>{a.person_city || "—"}</span>
        <span role="cell" data-label={t("Date")}>{new Date(a.created_at).toLocaleDateString()}</span>
        <span role="cell" data-label={t("Stage")}><StatusBadge status={a.status}/></span>
        <span role="cell" data-label={t("Actions")}><button className="button secondary" onClick={() => {
          setSelected(a.id)
          if (!a.viewed) void act("view_application", { application: a.id }).catch(() => {})
        }}>{t("View")}</button></span>
      </div>})}
    </div>
    {!filtered.length && <CareerEmpty icon={Search} title={t("No candidates match")} description={t("Change the filters to see more candidates.")}/>}
    {app && <ApplicationDetail app={app} onClose={() => setSelected("")}/>}
  </>
}
