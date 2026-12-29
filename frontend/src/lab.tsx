import { useState, type FormEvent } from "react"
import { useSearchParams } from "react-router-dom"
import { FlaskConical, Sparkles } from "lucide-react"
import { useApp } from "./api"
import { PageHeading, Score } from "./ui"
import type { Match } from "./types"

export function LabPage() {
  const { data, act } = useApp()
  const [params] = useSearchParams()
  const jobs = data.jobs.filter(j => j.status === "published")
  const [job, setJob] = useState(params.get("job") || jobs[0]?.id || "")
  const [tab, setTab] = useState("Match simulator")
  const [skills, setSkills] = useState("")
  const [result, setResult] = useState<{ before: Match; after: Match } | null>(null)
  const [mode, setMode] = useState("Explain match")
  const [question, setQuestion] = useState("")
  const [answer, setAnswer] = useState<{ answer: string; source: string } | null>(null)
  const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      if (tab === "Match simulator") {
        const response = await act("simulate", { job, skills: skills.split(",").map(s => s.trim()).filter(Boolean) })
        setResult(response as unknown as { before: Match; after: Match })
      } else {
        const response = await act("assistant", { job, mode, question })
        setAnswer(response as unknown as { answer: string; source: string })
      }
    } catch { return } finally { setBusy(false) }
  }
  return <><PageHeading eyebrow="InternQ tools" title="Match lab" subtitle="Explore how profile changes affect your match and get learning suggestions."/>
    <section className="card content-card narrow"><div className="tabs">{["Match simulator", "Career assistant"].map(x =>
      <button className={tab === x ? "active" : ""} key={x} onClick={() => setTab(x)}>{x}</button>)}</div>
      <form className="form-stack lab-form" onSubmit={submit}>
        <label className="field"><span>Internship</span><select value={job} onChange={e => { setJob(e.target.value); setResult(null); setAnswer(null) }}>
          {jobs.map(j => <option key={j.id} value={j.id}>{j.title} · {j.company_name}</option>)}</select></label>
        {tab === "Match simulator" ? <><label className="field"><span>Skills to add temporarily</span><input value={skills} onChange={e => setSkills(e.target.value)} placeholder="SQL, Python, Tableau" required/></label>
          <button className="button primary align-start" disabled={busy || !job}><FlaskConical size={16}/> Calculate</button></> :
          <><label className="field"><span>Topic</span><select value={mode} onChange={e => setMode(e.target.value)}>
            {["Explain match", "Learning plan", "Interview practice", "Profile tips", "Free question"].map(x => <option key={x}>{x}</option>)}</select></label>
            {mode === "Free question" && <label className="field"><span>Your question</span><textarea required maxLength={500} value={question} onChange={e => setQuestion(e.target.value)}/></label>}
            <button className="button primary align-start" disabled={busy || !job}><Sparkles size={16}/> Get suggestion</button></>}
      </form>
      {tab === "Match simulator" && result && <div className="match-panel"><h3>Simulation result</h3><div className="inline-actions">
        <span>Current</span><Score score={result.before.score}/><span>With added skills</span><Score score={result.after.score}/></div></div>}
      {tab === "Career assistant" && answer && <div className="match-panel"><div className="eyebrow">{answer.source === "OpenAI" ? "AI suggestion" : "Rule-based suggestion"}</div>
        <p className="preserve">{answer.answer}</p></div>}
    </section></>
}
