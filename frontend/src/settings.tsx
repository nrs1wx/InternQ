import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { AlertTriangle, ChevronRight, Palette, ShieldCheck, Trash2, UserRound } from "lucide-react"
import { getSession, useApp } from "./api"
import { Modal, StyledSelect } from "./ui"

const sections = [
  { id: "account", label: "Account", icon: UserRound },
  { id: "login", label: "Sign-in and security", icon: ShieldCheck },
  { id: "display", label: "Display", icon: Palette }
] as const

type Section = typeof sections[number]["id"]

export function SettingsPage() {
  const { lang, setLang, theme, setTheme, data, t } = useApp()
  const [section, setSection] = useState<Section>("account")
  const [deleteOpen, setDeleteOpen] = useState(false)
  const session = useQuery({ queryKey: ["settings-session"], queryFn: getSession })
  const profile = session.data?.profile
  const [fallbackFirst, ...fallbackLast] = data.actor.name.trim().split(/\s+/)
  return <div className="settings-page">
    <div className="settings-heading"><h1>{t("Settings")}</h1><p>{t("Manage your account and appearance")}</p></div>
    <div className="settings-layout">
      <nav className="settings-nav" aria-label={t("Settings")}>
        {sections.map(({ id, label, icon: Icon }) => <button key={id} type="button"
          className={section === id ? "selected" : ""} aria-current={section === id ? "page" : undefined}
          onClick={() => setSection(id)}><Icon size={19}/><span>{t(label)}</span><ChevronRight className="settings-chevron" size={16}/></button>)}
      </nav>
      <div className="settings-content">
        <section className="settings-card">
          <div className="settings-card-heading">
            {section === "account" ? <UserRound size={22}/> : section === "login" ? <ShieldCheck size={22}/> : <Palette size={22}/>}
            <h2>{t(sections.find(s => s.id === section)!.label)}</h2>
          </div>
          {section === "account" && (session.isLoading ? <p>{t("Loading")}</p> : session.isError
            ? <div className="settings-note"><p>{t("Unable to load account")}</p><button className="text-link" onClick={() => void session.refetch()}>{t("Retry")}</button></div>
            : <div className="settings-fields">
              {[["First name", profile?.first_name || fallbackFirst], ["Last name", profile?.last_name || fallbackLast.join(" ")], ["Email", profile?.email]].map(([label, value]) =>
                <div className="settings-field" key={label}><span>{t(label || "")}</span><strong>{value || t("Unspecified")}</strong></div>)}
              <p className="settings-note">{t("Account details are read-only")}</p>
            </div>)}
          {section === "login" && <p className="settings-note">{t("Sign-in management is currently unavailable")}</p>}
          {section === "display" && <div className="settings-fields">
            <div className="settings-field"><span>{t("Language")}</span><StyledSelect label={t("Language")} value={lang} onChange={setLang} options={[["en", "English"], ["ru", "Русский"]]}/></div>
            <div className="settings-field"><span>{t("Theme")}</span><StyledSelect label={t("Theme")} value={theme} onChange={setTheme} options={[["light", t("Light")], ["dark", t("Dark")]]}/></div>
          </div>}
        </section>
        <section className="settings-card settings-delete">
          <div><h2>{t("Delete account")}</h2><p>{t("Review account deletion information")}</p></div>
          <button className="settings-danger-button" onClick={() => setDeleteOpen(true)}><Trash2 size={16}/>{t("Delete account")}</button>
        </section>
      </div>
    </div>
    {deleteOpen && <Modal title={t("Delete account")} onClose={() => setDeleteOpen(false)}>
      <div className="settings-dialog">
        <div className="settings-warning"><AlertTriangle size={20}/><p>{t("Account deletion is permanent.")}</p></div>
        {data.actor.role === "employer" && <p>{t("Your company and its internships will also be deleted.")}</p>}
        <p className="settings-note">{t("Account deletion is currently unavailable")}</p>
        <div className="modal-actions"><button className="button secondary" onClick={() => setDeleteOpen(false)}>{t("Close")}</button></div>
      </div>
    </Modal>}
  </div>
}
