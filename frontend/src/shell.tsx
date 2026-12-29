import { useState, type FormEvent } from "react"
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom"
import { House, UsersRound, BriefcaseBusiness, MessageSquare, Bell, Search, ChevronDown, UserRound, Settings, LayoutDashboard, ShieldCheck, LogIn, X, Bookmark, ClipboardList, ChartNoAxesCombined, Mail, UsersRound as CommunityIcon } from "lucide-react"
import { useApp } from "./api"
import { Avatar, Modal } from "./ui"
import { FeedPage } from "./feed"
import { LabPage } from "./lab"
import { CommunityPage } from "./community"
import { JobsPage, JobDetailPage, SavedPage, CompanyPage } from "./jobs"
import { ProfilePage, SettingsPage, EmployerPage, AdminPage } from "./workspace"
import { NetworkPage, MessagesPage, NotificationsPage, SearchPage } from "./social"
import { ApplicationsPage, InvitationsPage, AnalyticsPage } from "./progress"

const navItems = [
  { name: "Home", path: "/feed", icon: House },
  { name: "Network", path: "/network", icon: UsersRound },
  { name: "Internships", path: "/jobs", icon: BriefcaseBusiness },
  { name: "Messages", path: "/messaging", icon: MessageSquare },
  { name: "Notifications", path: "/notifications", icon: Bell }
]

export function Brand() {
  return <span className="brand"><span className="brand-symbol" aria-hidden="true">
    <svg viewBox="0 0 36 36" fill="none"><path d="M8 10.5 17 6l9 4.5-9 4.5-9-4.5Z" fill="white"/>
      <path d="m8 15 9 4.5 9-4.5v5l-9 4.5-9-4.5v-5Z" fill="white" fillOpacity=".86"/>
      <path d="m8 24 9 4.5 9-4.5v3l-9 4.5L8 27v-3Z" fill="white" fillOpacity=".65"/></svg>
  </span><span>Intern<span className="brand-q">Q</span></span></span>
}

function Header() {
  const { data, t, setActor } = useApp()
  const [menu, setMenu] = useState(false)
  const [switcher, setSwitcher] = useState(false)
  const [search, setSearch] = useState("")
  const [peopleSearch, setPeopleSearch] = useState("")
  const navigate = useNavigate()
  const location = useLocation()
  const unread = data.notifications.filter(n => !n.read).length
  function searchSubmit(e: FormEvent) {
    e.preventDefault()
    if (search.trim()) { navigate("/search?q=" + encodeURIComponent(search.trim())); setSearch("") }
  }
  function choose(id: string, role: string) {
    setActor(id); setSwitcher(false); setMenu(false)
    navigate(role === "employer" ? "/employer" : role === "admin" ? "/admin" : "/feed")
  }
  return <>
    <header className="topbar"><div className="topbar-inner">
      <Link to="/feed" className="brand-link" aria-label="InternQ home"><Brand /></Link>
      <nav className="desktop-nav" aria-label="Main navigation">{navItems.map(({ name, path, icon: Icon }) =>
        <NavLink key={path} to={path} className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>
          <span className="nav-icon"><Icon size={19} strokeWidth={1.8}/>{name === "Notifications" && unread > 0 && <i className="nav-dot" />}</span>
          <span>{t(name)}</span>
        </NavLink>)}</nav>
      <div className="header-tools">
        <form className="header-search" onSubmit={searchSubmit}><Search size={17}/><input aria-label={t("Search InternQ")} placeholder={t("Search InternQ")} value={search} onChange={e => setSearch(e.target.value)} /></form>
        <button className="mobile-search icon-button" aria-label={t("Search")} onClick={() => navigate("/search")}><Search size={20}/></button>
        <div className="menu-wrap"><button className="account-button" onClick={() => setMenu(!menu)} aria-expanded={menu} aria-label="Account menu">
          <Avatar name={data.actor.name} size="sm"/><ChevronDown size={15}/></button>
          {menu && <><button className="menu-dismiss" aria-label="Close menu" onClick={() => setMenu(false)}/>
            <div className="account-menu"><div className="menu-person"><strong>{data.actor.name}</strong><small>{data.actor.role}</small></div>
              <Link to="/in/me" onClick={() => setMenu(false)}><UserRound size={16}/>{t("Profile")}</Link>
              <Link to="/community" onClick={() => setMenu(false)}><CommunityIcon size={16}/>Community spaces</Link>
              <Link to="/settings" onClick={() => setMenu(false)}><Settings size={16}/>{t("Settings")}</Link>
              {data.actor.role === "student" && <>
                <Link to="/saved" onClick={() => setMenu(false)}><Bookmark size={16}/>{t("Saved internships")}</Link>
                <Link to="/invitations" onClick={() => setMenu(false)}><Mail size={16}/>{t("Invitations")}</Link>
              </>}
              {data.actor.role !== "admin" && <>
                <Link to="/applications" onClick={() => setMenu(false)}><ClipboardList size={16}/>{t("Applications")}</Link>
                <Link to="/analytics" onClick={() => setMenu(false)}><ChartNoAxesCombined size={16}/>{t("Analytics")}</Link>
              </>}
              {data.actor.role === "employer" && <Link to="/employer" onClick={() => setMenu(false)}><LayoutDashboard size={16}/>{t("Company dashboard")}</Link>}
              {data.actor.role === "admin" && <Link to="/admin" onClick={() => setMenu(false)}><ShieldCheck size={16}/>Admin</Link>}
              <button onClick={() => { setMenu(false); setSwitcher(true) }}><LogIn size={16}/>{t("Switch demo workspace")}</button>
            </div></>}
        </div>
      </div>
    </div></header>
    <nav className="bottom-nav" aria-label="Mobile navigation">{navItems.map(({ name, path, icon: Icon }) =>
      <NavLink key={path} to={path} className={({ isActive }) => isActive || (path === "/feed" && location.pathname === "/") ? "active" : ""}>
        <Icon size={20}/><span>{t(name)}</span></NavLink>)}</nav>
    {switcher && <Modal title={t("Switch demo workspace")} onClose={() => setSwitcher(false)}>
      <div className="switcher-content"><label className="search-box"><Search size={17}/><input placeholder="Find a demo profile" value={peopleSearch} onChange={e => setPeopleSearch(e.target.value)}/></label>
        <div className="switcher-list">{data.people.filter(p => p.name.toLowerCase().includes(peopleSearch.toLowerCase())).map(p =>
          <button className="switcher-row" key={p.id} data-testid={"demo-" + p.id} onClick={() => choose(p.id, p.role)}>
            <Avatar name={p.name} size="sm"/><span><strong>{p.name}</strong><small>{p.role} · {p.city}</small></span>
            {p.id === data.actor.id && <span className="current-label">Current</span>}</button>)}</div>
        <small className="muted">{t("Sample data")}</small></div>
    </Modal>}
  </>
}

function Footer() {
  const { t } = useApp()
  return <footer className="site-footer"><span>© InternQ</span><span className="footer-dot">·</span><span>{t("Sample data")}</span>
    <Link to="/scoring">How matching works</Link><Link to="/lab">Match lab</Link><Link to="/settings"><Settings size={13}/> {t("Settings")}</Link></footer>
}

export function AppShell() {
  return <><Header/><main className="main-content"><Routes>
    <Route path="/" element={<Navigate to="/feed" replace/>}/>
    <Route path="/feed" element={<FeedPage/>}/>
    <Route path="/jobs" element={<JobsPage/>}/><Route path="/jobs/:id" element={<JobDetailPage/>}/>
    <Route path="/saved" element={<SavedPage/>}/><Route path="/companies/:id" element={<CompanyPage/>}/><Route path="/in/:id" element={<ProfilePage/>}/>
    <Route path="/network" element={<NetworkPage/>}/><Route path="/messaging" element={<MessagesPage/>}/>
    <Route path="/messaging/:id" element={<MessagesPage/>}/><Route path="/notifications" element={<NotificationsPage/>}/>
    <Route path="/search" element={<SearchPage/>}/><Route path="/applications" element={<ApplicationsPage/>}/>
    <Route path="/invitations" element={<InvitationsPage/>}/><Route path="/analytics" element={<AnalyticsPage/>}/>
    <Route path="/employer/*" element={<EmployerPage/>}/><Route path="/admin/*" element={<AdminPage/>}/>
    <Route path="/community" element={<CommunityPage/>}/><Route path="/lab" element={<LabPage/>}/><Route path="/settings" element={<SettingsPage/>}/><Route path="/scoring" element={<ScoringPage/>}/>
    <Route path="*" element={<div className="empty"><X size={25}/><h2>Page not found</h2><Link to="/feed" className="button primary">Return home</Link></div>}/>
  </Routes></main><Footer/></>
}

function ScoringPage() {
  return <section className="card prose-card"><div className="eyebrow">InternQ guide</div><h1>How matching works</h1>
    <p>Each requirement has a weight. Required items are worth 3 points, preferred items 2, and optional items 1.</p>
    <p>The score is the share of points earned among requirements that can be evaluated. Missing profile information remains unknown. Unspecified requirements are excluded.</p>
    <p>Scores of 75–100% are high, 40–74% partial, and below 40% low. When there is insufficient information, no score is shown.</p>
    <p>Students choose whether to apply. Employers make their own decisions.</p></section>
}
