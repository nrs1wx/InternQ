import { useState, type FormEvent } from "react"
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom"
import { Bell, BriefcaseBusiness, Check, ChevronRight, MessageCircle, Search, Send, UserPlus, UsersRound } from "lucide-react"
import { useApp } from "./api"
import { Avatar, CompanyMark, Empty, FormModal, Modal, PageHeading, Score } from "./ui"
import { PostCard } from "./feed"

export function NetworkPage() {
  const { data, act, t } = useApp()
  const navigate = useNavigate()
  const [query, setQuery] = useState("")
  const [messageTo, setMessageTo] = useState<string | null>(null)
  const people = data.people.filter(p => p.id !== data.actor.id && p.name.toLowerCase().includes(query.toLowerCase()))
  const pending = data.connections.filter(c => c.status === "Pending")
  return <><PageHeading eyebrow="Community" title={t("Your network")} subtitle="Find people and build your professional connections."/>
    {pending.length > 0 && <section className="card content-card"><h2>Connection requests</h2>{pending.map(c => {
      const incoming = c.recipient_id === data.actor.id
      const person = data.people.find(p => p.id === (incoming ? c.sender_id : c.recipient_id))
      return <div className="list-entry" key={c.id}><span>{person?.name}</span><div className="inline-actions">
        {incoming ? ["Accepted", "Declined"].map(status => <button className="button secondary" key={status} onClick={() => void act("connection_reply", { id: c.id, status }).catch(() => {})}>{status}</button>) :
        <button className="button secondary" onClick={() => void act("connection_reply", { id: c.id, status: "Cancelled" }).catch(() => {})}>Cancel request</button>}</div></div>
    })}</section>}
    <label className="search-box network-search"><Search size={17}/><input placeholder="Find a person" value={query} onChange={e => setQuery(e.target.value)}/></label>
    <div className="people-grid">{people.map((p, i) => {
      const connection = data.connections.find(c => (c.sender_id === p.id || c.recipient_id === p.id) && c.status !== "Declined" && c.status !== "Cancelled")
      return <article className="card network-card" key={p.id}><div className={`network-cover cover-${i % 6}`}/><Avatar name={p.name} size="lg" tone={i}/>
        <Link to={`/in/${p.id}`}><h3>{p.name}</h3></Link><p>{p.headline}</p><small>{p.city}</small>
        <div className="network-actions"><button className="button secondary" disabled={!!connection} onClick={() => void act("connect", { person: p.id }).catch(() => {})}>
          {connection ? <><Check size={15}/> {connection.status}</> : <><UserPlus size={15}/> {t("Connect")}</>}</button>
          <button className="icon-button bordered" aria-label={"Message " + p.name} onClick={() => setMessageTo(p.id)}><MessageCircle size={16}/></button>
          <button className={`icon-button bordered ${data.following.includes(p.id) ? "is-selected" : ""}`} aria-label={"Follow " + p.name}
            onClick={() => void act("follow", { person: p.id }).catch(() => {})}><UsersRound size={16}/></button></div></article>
    })}</div>
    {!people.length && <Empty title={t("No results found")}/>}
    {messageTo && <FormModal title={t("Message")} fields={[{ name: "body", label: "Message", type: "textarea", required: true }]}
      onClose={() => setMessageTo(null)} submitLabel={t("Send")} onSubmit={async v => {
        const result = await act("message", { person: messageTo, body: v.body }); navigate("/messaging/" + result.id)
      }}/>}
  </>
}

export function MessagesPage() {
  const { id } = useParams()
  const { data, act, t } = useApp()
  const navigate = useNavigate()
  const [body, setBody] = useState("")
  const [search, setSearch] = useState("")
  const [newMessage, setNewMessage] = useState(false)
  const [recipient, setRecipient] = useState("")
  const thread = data.threads.find(t => t.id === id) || (!id ? data.threads[0] : undefined)
  async function send(e: FormEvent) {
    e.preventDefault()
    if (!body.trim() || !thread) return
    try { await act("message", { person: thread.other_id, body }); setBody("") } catch { return }
  }
  return <><PageHeading title={t("Messages")} eyebrow="Community" action={<button className="button primary" onClick={() => setNewMessage(true)}><MessageCircle size={16}/> New message</button>}/>
    <div className="card messaging-layout"><aside className="thread-list"><label className="search-box"><Search size={16}/><input placeholder="Search conversations" value={search} onChange={e => setSearch(e.target.value)}/></label>
      {data.threads.filter(t => t.other.toLowerCase().includes(search.toLowerCase())).map(t => <Link key={t.id} className={`thread-item ${thread?.id === t.id ? "active" : ""}`} to={`/messaging/${t.id}`}>
        <Avatar name={t.other} size="sm"/><span><strong>{t.other}</strong><small>{t.messages.at(-1)?.body || "Conversation"}</small></span></Link>)}</aside>
      <section className="conversation">{thread ? <><div className="conversation-head"><Avatar name={thread.other} size="sm"/><Link to={`/in/${thread.other_id}`}><strong>{thread.other}</strong></Link></div>
        <div className="message-list">{thread.messages.map(m => <div key={m.id} className={`message-bubble ${m.sender_id === data.actor.id ? "mine" : ""}`}><p>{m.body}</p>
          <small>{new Date(m.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</small></div>)}</div>
        <form className="message-compose" onSubmit={send}><input placeholder={t("Write a message...")} value={body} onChange={e => setBody(e.target.value)}/>
          <button className="button primary" disabled={!body.trim()} aria-label={t("Send")}><Send size={17}/></button></form></> : <Empty title="Select a conversation"/>}</section></div>
    {newMessage && <Modal title="New message" onClose={() => { setNewMessage(false); setRecipient("") }}>
      <form className="form-stack" onSubmit={async e => {
        e.preventDefault()
        const form = new FormData(e.currentTarget)
        try {
          const result = await act("message", { person: recipient, body: String(form.get("body") || "") })
          setNewMessage(false); setRecipient(""); navigate("/messaging/" + result.id)
        } catch { return }
      }}>
        <label className="field"><span>Recipient</span><select required value={recipient} onChange={e => setRecipient(e.target.value)}>
          <option value="">Choose a person</option>{data.people.filter(p => p.id !== data.actor.id).map(p =>
            <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label className="field"><span>Message</span><textarea name="body" required maxLength={4000}/></label>
        <div className="modal-actions"><button className="button secondary" type="button" onClick={() => setNewMessage(false)}>Cancel</button>
          <button className="button primary">{t("Send")}</button></div>
      </form></Modal>}
  </>
}

export function NotificationsPage() {
  const { data, act, t } = useApp()
  const [tab, setTab] = useState("All")
  const notices = data.notifications.filter(n => tab === "All" || n.category === tab.toLowerCase())
  return <><PageHeading title={t("Notifications")} eyebrow="Community" action={<button className="button secondary" onClick={() => void act("read_notifications").catch(() => {})}><Check size={16}/> {t("Mark all as read")}</button>}/>
    <div className="card content-card narrow"><div className="tabs">{["All", "Jobs", "Network", "Posts", "Messages"].map(x =>
      <button className={tab === x ? "active" : ""} key={x} onClick={() => setTab(x)}>{x}</button>)}</div>
      {notices.map(n => <Link className={`notification-row ${!n.read ? "unread" : ""}`} key={n.id} to={n.path || "/feed"}>
        <span className="section-icon">{n.category === "jobs" ? <BriefcaseBusiness size={17}/> : n.category === "messages" ? <MessageCircle size={17}/> : <Bell size={17}/>}</span>
        <span><strong>{n.text}</strong><small>{new Date(n.at).toLocaleString()}</small></span><ChevronRight size={16}/></Link>)}
      {!notices.length && <Empty/>}</div></>
}

export function SearchPage() {
  const { data, t } = useApp()
  const [params, setParams] = useSearchParams()
  const [tab, setTab] = useState("Internships")
  const q = params.get("q") || ""
  const matches = (s: string) => s.toLowerCase().includes(q.toLowerCase())
  const jobs = data.jobs.filter(j => j.status === "published" && matches(j.title + " " + j.company_name))
  const people = data.people.filter(p => matches(p.name + " " + p.headline))
  const companies = data.companies.filter(c => matches(c.name))
  const posts = data.posts.filter(p => matches(p.body))
  return <><PageHeading title={t("Search")} eyebrow="Community"/><section className="card content-card narrow">
    <label className="search-box"><Search size={18}/><input autoFocus placeholder={t("Search InternQ")} value={q} onChange={e => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })}/></label>
    <div className="tabs">{["Internships", "People", "Companies", "Posts"].map(x => <button key={x} className={tab === x ? "active" : ""} onClick={() => setTab(x)}>{t(x)}</button>)}</div>
    {q && tab === "Internships" && jobs.map(j => <Link className="person-mini" key={j.id} to={`/jobs/${j.id}`}><CompanyMark name={j.company_name}/><span><strong>{j.title}</strong><small>{j.company_name}</small></span><Score score={j.match?.score}/></Link>)}
    {q && tab === "People" && people.map(p => <Link className="person-mini" key={p.id} to={`/in/${p.id}`}><Avatar name={p.name}/><span><strong>{p.name}</strong><small>{p.headline}</small></span></Link>)}
    {q && tab === "Companies" && companies.map(c => <Link className="person-mini" key={c.id} to={`/companies/${c.id}`}><CompanyMark name={c.name}/><span><strong>{c.name}</strong><small>{c.industry}</small></span></Link>)}
    {q && tab === "Posts" && posts.slice(0, 20).map(p => <PostCard key={p.id} post={p}/>)}
    {(!q || (tab === "Internships" && !jobs.length) || (tab === "People" && !people.length) || (tab === "Companies" && !companies.length) || (tab === "Posts" && !posts.length)) && <Empty title={q ? t("No results found") : "Enter a search term"}/>}
  </section></>
}
