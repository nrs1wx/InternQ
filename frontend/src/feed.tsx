import { useState } from "react"
import { Link } from "react-router-dom"
import { ArrowRight, Bookmark, BriefcaseBusiness, ChartNoAxesCombined, ChevronRight, ClipboardList, Heart, MessageCircle, Plus, UsersRound, Pencil, MoreHorizontal } from "lucide-react"
import { useApp } from "./api"
import { Avatar, FormModal, JobMini, Modal, SectionTitle, relativeTime, StyledSelect, type Field } from "./ui"
import type { Post } from "./types"

function ProfileCard() {
  const { data, t } = useApp()
  const profile = data.actor
  const filled = [profile.headline, profile.city, profile.about, profile.education.length, profile.skills.length, Object.keys(profile.languages).length, Object.keys(profile.preferences).length].filter(Boolean).length
  const percent = Math.round(filled / 7 * 100)
  return <aside className="feed-left">
    <section className="card profile-card">
      <div className="profile-cover" aria-hidden="true"/>
      <div className="profile-card-body"><Avatar name={profile.name} size="xl"/>
        <Link to="/in/me" className="profile-name">{profile.name}</Link><p>{profile.headline || profile.role}</p>
        <span className="profile-location">{profile.city}, Kazakhstan</span>
        <div className="completion"><div><span>{t("Profile completeness")}</span><strong>{percent}%</strong></div>
          <div className="progress-track"><i style={{ width: percent + "%" }}/></div></div>
        <Link className="profile-view" to="/in/me">{t("View profile")} <ChevronRight size={15}/></Link>
      </div>
    </section>
    <section className="card quick-links">
      <Link to="/saved"><Bookmark size={17}/><span>{t("Saved internships")}</span><b>{Object.values(data.activity).filter(a => a.saved).length}</b></Link>
      <Link to="/applications"><ClipboardList size={17}/><span>{t("Applications")}</span><b>{data.applications.length}</b></Link>
      <Link to="/analytics"><ChartNoAxesCombined size={17}/><span>{t("Analytics")}</span><ChevronRight size={14}/></Link>
    </section>
    <div className="side-foot">InternQ · Kazakhstan</div>
  </aside>
}

function Recommendations() {
  const { data, t } = useApp()
  const jobs = data.jobs.filter(j => j.status === "published" && !data.activity[j.id]?.hidden)
    .sort((a, b) => (b.match?.score ?? -1) - (a.match?.score ?? -1)).slice(0, 4)
  return <aside className="feed-right">
    <section className="card recommendation-card">
      <div className="recommend-head"><span className="section-icon"><BriefcaseBusiness size={17}/></span>
        <div><h2>{t("Recommended for you")}</h2><p>Based on your profile</p></div></div>
      <div className="recommend-list">{jobs.map(job => <JobMini key={job.id} job={job}/>)}</div>
      <Link to="/jobs" className="recommend-footer">{t("View all")} {t("Internships")} <ArrowRight size={15}/></Link>
    </section>
    <section className="card people-card"><div className="recommend-head"><span className="section-icon teal"><UsersRound size={17}/></span>
      <div><h2>{t("Your network")}</h2><p>Connect with your community</p></div></div>
      {data.people.filter(p => p.id !== data.actor.id && p.role === "student").slice(1, 3).map(p =>
        <Link className="person-mini" key={p.id} to={`/in/${p.id}`}><Avatar name={p.name} size="sm" tone={2}/><span><strong>{p.name}</strong><small>{p.headline}</small></span><ChevronRight size={15}/></Link>)}
      <Link className="recommend-footer" to="/network">{t("Network")} <ArrowRight size={15}/></Link>
    </section>
  </aside>
}

export function PostCard({ post }: { post: Post }) {
  const { data, act, t } = useApp()
  const [comment, setComment] = useState(false)
  const [commentBody, setCommentBody] = useState("")
  const [edit, setEdit] = useState(false)
  const [menu, setMenu] = useState(false)
  return <article className="card post-card">
    <div className="post-head"><Link to={`/in/${post.author_id}`}><Avatar name={post.author} photo={post.author_photo} tone={2}/></Link>
      <div><Link className="post-author" to={`/in/${post.author_id}`}>{post.author}</Link><p>{post.headline} · {relativeTime(post.created_at)}</p></div>
      {post.author_id === data.actor.id && <div className="post-menu"><button className="icon-button" onClick={() => setMenu(!menu)} aria-label="Post options"><MoreHorizontal size={19}/></button>
        {menu && <div className="small-menu"><button onClick={() => { setEdit(true); setMenu(false) }}><Pencil size={14}/> {t("Edit")}</button>
          <button onClick={() => { if (window.confirm("Delete this post?")) void act("delete_post", { id: post.id }).catch(() => {}); setMenu(false) }}>{t("Delete")}</button></div>}</div>}
    </div>
    <p className="post-body">{post.body}</p>
    <div className="post-stats"><span><Heart size={13}/> {post.likes}</span><button onClick={() => setComment(true)}>{post.comments.length} {t("Comments")}</button></div>
    <div className="post-actions"><button className={post.reaction ? "selected" : ""} onClick={() => void act("react", { post: post.id }).catch(() => {})}><Heart size={17}/> {t("Like")}</button>
      <button onClick={() => setComment(true)}><MessageCircle size={17}/> {t("Comment")}</button></div>
    {comment && <Modal title={t("Comments")} onClose={() => setComment(false)}><div className="apply-content">
      {post.comments.map(c => <div className="list-entry" key={c.id}><div className="inline-actions"><Avatar name={c.author} photo={c.author_photo} size="sm"/><div><strong>{c.author}</strong><p>{c.body}</p></div></div></div>)}
      <form className="form-stack lab-form" onSubmit={async e => {
        e.preventDefault()
        try { await act("comment", { body: commentBody, post: post.id }); setCommentBody("") } catch { return }
      }}><label className="field"><span>{t("Comment")}</span><textarea required maxLength={2000} value={commentBody} onChange={e => setCommentBody(e.target.value)}/></label>
        <button className="button primary align-start">{t("Send")}</button></form></div></Modal>}
    {edit && <FormModal title={t("Edit")} initial={{ body: post.body }} fields={[{ name: "body", label: "Post", type: "textarea", required: true, max: 3000 }]}
      onClose={() => setEdit(false)} onSubmit={async v => { await act("edit_post", { ...v, id: post.id }) }}/>}
  </article>
}

export function FeedPage() {
  const { data, act, t } = useApp()
  const [compose, setCompose] = useState(false)
  const [limit, setLimit] = useState(8)
  const [sort, setSort] = useState("Recent")
  const fields: Field[] = [{ name: "body", label: "Post", type: "textarea", required: true, max: 3000, placeholder: t("Share an update with your network...") },
    { name: "visibility", label: "Visibility", type: "select", options: ["All", "Connections"] }]
  const posts = [...data.posts].sort((a, b) => sort === "Popular" ? b.likes - a.likes : b.created_at.localeCompare(a.created_at))
  return <>
    <div className="feed-grid"><ProfileCard/><div className="feed-center">
      {data.actor.role === "employer" && <Link to="/employer" className="employer-banner"><BriefcaseBusiness size={20}/> {t("Company dashboard")} <ArrowRight size={17}/></Link>}
      <section className="card composer"><div className="composer-row"><Avatar name={data.actor.name}/>
        <button className="compose-trigger" onClick={() => setCompose(true)}>{t("Share an update with your network...")}</button></div>
        <div className="composer-bottom"><button onClick={() => setCompose(true)}><Pencil size={16}/> {t("Create a post")}</button>
          <button className="compose-plus" aria-label={t("Create a post")} onClick={() => setCompose(true)}><Plus size={17}/></button></div></section>
      <div className="feed-section-heading"><SectionTitle title={t("Recent activity")}/><StyledSelect label="Sort posts" value={sort} onChange={setSort} options={[["Recent", t("Recent")], ["Popular", t("Popular")]]}/></div>
      {!posts.length && <div className="card content-card"><h2>{t("No posts yet")}</h2><p>{t("Share the first update with your community.")}</p></div>}
      {posts.slice(0, limit).map(p => <PostCard key={p.id} post={p}/>)}
      {limit < posts.length && <button className="button secondary load-more" onClick={() => setLimit(limit + 8)}>Load more <ChevronRight size={16}/></button>}
    </div><Recommendations/></div>
    {compose && <FormModal title={t("Create a post")} fields={fields} initial={{ visibility: "All" }} onClose={() => setCompose(false)}
      onSubmit={async v => { await act("post", v) }} submitLabel={t("Post")}/>}
  </>
}
