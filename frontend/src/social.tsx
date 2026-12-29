import { useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { Bell, BriefcaseBusiness, Check, ChevronRight, MessageCircle, Search, UserPlus, UsersRound, Inbox } from "lucide-react"
import { useApp } from "./api"
import { Avatar, CompanyMark, Empty, FormModal, PageHeading, Score } from "./ui"
import { PostCard } from "./feed"
import { CareerEmpty, CareerPage } from "./career-layout"

export function NetworkPage() {
  const { data, act, t } = useApp()
  const navigate = useNavigate()
  const [query, setQuery] = useState("")
  const [messageTo, setMessageTo] = useState<string | null>(null)
  const people = data.people.filter(p => p.id !== data.actor.id && p.name.toLowerCase().includes(query.toLowerCase()))
  const incoming = data.connections.filter(c => c.status === "Pending" && c.recipient_id === data.actor.id)
  const outgoing = data.connections.filter(c => c.status === "Pending" && c.sender_id === data.actor.id)
  function requests(title: string, items: typeof incoming, isIncoming: boolean) {
    return <section className="card content-card network-requests"><h2>{t(title)}</h2>
      {!items.length && <p>{t(isIncoming ? "No incoming requests" : "No sent requests")}</p>}
      {items.map(c => {
        const person = data.people.find(p => p.id === (isIncoming ? c.sender_id : c.recipient_id))
        return <div className="list-entry" key={c.id}><span>{person?.name || t("Profile")}</span><div className="inline-actions">
          {isIncoming ? ["Accepted", "Declined"].map(status => <button className="button secondary" key={status}
            onClick={() => void act("connection_reply", { id: c.id, status }).catch(() => {})}>{t(status === "Accepted" ? "Accept" : "Decline")}</button>) :
            <button className="button secondary" onClick={() => void act("connection_reply", { id: c.id, status: "Cancelled" }).catch(() => {})}>{t("Cancel request")}</button>}
        </div></div>
      })}
    </section>
  }
  return <><PageHeading title={t("Your network")}/>
    <div className="network-request-grid">{requests("Incoming requests", incoming, true)}{requests("Sent requests", outgoing, false)}</div>
    <label className="search-box network-search"><Search size={17}/><input placeholder={t("Find a person")} value={query} onChange={e => setQuery(e.target.value)}/></label>
    <div className="network-person-list">{people.map(p => {
      const connection = data.connections.find(c => (c.sender_id === p.id || c.recipient_id === p.id) && c.status !== "Declined" && c.status !== "Cancelled")
      return <article className="card network-person" key={p.id}>
        <Avatar name={p.name} photo={p.photo} size="lg"/>
        <div className="network-person-info"><Link to={`/in/${p.id}`}><h3>{p.name}</h3></Link><p>{p.headline}</p><small>{p.city}</small></div>
        <div className="network-actions"><button className="button secondary" disabled={!!connection} onClick={() => void act("connect", { person: p.id }).catch(() => {})}>
          {connection ? <><Check size={15}/> {t(connection.status === "Accepted" ? "Connected" : "Pending")}</> : <><UserPlus size={15}/> {t("Connect")}</>}</button>
          <button className="button secondary" onClick={() => setMessageTo(p.id)}><MessageCircle size={16}/> {t("Message")}</button>
          <button className={`button secondary ${data.following.includes(p.id) ? "is-selected" : ""}`}
            onClick={() => void act("follow", { person: p.id }).catch(() => {})}><UsersRound size={16}/> {t("Follow")}</button></div>
      </article>
    })}</div>
    {!people.length && <Empty title={t(query ? "No results found" : "No people yet")}/>}
    {messageTo && <FormModal title={t("Message")} fields={[{ name: "body", label: "Message", type: "textarea", required: true }]}
      onClose={() => setMessageTo(null)} submitLabel={t("Send")} onSubmit={async v => {
        const result = await act("message", { person: messageTo, body: v.body }); navigate("/messaging/" + result.id)
      }}/>}
  </>
}

export function NotificationsPage() {
  const { data, act, t } = useApp()
  const [tab, setTab] = useState("All")
  const notices = data.notifications.filter(n => tab === "All" || n.category === tab.toLowerCase())
  const unread = data.notifications.filter(n => !n.read).length
  return <CareerPage title={t("Notifications")} description={t("Stay up to date with messages and activity.")} icon={Bell}>
    <div className="notifications-toolbar"><div className="notification-count"><span className="section-icon"><Inbox size={18}/></span>
      <span><strong>{unread}</strong><small>{t("Unread notifications")}</small></span></div>
      {unread > 0 && <button className="button secondary" onClick={() => void act("read_notifications").catch(() => {})}><Check size={16}/> {t("Mark all as read")}</button>}</div>
    <div className="card content-card notifications-card"><div className="tabs">{["All", "Jobs", "Network", "Posts", "Messages"].map(x =>
      <button className={tab === x ? "active" : ""} key={x} onClick={() => setTab(x)}>{x}</button>)}</div>
      {notices.map(n => <Link className={`notification-row ${!n.read ? "unread" : ""}`} key={n.id} to={n.path || "/feed"}>
        <span className="section-icon">{n.category === "jobs" ? <BriefcaseBusiness size={17}/> : n.category === "messages" ? <MessageCircle size={17}/> : <Bell size={17}/>}</span>
        <span><strong>{n.text}</strong><small>{new Date(n.at).toLocaleString()}</small></span><ChevronRight size={16}/></Link>)}
      {!notices.length && <CareerEmpty icon={Inbox} title={t(tab === "All" ? "No notifications yet" : "No notifications in this category")}
        description={t(tab === "All" ? "New messages and activity will show up here." : "Try another category to see more activity.")}/>}</div>
  </CareerPage>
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
