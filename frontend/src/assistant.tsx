import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react"
import { Link } from "react-router-dom"
import { Bot, Check, CircleHelp, CornerDownLeft, ExternalLink, LoaderCircle, Send, Sparkles, X } from "lucide-react"
import { useApp } from "./api"
import { CompanyMark, Score } from "./ui"
import type { Job } from "./types"

type Turn = { role: "user" | "assistant"; content: string; id: string; results?: Job[]; source?: string; suggestedSkills?: string[] }
type SearchResponse = { question: string | null; parameters: { skills?: string[] }; results: Job[]; source: string }
const examples = (language: string) => language === "ru" ? [
  "Знаю Python, SQL, Git. Ищу backend в Алматы, part-time",
  "Знаю Figma и исследование пользователей. Ищу стажировку в дизайне в Алматы.",
  "Знаю Excel и Tableau, ищу аналитику данных удалённо"
] : [
  "I know Python, SQL and Git. Looking for a part-time backend internship in Almaty.",
  "I know Figma and user research. Looking for a design internship in Almaty.",
  "I know Excel and Tableau. Looking for a remote data analytics internship."
]

export function AssistantPage() {
  const { act, data, lang, t, toast } = useApp()
  const [turns, setTurns] = useState<Turn[]>([])
  const [draft, setDraft] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const endRef = useRef<HTMLDivElement>(null)
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }) }, [turns, busy, error])

  async function send(text = draft) {
    const content = text.trim()
    if (!content || busy) return
    const history = [...turns, { role: "user" as const, content, id: crypto.randomUUID() }]
    setTurns(history)
    setDraft("")
    setError("")
    setBusy(true)
    try {
      const response = await act("assistant_search", { messages: history.map(({ role, content: body }) => ({ role, content: body })), language: lang }) as unknown as SearchResponse
      const answer = response.question || (response.results.length
        ? t("Here are the closest internships from InternQ.")
        : t("No open internships match those details yet. Try another skill, city or work format."))
      setTurns(current => [...current, { role: "assistant", content: answer, id: crypto.randomUUID(), results: response.results, source: response.source, suggestedSkills: response.parameters.skills }])
    } catch (reason) {
      setTurns(history.slice(0, -1))
      setError(reason instanceof Error ? reason.message : t("Search failed. Try again."))
      setDraft(content)
    } finally { setBusy(false) }
  }

  function submit(event: FormEvent) { event.preventDefault(); void send() }
  function keyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault(); void send()
    }
  }

  return <div className="assistant-page">
    <header className="assistant-heading"><span className="assistant-heading-icon"><Sparkles size={20}/></span><div>
      <h1>{t("AI internship assistant")}</h1><p>{t("Describe your skills and the internship you want. I’ll search real InternQ listings.")}</p>
    </div></header>
    <section className="card assistant-chat" aria-label={t("AI internship assistant")}>
      <div className="assistant-transcript" aria-live="polite">
        {!turns.length && <div className="assistant-welcome"><span className="assistant-welcome-icon"><Bot size={26}/></span>
          <h2>{t("Tell me what you know and what kind of internship you’re looking for.")}</h2>
          <p>{t("Choose an example or write your own request.")}</p>
          <div className="assistant-examples">{examples(lang).map(example => <button key={example} className="assistant-example" onClick={() => setDraft(example)}>{example}<CornerDownLeft size={15}/></button>)}</div>
        </div>}
        {turns.map(turn => <div className={`assistant-turn ${turn.role}`} key={turn.id}>
          <span className="assistant-turn-icon">{turn.role === "assistant" ? <Bot size={17}/> : <span>{t("You")}</span>}</span>
          <div className="assistant-turn-body"><p className="assistant-bubble">{turn.content}</p>
            {!!turn.results?.length && <div className="assistant-results">{turn.results.map(job => <AssistantJobCard key={job.id} job={job} t={t}/>)}</div>}
            {turn.role === "assistant" && turn.source === "Rules" && <small className="assistant-source">{t("Rule-based search is being used because AI is unavailable.")}</small>}
            {turn.role === "assistant" && !!turn.suggestedSkills?.filter(skill => !data.actor.skills.some(known => known.toLowerCase() === skill.toLowerCase())).length && <button className="assistant-add-skills" onClick={async () => {
              const fresh = (turn.suggestedSkills || []).filter(skill => !data.actor.skills.some(known => known.toLowerCase() === skill.toLowerCase()))
              if (!fresh.length) return
              try { await act("profile", { skills: [...data.actor.skills, ...fresh] }); toast(t("Skills added to your profile.")) }
              catch { toast(t("Could not update your profile. Try again.")) }
            }}>{t("Add these skills to my profile")}: {turn.suggestedSkills?.filter(skill => !data.actor.skills.some(known => known.toLowerCase() === skill.toLowerCase())).join(", ")}</button>}
          </div>
        </div>)}
        {busy && <div className="assistant-turn assistant"><span className="assistant-turn-icon"><Bot size={17}/></span><p className="assistant-bubble assistant-wait"><LoaderCircle size={16}/>{t("Searching internships…")}</p></div>}
        {error && <div className="assistant-error" role="alert"><CircleHelp size={17}/><span>{error}</span><button className="text-link" onClick={() => void send(draft)} disabled={busy}>{t("Try again")}</button></div>}
        <div ref={endRef}/>
      </div>
      <form className="assistant-composer" onSubmit={submit}>
        <textarea aria-label={t("Describe the internship you want")} value={draft} onChange={event => setDraft(event.target.value)} onKeyDown={keyDown}
          placeholder={t("Write your skills and the internship you want…")} rows={2} maxLength={1500} disabled={busy}/>
        <div className="assistant-composer-footer"><small>{t("Enter to send · Shift+Enter for a new line")}</small>
          <div><button type="button" className="button secondary" onClick={() => { setTurns([]); setDraft(""); setError("") }} disabled={busy}>{t("New chat")}</button>
            <button className="button primary" disabled={busy || !draft.trim()}><Send size={16}/>{t("Send")}</button></div>
        </div>
      </form>
    </section>
  </div>
}

function AssistantJobCard({ job, t }: { job: Job; t: (key: string) => string }) {
  const match = job.match
  const requirements = match?.requirements || []
  return <article className="assistant-job-card">
    <div className="assistant-job-header"><CompanyMark name={job.company_name} size="sm"/><div><Link to={`/jobs/${job.id}`} className="assistant-job-title">{job.title}</Link><small>{job.company_name} · {job.city}</small></div>
      <Score score={match?.score}/></div>
    <div className="assistant-job-meta"><span>{t(job.format)}</span><span>{t(job.employment)}</span>{job.deadline && <span>{t("Deadline")}: {new Date(job.deadline + "T12:00:00").toLocaleDateString()}</span>}</div>
    <p className="assistant-job-summary">{job.assistant_summary}</p>
    {requirements.length > 0 && <div className="assistant-requirements"><h3>{t("Requirements")}</h3>{requirements.map((row, index) => {
      const label = Array.isArray(row.value) ? row.value.join(", ") : row.value
      const state = row.status === "matched" ? "matched" : row.status === "missing" ? "missing" : "unknown"
      return <div className="assistant-requirement" key={`${label}-${index}`}><span className={`assistant-requirement-mark ${state}`}>{state === "matched" ? <Check size={13}/> : state === "missing" ? <X size={13}/> : "?"}</span>
        <span>{label}{row.level && (row.type !== "skill" || ["Basic", "Intermediate", "Advanced"].includes(row.level)) ? " · " + t(row.level) : ""}<small>{row.candidate_level ? t("Your level") + ": " + t(row.candidate_level) : ""}</small></span><small>{t(state === "matched" ? "Matches" : state === "missing" ? "Does not match" : "No profile data")}</small></div>
    })}</div>}
    <p className="assistant-job-advice">{job.assistant_advice}</p>
    <div className="assistant-job-actions"><Link className="button secondary" to={`/jobs/${job.id}`}><ExternalLink size={15}/>{t("Open")}</Link>
      <Link className="button primary" to={`/jobs/${job.id}?apply=1`}>{t("Apply now")}</Link></div>
  </article>
}
