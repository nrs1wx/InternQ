import { useState } from "react"
import { Link } from "react-router-dom"
import { ArrowRight, Bookmark, BriefcaseBusiness, ChartNoAxesCombined, Check, ChevronRight, ClipboardList, Heart, MessageCircle, Plus, Sparkles, UsersRound, Pencil, MoreHorizontal } from "lucide-react"
import { useApp } from "./api"
import { Avatar, FormModal, JobMini, Modal, PageHeading, SectionTitle, type Field } from "./ui"
import type { Post } from "./types"

export function HeroArtwork({ score }: { score?: number | null }) {
  return <div className="hero-art" aria-hidden="true">
    <svg viewBox="0 0 300 220" fill="none" preserveAspectRatio="xMidYMid meet">
      <defs>
        <linearGradient id="orbit" x1="0" y1="200" x2="280" y2="10" gradientUnits="userSpaceOnUse"><stop stopColor="#9477ff" stopOpacity=".1"/><stop offset=".55" stopColor="#c3b5ff" stopOpacity=".85"/><stop offset="1" stopColor="#7ce2ff"/></linearGradient>
        <linearGradient id="tile" x1="100" y1="30" x2="235" y2="190" gradientUnits="userSpaceOnUse"><stop stopColor="#a696ff"/><stop offset="1" stopColor="#5140bb"/></linearGradient>
      </defs>
      <g stroke="url(#orbit)" strokeWidth="1.15">
        <ellipse cx="171" cy="113" rx="128" ry="54" transform="rotate(-35 171 113)"/>
        <ellipse cx="171" cy="113" rx="118" ry="48" transform="rotate(-23 171 113)"/>
        <ellipse cx="171" cy="113" rx="112" ry="43" transform="rotate(-11 171 113)"/>
        <ellipse cx="171" cy="113" rx="106" ry="42" transform="rotate(2 171 113)"/>
        <ellipse cx="171" cy="113" rx="104" ry="45" transform="rotate(15 171 113)"/>
        <ellipse cx="171" cy="113" rx="108" ry="49" transform="rotate(29 171 113)"/>
        <ellipse cx="171" cy="113" rx="117" ry="53" transform="rotate(43 171 113)"/>
      </g>
      <g transform="rotate(-11 167 107)">
        <rect x="109" y="49" width="111" height="111" rx="17" fill="#34227e" fillOpacity=".65" stroke="#b1a5ff" strokeOpacity=".65"/>
        <rect x="115" y="43" width="111" height="111" rx="17" fill="url(#tile)" stroke="#d6ceff" strokeOpacity=".9"/>
        <rect x="129" y="58" width="28" height="25" rx="7" fill="#ece8ff" fillOpacity=".9"/>
        <path d="M135 68h16m-12-4v13m8-13v13" stroke="#6954d6" strokeWidth="2" strokeLinecap="round"/>
        <path d="M130 97h65m-65 9h48" stroke="#e6dfff" strokeOpacity=".75" strokeWidth="4" strokeLinecap="round"/>
        <path d="M130 134l15-11 12 5 20-16 17 7 15-16" stroke="#b2f3ff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      </g>
      <circle cx="70" cy="128" r="4" fill="#b6a5ff"/><circle cx="256" cy="63" r="4" fill="#85e3ff"/>
      <path d="M88 42v12m-6-6h12M242 169v10m-5-5h10" stroke="#d3cbff" strokeWidth="1.6" strokeLinecap="round"/>
    </svg>
    {score != null && <span className="hero-score"><Check size={12}/>{score}% match</span>}
  </div>
}

function Hero() {
  const { data, t } = useApp()
  const best = data.jobs.find(j => j.match?.score != null)
  return <section className="hero">
    <div className="hero-copy"><div className="hero-label"><Sparkles size={13}/> INTERNQ MATCH</div>
      <h2>{t("Find the internship that fits you.")}</h2>
      <p>{t("Discover opportunities matched to your skills and grow your career.")}</p>
      <Link className="hero-button" to="/jobs">{t("Explore internships")} <ArrowRight size={16}/></Link>
    </div><HeroArtwork score={best?.match?.score}/>
  </section>
}

function ProfileCard() {
  const { data, t } = useApp()
  const profile = data.actor
  const filled = [profile.headline, profile.city, profile.about, profile.education.length, profile.skills.length, Object.keys(profile.languages).length, Object.keys(profile.preferences).length].filter(Boolean).length
  const percent = Math.round(filled / 7 * 100)
  return <aside className="feed-left">
    <section className="card profile-card">
      <div className="profile-cover"><svg viewBox="0 0 240 78" preserveAspectRatio="none" fill="none" aria-hidden="true">
        <g stroke="#e7dfff" strokeOpacity=".48">{Array.from({ length: 8 }, (_, i) => <path key={i} d={`M${100 + i * 12} -12 Q${115 + i * 8} 48 ${250 + i * 8} 77`}/>)}</g></svg></div>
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
    <div className="side-foot">InternQ · Kazakhstan<br/>{t("Sample data")}</div>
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
    <div className="post-head"><Link to={`/in/${post.author_id}`}><Avatar name={post.author} tone={2}/></Link>
      <div><Link className="post-author" to={`/in/${post.author_id}`}>{post.author}</Link><p>{post.headline} · {new Date(post.created_at).toLocaleDateString()}</p></div>
      {post.author_id === data.actor.id && <div className="post-menu"><button className="icon-button" onClick={() => setMenu(!menu)} aria-label="Post options"><MoreHorizontal size={19}/></button>
        {menu && <div className="small-menu"><button onClick={() => { setEdit(true); setMenu(false) }}><Pencil size={14}/> {t("Edit")}</button>
          <button onClick={() => { if (window.confirm("Delete this post?")) void act("delete_post", { id: post.id }).catch(() => {}); setMenu(false) }}>{t("Delete")}</button></div>}</div>}
    </div>
    <p className="post-body">{post.body}</p>
    <div className="post-stats"><span><Heart size={13}/> {post.likes}</span><button onClick={() => setComment(true)}>{post.comments.length} {t("Comments")}</button></div>
    <div className="post-actions"><button className={post.reaction ? "selected" : ""} onClick={() => void act("react", { post: post.id }).catch(() => {})}><Heart size={17}/> {t("Like")}</button>
      <button onClick={() => setComment(true)}><MessageCircle size={17}/> {t("Comment")}</button></div>
    {comment && <Modal title={t("Comments")} onClose={() => setComment(false)}><div className="apply-content">
      {post.comments.map(c => <div className="list-entry" key={c.id}><div><strong>{c.author}</strong><p>{c.body}</p></div></div>)}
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
    <PageHeading eyebrow={t(data.actor.role === "employer" ? "Employer workspace" : data.actor.role === "admin" ? "Community workspace" : "Student workspace")}
      title={t("Home feed")} subtitle={t("Your professional community, all in one place.")}/>
    <div className="feed-grid"><ProfileCard/><div className="feed-center">
      {data.actor.role === "student" && <Hero/>}
      {data.actor.role === "employer" && <Link to="/employer" className="employer-banner"><BriefcaseBusiness size={20}/> {t("Company dashboard")} <ArrowRight size={17}/></Link>}
      <section className="card composer"><div className="composer-row"><Avatar name={data.actor.name}/>
        <button className="compose-trigger" onClick={() => setCompose(true)}>{t("Share an update with your network...")}</button></div>
        <div className="composer-bottom"><button onClick={() => setCompose(true)}><Pencil size={16}/> {t("Create a post")}</button>
          <button className="compose-plus" aria-label={t("Create a post")} onClick={() => setCompose(true)}><Plus size={17}/></button></div></section>
      <div className="feed-section-heading"><SectionTitle title={t("Recent activity")}/><select aria-label="Sort posts" value={sort} onChange={e => setSort(e.target.value)}><option>Recent</option><option>Popular</option></select></div>
      {posts.slice(0, limit).map(p => <PostCard key={p.id} post={p}/>)}
      {limit < posts.length && <button className="button secondary load-more" onClick={() => setLimit(limit + 8)}>Load more <ChevronRight size={16}/></button>}
    </div><Recommendations/></div>
    {compose && <FormModal title={t("Create a post")} fields={fields} initial={{ visibility: "All" }} onClose={() => setCompose(false)}
      onSubmit={async v => { await act("post", v) }} submitLabel={t("Post")}/>}
  </>
}
