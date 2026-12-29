import { createContext, useContext } from "react"
import type { State } from "./types"

export type ActionData = Record<string, unknown>
export type AppContextValue = {
  data: State; actorId: string; setActor: (id: string) => void;
  act: (action: string, payload?: ActionData) => Promise<Record<string, unknown>>;
  toast: (message: string) => void; lang: string; setLang: (lang: string) => void;
  t: (key: string) => string; theme: string; setTheme: (theme: string) => void
}
export const AppContext = createContext<AppContextValue | null>(null)
export function useApp() {
  const context = useContext(AppContext)
  if (!context) throw new Error("Application context is missing")
  return context
}
export class EmptyWorkspaceError extends Error {}
export async function getState(actor: string): Promise<State> {
  const response = await fetch("/api/v1/state" + (actor ? "?actor=" + encodeURIComponent(actor) : ""))
  if (response.status === 503) {
    const body = await response.json()
    if (body.error === "Run seed_demo first") throw new EmptyWorkspaceError("No profiles yet")
  }
  if (!response.ok) throw new Error("Unable to load the workspace.")
  return response.json()
}
export async function sendAction(actor: string, action: string, payload: ActionData) {
  const response = await fetch("/api/v1/actions", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...payload, actor, action }) })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || "Request failed")
  return result as Record<string, unknown>
}
