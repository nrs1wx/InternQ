import { Link, useSearchParams } from "react-router-dom"
import { ArrowRight, BriefcaseBusiness, Check, GraduationCap, Layers3, ListChecks, Sparkles } from "lucide-react"

function PublicBrand() {
  return <Link className="public-brand" to="/" aria-label="InternQ home">
    <span className="public-brand-mark" aria-hidden="true"><Layers3 size={24} strokeWidth={2.3}/></span>
    <span>Intern<span>Q</span></span>
  </Link>
}

function PublicHeader() {
  return <header className="public-header"><div className="public-header-inner">
    <PublicBrand/>
    <nav aria-label="Account"><Link className="public-button public-outline" to="/login">Log in</Link>
      <Link className="public-button public-solid" to="/register">Sign up</Link></nav>
  </div></header>
}

function MatchIllustration() {
  return <div className="match-illustration" aria-hidden="true">
    <div className="illustration-orbit orbit-one"/><div className="illustration-orbit orbit-two"/>
    <div className="illustration-sheet">
      <div className="sheet-heading"><span><ListChecks size={21}/></span><strong>Match details</strong></div>
      <div className="sheet-row"><span><Check size={14}/></span><i/></div>
      <div className="sheet-row"><span><Check size={14}/></span><i/></div>
      <div className="sheet-row"><span><Check size={14}/></span><i/></div>
    </div>
    <div className="illustration-chip"><Sparkles size={17}/> Clear reasons</div>
  </div>
}

export function PublicHome() {
  return <div className="public-site">
    <PublicHeader/>
    <main className="public-main">
      <section className="public-hero">
        <div className="hero-glow glow-pink"/><div className="hero-glow glow-blue"/>
        <div className="hero-card">
          <div className="hero-copy">
            <h1>Find the internship that fits your skills</h1>
            <p>See your match percentage and understand why an internship fits your skills.</p>
            <div className="hero-actions">
              <Link className="public-button public-solid" to="/register?role=student"><GraduationCap size={19}/> I’m a student <ArrowRight size={17}/></Link>
              <Link className="public-button public-outline" to="/register?role=employer"><BriefcaseBusiness size={18}/> I’m an employer <ArrowRight size={17}/></Link>
            </div>
          </div>
          <MatchIllustration/>
        </div>
      </section>
      <section className="public-features" aria-label="InternQ features">
        <article><span className="feature-icon"><ListChecks size={23}/></span><h2>Match with reasons</h2>
          <p>Understand which requirements you meet and what you can improve.</p></article>
        <article><span className="feature-icon"><Sparkles size={23}/></span><h2>Skills, not guesswork</h2>
          <p>Explore internships based on the skills in your profile.</p></article>
        <article><span className="feature-icon"><BriefcaseBusiness size={23}/></span><h2>For employers</h2>
          <p>Publish internships and review applications in one place.</p></article>
      </section>
    </main>
  </div>
}

export function PublicAccountPage({ mode }: { mode: "login" | "register" }) {
  const [params] = useSearchParams()
  const role = params.get("role")
  return <div className="public-site"><PublicHeader/><main className="public-account-main">
    <section className="public-account-card">
      <h1>{mode === "login" ? "Log in" : "Sign up"}</h1>
      {mode === "register" && <div className="account-role-links">
        <Link className={role === "student" ? "selected" : ""} to="/register?role=student">Student</Link>
        <Link className={role === "employer" ? "selected" : ""} to="/register?role=employer">Employer</Link>
      </div>}
      <p>{mode === "login" ? "Log in is not available yet." : "Registration is not available yet."}</p>
      <Link className="public-button public-outline" to="/">Back to home</Link>
    </section>
  </main></div>
}
