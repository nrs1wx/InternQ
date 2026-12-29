import { useApp } from "./api"

export type MatchTip = { skill: string; learn: string; project: string }
export type MatchExplanation = { summary: string; tips: MatchTip[]; source: string }

export function ExplanationResult({ result }: { result: MatchExplanation }) {
  const { t } = useApp()
  return <div className="ai-answer" role="status">
    <small>{result.source === "Rules" ? t("Local rules") : result.source}</small>
    <p>{result.summary}</p>
    {result.tips.length > 0 && <div className="ai-tips">
      <h3>{t("Learning tips")}</h3>
      {result.tips.map(tip => <article className="card ai-tip" key={tip.skill}>
        <h4>{tip.skill}</h4>
        <p><strong>{t("Study")}</strong> {tip.learn}</p>
        <p><strong>{t("Mini-project")}</strong> {tip.project}</p>
      </article>)}
    </div>}
  </div>
}
