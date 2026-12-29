import React, { useEffect, useState } from "react"
import ReactDOM from "react-dom/client"
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom"
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query"
import { AppContext, getState, sendAction, EmptyWorkspaceError, type ActionData } from "./api"
import { translate } from "./i18n"
import { AppShell } from "./shell"
import { PublicHome, PublicAccountPage } from "./public-home"
import "./styles.css"

const client = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 15000 } } })

function Workspace() {
  const [actorId, setActorId] = useState(() => localStorage.getItem("internq-actor") || "")
  const [lang, setLang] = useState(() => localStorage.getItem("internq-lang") || "en")
  const [theme, setTheme] = useState(() => localStorage.getItem("internq-theme") || "light")
  const [notice, setNotice] = useState("")
  const queryClient = useQueryClient()
  const location = useLocation()
  const query = useQuery({ queryKey: ["state", actorId], queryFn: () => getState(actorId),
    refetchInterval: location.pathname.startsWith("/messaging") ? 2000 : location.pathname === "/feed" ? 15000 : 30000 })
  useEffect(() => { localStorage.setItem("internq-actor", actorId) }, [actorId])
  useEffect(() => { localStorage.setItem("internq-lang", lang); document.documentElement.lang = lang }, [lang])
  useEffect(() => { localStorage.setItem("internq-theme", theme); document.documentElement.dataset.theme = theme }, [theme])
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(""), 3500)
    return () => window.clearTimeout(timer)
  }, [notice])
  async function act(action: string, payload: ActionData = {}) {
    if (!query.data) throw new Error("Workspace is loading")
    try {
      const result = await sendAction(query.data.actor.id, action, payload)
      await queryClient.invalidateQueries({ queryKey: ["state"] })
      await queryClient.invalidateQueries({ queryKey: ["analytics"] })
      await queryClient.invalidateQueries({ queryKey: ["jobs"] })
      return result
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Request failed")
      throw error
    }
  }
  if (query.isLoading) return <div className="loading-screen"><span className="brand-symbol">IQ</span><p>Loading InternQ…</p></div>
  if (query.error instanceof EmptyWorkspaceError) return <div className="loading-screen">
    <span className="brand-symbol">IQ</span><h2>{lang === "ru" ? "В сообществе пока нет участников" : "Your community is empty"}</h2>
    <p>{lang === "ru" ? "Данные появятся после создания первого профиля." : "Data will appear when the first profile is created."}</p>
  </div>
  if (query.isError || !query.data) return <div className="loading-screen"><h2>Workspace unavailable</h2><p>{query.error?.message}</p>
    <button className="button primary" onClick={() => query.refetch()}>Try again</button></div>
  return <AppContext.Provider value={{ data: query.data, actorId: query.data.actor.id, setActor: setActorId, act,
    toast: setNotice, lang, setLang, t: key => translate(lang, key), theme, setTheme }}>
    <AppShell />{notice && <div className="toast" role="status">{notice}</div>}
  </AppContext.Provider>
}

function ApplicationRoutes() {
  return <Routes>
    <Route path="/" element={<PublicHome/>}/>
    <Route path="/login" element={<PublicAccountPage mode="login"/>}/>
    <Route path="/register" element={<PublicAccountPage mode="register"/>}/>
    <Route path="/*" element={<Workspace/>}/>
  </Routes>
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode><QueryClientProvider client={client}><BrowserRouter><ApplicationRoutes /></BrowserRouter></QueryClientProvider></React.StrictMode>
)
