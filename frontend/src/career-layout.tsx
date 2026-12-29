import type { ReactNode } from "react"
import type { LucideIcon } from "lucide-react"

export function CareerPage({ title, description, icon: Icon, children }: {
  title: string; description: string; icon: LucideIcon; children: ReactNode
}) {
  return <div className="career-page">
    <header className="career-heading"><span className="career-heading-icon"><Icon size={23}/></span>
      <div><h1>{title}</h1><p>{description}</p></div></header>
    {children}
  </div>
}

export function CareerEmpty({ icon: Icon, title, description, children }: {
  icon: LucideIcon; title: string; description: string; children?: ReactNode
}) {
  return <section className="career-empty">
    <div className="career-empty-art" aria-hidden="true"><span><Icon size={34} strokeWidth={1.6}/></span></div>
    <h2>{title}</h2><p>{description}</p>
    {children && <div className="career-empty-actions">{children}</div>}
  </section>
}
