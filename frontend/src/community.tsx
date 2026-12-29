import { useState } from "react"
import { Link } from "react-router-dom"
import { CalendarDays, MessageCircle, Plus, UsersRound, Compass, Sparkles } from "lucide-react"
import { useApp } from "./api"
import { FormModal, Modal, PageHeading, type Field } from "./ui"
import { CareerEmpty } from "./career-layout"

const field = (name: string, label: string, type: Field["type"] = "text"): Field => ({ name, label, type, required: true })

export function CommunityPage() {
  const { data, act } = useApp()
  const c = data.community
  const [tab, setTab] = useState("Groups")
  const [form, setForm] = useState<{ title: string; fields: Field[]; action: string; extra?: Record<string, unknown> } | null>(null)
  const [group, setGroup] = useState("")
  const selected = c.groups.find(g => g.id === group)
  function open(action: string, title: string, fields: Field[], extra?: Record<string, unknown>) { setForm({ action, title, fields, extra }) }
  function create() {
    if (tab === "Groups") open("group_create", "Create group", [field("name", "Group name"), field("description", "Description", "textarea")])
    if (tab === "Events") open("event_create", "Create event", [field("title", "Event title"), field("starts", "Start", "datetime-local"), field("location", "Location"), field("description", "Description", "textarea")])
    if (tab === "Topics") open("tag_follow", "Follow a topic", [field("tag", "Hashtag")])
    if (tab === "Templates") open("template", "New message template", [field("title", "Title"), field("body", "Message", "textarea")])
    if (tab === "Reviews") open("review", "Write a company review", [
      { ...field("company", "Company", "select"), options: data.companies.map(x => x.name) },
      { ...field("rating", "Rating", "select"), options: ["5", "4", "3", "2", "1"] },
      field("pros", "Pros", "textarea"), field("cons", "Cons", "textarea")])
  }
  const emptyCopy: Record<string, [string, string]> = {
    Groups: ["No groups yet", "Create a group or check back when your community starts growing."],
    Events: ["No events yet", "Professional events and meetups will appear here."],
    Topics: ["No topics followed", "Follow topics to keep up with conversations in your field."],
    Recommendations: ["No recommendations yet", "Recommendations you request or receive will appear here."],
    Reviews: ["No reviews yet", "Company reviews from your community will appear here."],
    Templates: ["No templates yet", "Save message templates you use often."]
  }
  return <div className="community-page">
    <PageHeading eyebrow="Community" title="Community spaces" subtitle="Explore groups, events and professional recommendations."/>
    <section className="card content-card community-card"><div className="community-intro">
      <span className="community-intro-mark"><Sparkles size={21}/></span>
      <div><strong>Grow your professional circle</strong><p>Find people, share knowledge and discover opportunities together.</p></div>
    </div><div className="tabs">{["Groups", "Events", "Topics", "Recommendations", "Reviews", "Templates"].map(x =>
      <button key={x} className={tab === x ? "active" : ""} onClick={() => setTab(x)}>{x}</button>)}</div>
      {tab !== "Recommendations" && <button className="button primary align-start" onClick={create}><Plus size={16}/>{tab === "Topics" ? "Follow topic" : "Add " + tab.slice(0, -1).toLowerCase()}</button>}
      {tab === "Groups" && <div className="simple-grid">{c.groups.map(g => <article className="card content-card" key={g.id}><UsersRound size={20}/><h3>{g.name}</h3>
        <p>{g.description}</p><small className="muted">{g.members} members</small><div className="inline-actions">
          <button className="button secondary" onClick={() => void act("group_join", { id: g.id }).catch(() => {})}>{g.joined ? "Leave" : "Join"}</button>
          <button className="text-link" onClick={() => setGroup(g.id)}>Discussion</button></div></article>)}</div>}
      {tab === "Events" && c.events.map(e => <div className="list-entry" key={e.id}><div><h3>{e.title}</h3><p>{new Date(e.starts).toLocaleString()} · {e.location}</p><p>{e.description}</p></div>
        <button className="button secondary" onClick={() => void act("event_join", { id: e.id }).catch(() => {})}><CalendarDays size={15}/>{e.joined ? "Cancel RSVP" : "Attend"}</button></div>)}
      {tab === "Topics" && <div className="tags">{c.tags.map(tag => <div className="inline-actions" key={tag}>
        <Link className="tag" to={"/search?q=" + encodeURIComponent("#" + tag)}>#{tag}</Link>
        <button className="text-link" onClick={() => void act("tag_follow", { tag }).catch(() => {})}>Unfollow</button></div>)}</div>}
      {tab === "Recommendations" && c.recommendations.map(r => <div className="list-entry" key={r.id}><div>
        <h3>{r.writer} → {r.requester}</h3><p>{r.status} · {r.body}</p></div>
        {!r.is_requester && r.status === "Requested" && <button className="button secondary" onClick={() => open("recommend_write", "Write recommendation", [field("body", "Recommendation", "textarea")], { id: r.id })}>Write</button>}
        {r.is_requester && r.status === "Written" && <div className="inline-actions">{[true, false].map(accept =>
          <button key={String(accept)} className="button secondary" onClick={() => void act("recommend_accept", { id: r.id, accept }).catch(() => {})}>{accept ? "Accept" : "Hide"}</button>)}</div>}</div>)}
      {tab === "Reviews" && c.reviews.map(r => <div className="list-entry" key={r.id}><div><h3>{r.company} · {r.rating}/5</h3>
        <p>Pros · {r.pros}</p><p>Cons · {r.cons}</p><p>{r.status} {r.response && "· " + r.response}</p></div></div>)}
      {tab === "Templates" && c.templates.map(t => <div className="list-entry" key={t.id}><div><strong>{t.title}</strong><p>{t.body}</p></div>
        <button className="button secondary" onClick={() => void act("delete_template", { id: t.id }).catch(() => {})}>Delete</button></div>)}
      {((tab === "Groups" && !c.groups.length) || (tab === "Events" && !c.events.length) || (tab === "Topics" && !c.tags.length) ||
        (tab === "Recommendations" && !c.recommendations.length) || (tab === "Reviews" && !c.reviews.length) || (tab === "Templates" && !c.templates.length)) &&
        <CareerEmpty icon={tab === "Events" ? CalendarDays : tab === "Groups" ? UsersRound : Compass}
          title={emptyCopy[tab][0]} description={emptyCopy[tab][1]}/>}
    </section>
    {selected && <Modal title={selected.name} onClose={() => setGroup("")}><div className="apply-content">
      {selected.posts.map(p => <div className="list-entry" key={p.id}><div><strong>{p.author}</strong><p>{p.body}</p></div></div>)}
      {selected.joined && <button className="button primary align-start" onClick={() => open("group_post", "Write to group", [field("body", "Post", "textarea")], { id: selected.id })}><MessageCircle size={16}/> Write a post</button>}
    </div></Modal>}
    {form && <FormModal title={form.title} fields={form.fields} onClose={() => setForm(null)} onSubmit={async values => {
      const payload = { ...values, ...form.extra }
      if (form.action === "review") payload.company = data.companies.find(x => x.name === values.company)?.id || ""
      await act(form.action, payload)
    }}/>}
  </div>
}

export function ExternalApplications() {
  const { data, act, t } = useApp()
  const [edit, setEdit] = useState<string | null>(null)
  const current = data.community.external.find(a => a.id === edit)
  return <section className="card content-card narrow"><div className="section-title"><h2>{t("External applications")}</h2>
    <button className="button secondary" onClick={() => setEdit("new")}><Plus size={15}/> {t("Add")}</button></div>
    {!data.community.external.length && <p className="external-hint">{t("Track applications sent outside InternQ.")}</p>}
    {data.community.external.map(a => <div className="list-entry" key={a.id}><div><strong>{a.title}</strong><p>{a.company} · {a.source} · {a.status}</p></div>
      <div className="inline-actions"><button className="button secondary" onClick={() => setEdit(a.id)}>Edit</button>
        <button className="button secondary" onClick={() => void act("delete_external", { id: a.id }).catch(() => {})}>Delete</button></div></div>)}
    {edit && <FormModal title="External application" initial={current ? { ...current } : { status: "Applied" }}
      fields={[field("title", "Position"), field("company", "Company"), field("source", "Source"),
        { name: "status", label: "Status", type: "select", options: ["Applied", "Shortlisted", "Interview", "Offer", "Accepted", "Declined", "Rejected", "Withdrawn"] },
        { name: "notes", label: "Notes", type: "textarea" }]}
      onClose={() => setEdit(null)} onSubmit={async v => { await act("external", { ...v, id: current?.id }) }}/>}
  </section>
}
