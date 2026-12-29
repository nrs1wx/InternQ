import { googleError, googleIdToken } from "./firebase"
import { useEffect, useState, type FormEvent } from "react"
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom"
import { ArrowLeft, ArrowRight, BriefcaseBusiness, ChevronDown, GraduationCap, Layers3, Search, SlidersHorizontal, X, Zap } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { accountRequest, getSession, homePath, RequestError } from "./api"

const ru: Record<string, string> = {
  "Find an internship": "Найти стажировку", "Find interns": "Найти стажёров", Help: "Помощь",
  "Log in": "Войти", "Create profile": "Создать профиль", "Find your first internship": "Найдите свою первую стажировку",
  "See your match percentage and why you fit": "Узнайте процент соответствия и почему вы подходите",
  "Continue": "Продолжить", "Your email": "Ваш email", "Post an internship": "Разместить стажировку",
  "Find interns for your team": "Найдите стажёров в команду",
  "Publish internships and review candidates in one place": "Публикуйте стажировки и рассматривайте кандидатов в одном месте",
  "Search internships in": "Поиск стажировок в", "Position, skill or company": "Должность, навык или компания",
  Filters: "Фильтры", Find: "Найти", Popular: "Популярное", "Newest internships": "Новые стажировки",
  Remote: "Удалённо", "Beginner friendly": "Для начинающих", "IT and data": "IT и данные",
  "Latest internships": "Последние стажировки", "No internships yet": "Стажировок пока нет",
  "Search results": "Результаты поиска", "Back to home": "На главную",
  "Student profile": "Профиль студента", "Employer profile": "Профиль работодателя",
  "I'm looking for an internship": "Я ищу стажировку", "I'm looking for interns": "Я ищу стажёров",
  "Sign up": "Регистрация", "Your name": "Ваше имя", "Company name": "Название компании", Email: "Email",
  "First name": "Имя", "Last name": "Фамилия", "Continue with Google": "Продолжить с Google", "or": "или",
  "Finish your profile": "Заполните профиль",
  Password: "Пароль", "Show password": "Показать пароль", "Create account": "Создать аккаунт",
  "Please wait…": "Подождите…", "Already have an account?": "Уже есть аккаунт?", "No account yet?": "Ещё нет аккаунта?",
  "At least 8 characters, not only numbers.": "Минимум 8 символов, не только цифры.",
  "Choose a city": "Выберите город", "Language": "Язык", "City": "Город", "Close": "Закрыть",
  "Internship help": "Помощь по стажировкам", "Search by position, skill or company. Use filters to narrow your results.": "Ищите по должности, навыку или компании. Используйте фильтры для уточнения результатов.",
  "View all internships": "Все стажировки", "No results found": "Ничего не найдено",
  "internships": "стажировок", "companies": "компаний", "Select role": "Выберите роль",
  "Recently published": "Недавно опубликованные", "Work from anywhere": "Работа из любой точки",
  "Entry-level opportunities": "Возможности для начинающих", "Technology and analytics": "Технологии и аналитика"
}
type Preferences = { lang: string; city: string; setLang: (v: string) => void; setCity: (v: string) => void; t: (s: string) => string }
function usePublicPreferences(): Preferences {
  const [lang, changeLang] = useState(() => localStorage.getItem("internq-lang") || "en")
  const [city, changeCity] = useState(() => localStorage.getItem("internq-city") || "Almaty")
  function setLang(v: string) { localStorage.setItem("internq-lang", v); changeLang(v); document.documentElement.lang = v }
  function setCity(v: string) { localStorage.setItem("internq-city", v); changeCity(v) }
  return { lang, city, setLang, setCity, t: s => lang === "ru" ? ru[s] || s : s }
}

function PublicBrand() {
  return <Link className="public-brand" to="/" aria-label="InternQ home">
    <span className="public-brand-mark" aria-hidden="true"><Layers3 size={24} strokeWidth={2.3}/></span><span>InternQ</span>
  </Link>
}

function PublicHeader({ prefs, employer, setEmployer, cities }: {
  prefs: Preferences; employer: boolean; setEmployer: (v: boolean) => void; cities: string[]
}) {
  const { t, lang, city, setLang, setCity } = prefs
  const [help, setHelp] = useState(false)
  const navigate = useNavigate()
  function selectMode(value: boolean) { setEmployer(value); navigate(value ? "/?mode=employer" : "/") }
  return <><header className="public-header"><div className="public-header-inner">
    <PublicBrand/>
    <nav className="public-mode" aria-label="Explore">
      <button className={!employer ? "active" : ""} onClick={() => selectMode(false)}>{t("Find an internship")}</button>
      <button className={employer ? "active" : ""} onClick={() => selectMode(true)}>{t("Find interns")}</button>
    </nav>
    <button className="public-help" onClick={() => setHelp(true)}>{t("Help")}</button>
    <div className="public-header-tools">
      <label className="public-select"><span className="sr-only">{t("City")}</span>
        <select value={city} onChange={e => setCity(e.target.value)}>
          {[...new Set([city, "Almaty", "Astana", "Shymkent", ...cities])].map(c => <option key={c}>{c}</option>)}
        </select><ChevronDown size={15}/>
      </label>
      <label className="public-select"><span className="sr-only">{t("Language")}</span>
        <select value={lang} onChange={e => setLang(e.target.value)}><option value="en">EN</option><option value="ru">RU</option></select><ChevronDown size={15}/>
      </label>
      <Link className="public-button public-light" to="/login">{t("Log in")}</Link>
      <Link className="public-button public-dark" to="/register">{t("Create profile")}</Link>
    </div>
  </div></header>
  {help && <div className="public-dialog-backdrop" onClick={() => setHelp(false)}><section className="public-dialog" role="dialog" aria-modal="true" aria-label={t("Help")} onClick={e => e.stopPropagation()}>
    <button className="public-close" onClick={() => setHelp(false)} aria-label={t("Close")}><X size={20}/></button>
    <h2>{t("Internship help")}</h2><p>{t("Search by position, skill or company. Use filters to narrow your results.")}</p>
  </section></div>}</>
}

type PublicJob = { id: string; title: string; company: string; city: string; format: string; field: string; description: string }
type Catalog = { results: PublicJob[]; count: number; total_internships: number; total_companies: number; cities: string[] }
function useCatalog(query: string) {
  const [data, setData] = useState<Catalog | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    setError(false)
    fetch("/api/v1/public/catalog?" + query, { signal: controller.signal })
      .then(r => { if (!r.ok) throw new Error("Catalog unavailable"); return r.json() as Promise<Catalog> })
      .then(setData).catch(e => { if (e.name !== "AbortError") setError(true) })
    return () => controller.abort()
  }, [query])
  return { data, error }
}

const presets = [
  ["Newest internships", "", "Recently published"], ["Remote", "remote=1", "Work from anywhere"], ["Beginner friendly", "beginner=1", "Entry-level opportunities"], ["IT and data", "tech=1", "Technology and analytics"]
]

function SearchBox({ prefs, initial = "" }: { prefs: Preferences; initial?: string }) {
  const { t, city } = prefs
  const navigate = useNavigate()
  const [q, setQ] = useState(initial)
  const [open, setOpen] = useState(false)
  const [remote, setRemote] = useState(false)
  const [beginner, setBeginner] = useState(false)
  const [tech, setTech] = useState(false)
  function submit(e: FormEvent) {
    e.preventDefault()
    const params = new URLSearchParams({ city })
    if (q.trim()) params.set("q", q.trim())
    if (remote) params.set("remote", "1")
    if (beginner) params.set("beginner", "1")
    if (tech) params.set("tech", "1")
    setOpen(false); navigate("/internships?" + params)
  }
  return <form className="public-search" onSubmit={submit}>
    <div className="public-search-row"><label className="public-search-input"><Search size={20}/>
      <input value={q} onChange={e => setQ(e.target.value)} placeholder={t("Position, skill or company")}/></label>
      <button type="button" className="public-button public-light" onClick={() => setOpen(!open)} aria-expanded={open}><SlidersHorizontal size={18}/>{t("Filters")}</button>
      <button className="public-button public-dark">{t("Find")}</button></div>
    {open && <div className="public-filter-panel">
      <label><input type="checkbox" checked={remote} onChange={e => setRemote(e.target.checked)}/>{t("Remote")}</label>
      <label><input type="checkbox" checked={beginner} onChange={e => setBeginner(e.target.checked)}/>{t("Beginner friendly")}</label>
      <label><input type="checkbox" checked={tech} onChange={e => setTech(e.target.checked)}/>{t("IT and data")}</label>
    </div>}
  </form>
}

function JobCards({ jobs }: { jobs: PublicJob[] }) {
  const navigate = useNavigate()
  return <div className="public-job-list">{jobs.map(job => <article className="public-job-card" key={job.id}>
    <button className="public-job-link" onClick={() => navigate("/internships?job=" + job.id)}>
      <strong>{job.title}</strong><span>{job.city} · {job.format}</span>
      <span className="public-job-company"><b aria-hidden="true">{job.company.slice(0, 1)}</b>{job.company}</span>
    </button>
  </article>)}</div>
}

function useSession() {
  return useQuery({ queryKey: ["me"], queryFn: getSession, staleTime: 0 })
}

export function PublicHome() {
  const session = useSession()
  const prefs = usePublicPreferences()
  const { t, city } = prefs
  const [homeParams] = useSearchParams()
  const [employer, setEmployer] = useState(() => homeParams.get("mode") === "employer")
  const [email, setEmail] = useState("")
  const navigate = useNavigate()
  const { data, error } = useCatalog("")
  function continueToProfile(e: FormEvent) {
    e.preventDefault()
    navigate("/register?role=student", { state: { email } })
  }
  function preset(value: string) {
    const params = new URLSearchParams(value)
    params.set("city", city)
    navigate("/internships?" + params)
  }
  if (session.data?.user) return <Navigate to={homePath(session.data.user.role)} replace/>
  return <div className="public-site">
    <PublicHeader prefs={prefs} employer={employer} setEmployer={setEmployer} cities={data?.cities || []}/>
    <main className="public-main public-home-main">
      <section className="public-hero"><div className="public-hero-inner"><div className="public-hero-content">
        <h1>{t(employer ? "Find interns for your team" : "Find your first internship")}</h1>
        <p>{t(employer ? "Publish internships and review candidates in one place" : "See your match percentage and why you fit")}</p>
        {employer ? <Link className="public-button hero-button" to="/register?role=employer">{t("Post an internship")} <ArrowRight size={18}/></Link> :
          <form className="hero-email" onSubmit={continueToProfile}>
            <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder={t("Your email")} aria-label={t("Your email")}/>
            <button className="public-button hero-button">{t("Continue")} <ArrowRight size={18}/></button>
          </form>}
        {!!data && (data.total_internships > 0 || data.total_companies > 0) && <div className="hero-counts">
          {data.total_internships > 0 && <span>{data.total_internships} {t("internships")}</span>}
          {data.total_companies > 0 && <span>{data.total_companies} {t("companies")}</span>}</div>}
      </div>
      <a className="hero-photo-credit" href="https://commons.wikimedia.org/wiki/File:Wikimedia_Foundation_Photography_Collection_2023_004.jpg" target="_blank" rel="noreferrer">
        Photo: Wikimedia Foundation · CC BY-SA 4.0
      </a></div></section>
      <div className="public-home-content">
      <section className="public-section"><h2>{t("Search internships in")} {city}</h2><SearchBox prefs={prefs}/>
        <button className="public-text-link" onClick={() => { setEmployer(true); navigate("/?mode=employer"); window.scrollTo({ top: 0, behavior: "smooth" }) }}>{t("Find interns")}</button>
      </section>
      <section className="public-section"><h2 className="public-popular-heading"><Zap size={22} fill="currentColor"/> {t("Popular")}</h2><div className="public-presets">
        {presets.map(([label, value, detail]) => <button key={label} onClick={() => preset(value)}>
          <span>{t(label)} <ArrowRight size={17}/></span><small>{t(detail)}</small>
        </button>)}
      </div></section>
      <section className="public-section"><h2>{t("Latest internships")}</h2>
        {error ? <p role="alert">Catalog unavailable</p> : data && (data.results.length ?
          <><JobCards jobs={data.results.slice(0, 6)}/><button className="public-button public-light" onClick={() => navigate("/internships")}>{t("View all internships")}</button></> :
          <div className="public-empty"><h3>{t("No internships yet")}</h3><Link className="public-button public-dark" to="/register?role=employer">{t("Post an internship")}</Link></div>)}
      </section>
      </div>
    </main>
  </div>
}

export function PublicCatalog() {
  const prefs = usePublicPreferences()
  const [params] = useSearchParams()
  const [employer, setEmployer] = useState(false)
  const query = new URLSearchParams(params)
  query.delete("job")
  const { data, error } = useCatalog(query.toString())
  const selected = data?.results.find(j => j.id === params.get("job"))
  return <div className="public-site"><PublicHeader prefs={prefs} employer={employer} setEmployer={setEmployer} cities={data?.cities || []}/>
    <main className="public-main">
      <Link className="public-back" to="/"><ArrowLeft size={17}/> {prefs.t("Back to home")}</Link>
      {selected ? <article className="public-job-detail"><h1>{selected.title}</h1><p>{selected.company} · {selected.city} · {selected.format}</p>
        <p>{selected.description}</p><Link className="public-button public-dark" to="/login">{prefs.t("Log in")}</Link></article> :
        <><h1>{prefs.t("Search results")}</h1><SearchBox prefs={prefs} initial={params.get("q") || ""}/>
          {error ? <p role="alert">Catalog unavailable</p> : data && (data.results.length ? <JobCards jobs={data.results}/> : <div className="public-empty">{prefs.t("No results found")}</div>)}</>}
    </main>
  </div>
}

function AccountDrawing({ employer = false }: { employer?: boolean }) {
  return <svg viewBox="0 0 210 145" className="account-drawing" aria-hidden="true">
    <rect x="12" y="16" width="186" height="116" rx="25" fill="#e8f1ef"/>
    <path d="M41 119h133" stroke="#0f6b5c" strokeWidth="3" strokeLinecap="round"/>
    <circle cx="95" cy="49" r="19" fill="#c5dfd8" stroke="#0f6b5c" strokeWidth="3"/>
    {employer ? <path d="M78 41c4-14 27-18 35 0-11-4-23-5-35 0Z" fill="#0f6b5c"/> :
      <><path d="m69 35 26-12 26 12-26 12z" fill="#0f6b5c"/><path d="M120 35v15" stroke="#0f6b5c" strokeWidth="3"/></>}
    <path d={employer ? "M61 108c2-25 15-38 34-38s34 15 38 38" : "M57 108c5-23 17-38 38-38s35 15 40 38"} fill="#fff" stroke="#0f6b5c" strokeWidth="3"/>
    <path d="M105 92h55l-8 25h-55z" fill="#fff" stroke="#0f6b5c" strokeWidth="3" strokeLinejoin="round"/>
    <circle cx="129" cy="104" r="3" fill="#0f6b5c"/>
    {employer && <><rect x="28" y="83" width="26" height="21" rx="4" fill="#fff" stroke="#0f6b5c" strokeWidth="2.5"/>
      <path d="M35 83v-5h12v5M29 91h24" fill="none" stroke="#0f6b5c" strokeWidth="2.5"/></>}
  </svg>
}

function Field({ name, label, type = "text", autoComplete, value, onChange, problem }: {
  name: string; label: string; type?: string; autoComplete: string; value: string
  onChange: (value: string) => void; problem: RequestError | null
}) {
  const invalid = problem?.field === name
  return <div className="account-field">
    <label htmlFor={"account-" + name}>{label}</label>
    <input id={"account-" + name} name={name} type={type} autoComplete={autoComplete} value={value} required
      aria-invalid={invalid} aria-describedby={invalid ? "error-" + name : undefined}
      onChange={event => onChange(event.target.value)}/>
    {invalid && <p className="account-error" id={"error-" + name} role="alert">{problem.message}</p>}
  </div>
}

function AccountForm({ mode, t }: { mode: "login" | "register"; t: (s: string) => string }) {
  const [params] = useSearchParams()
  const location = useLocation()
  const role = params.get("role") === "employer" ? "employer" : "student"
  // The home page passes the typed email along.
  const [form, setForm] = useState({ first_name: "", last_name: "", email: (location.state as { email?: string } | null)?.email || "", password: "", company: "" })
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<RequestError | null>(null)
  const register = mode === "register"
  // Set when Google confirmed a new user who still has to choose a role.
  const [google, setGoogle] = useState<{ token: string; email: string } | null>(null)
  const signingUp = register || google !== null
  const set = (key: keyof typeof form) => (value: string) => setForm(current => ({ ...current, [key]: value }))

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setProblem(null)
    try {
      const session = google
        ? await accountRequest("google", { id_token: google.token, role, first_name: form.first_name, last_name: form.last_name, company: form.company })
        : await accountRequest(mode, register ? { ...form, role } : { email: form.email, password: form.password })
      // A full page load drops any data cached for a previous account.
      window.location.assign(homePath(session.user!.role))
    } catch (error) {
      setProblem(error instanceof RequestError ? error : new RequestError("Request failed"))
      setBusy(false)
    }
  }
  async function withGoogle() {
    setBusy(true)
    setProblem(null)
    try {
      const token = await googleIdToken()
      const session = await accountRequest("google", { id_token: token })
      if (session.user) return window.location.assign(homePath(session.user.role))
      const profile = session.profile!
      setForm(current => ({ ...current, first_name: profile.first_name, last_name: profile.last_name }))
      setGoogle({ token, email: profile.email })
    } catch (error) {
      setProblem(error instanceof RequestError ? error : new RequestError(googleError(error)))
    }
    setBusy(false)
  }
  const shown = google ? ["first_name", "last_name", "company"]
    : register ? ["first_name", "last_name", "company", "email", "password"] : ["email", "password"]
  return <form className="account-form" onSubmit={event => void submit(event)} noValidate>
    {google && <p className="account-hint">{t("Finish your profile")}: {google.email}</p>}
    {signingUp && <div className="account-role-links" aria-label={t("Select role")}>
      {([["student", "I'm looking for an internship", "Student profile", GraduationCap],
         ["employer", "I'm looking for interns", "Employer profile", BriefcaseBusiness]] as const).map(([value, title, subtitle, Icon]) =>
        <Link key={value} className={role === value ? "selected" : ""} to={"?role=" + value} replace state={location.state}>
          <span className="role-icon"><Icon size={21}/></span><span><strong>{t(title)}</strong><small>{t(subtitle)}</small></span>
        </Link>)}
    </div>}
    {signingUp && <Field name="first_name" label={t("First name")} autoComplete="given-name" value={form.first_name} onChange={set("first_name")} problem={problem}/>}
    {signingUp && <Field name="last_name" label={t("Last name")} autoComplete="family-name" value={form.last_name} onChange={set("last_name")} problem={problem}/>}
    {signingUp && role === "employer" && <Field name="company" label={t("Company name")} autoComplete="organization"
      value={form.company} onChange={set("company")} problem={problem}/>}
    {!google && <>
      <Field name="email" label={t("Email")} type="email" autoComplete="email" value={form.email} onChange={set("email")} problem={problem}/>
      <Field name="password" label={t("Password")} type={show ? "text" : "password"} autoComplete={register ? "new-password" : "current-password"}
        value={form.password} onChange={set("password")} problem={problem}/>
      <label className="account-show"><input type="checkbox" checked={show} onChange={event => setShow(event.target.checked)}/> {t("Show password")}</label>
      {register && <p className="account-hint">{t("At least 8 characters, not only numbers.")}</p>}
    </>}
    {problem && !shown.includes(problem.field) && <p className="account-error" role="alert">{problem.message}</p>}
    <button className="public-button public-dark account-next" type="submit" disabled={busy}>
      {t(busy ? "Please wait…" : signingUp ? "Create account" : "Log in")}</button>
    {!google && <>
      <p className="account-or">{t("or")}</p>
      <button className="public-button account-next account-google" type="button" disabled={busy} onClick={() => void withGoogle()}>
        {t("Continue with Google")}</button>
    </>}
    <p className="account-switch">{t(register ? "Already have an account?" : "No account yet?")}{" "}
      <Link to={register ? "/login" : "/register"}>{t(register ? "Log in" : "Sign up")}</Link></p>
  </form>
}

export function PublicAccountPage({ mode }: { mode: "login" | "register" }) {
  const session = useSession()
  const { t } = usePublicPreferences()
  if (session.data?.user) return <Navigate to={homePath(session.data.user.role)} replace/>
  return <div className="public-site account-site">
    <main className="account-stage">
      <AccountDrawing/><section className="public-account-card">
        <div className="account-top"><Link className="public-back" to="/" aria-label={t("Back to home")}><ArrowLeft size={20}/></Link><PublicBrand/></div>
        <h1>{t(mode === "login" ? "Log in" : "Create profile")}</h1>
        <AccountForm key={mode} mode={mode} t={t}/>
      </section><AccountDrawing employer/>
    </main>
    <footer className="account-footer">© 2026 InternQ</footer>
  </div>
}
