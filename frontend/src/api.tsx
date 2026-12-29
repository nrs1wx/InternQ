import { createContext, useContext } from "react"
import type { State } from "./types"

export type ActionData = Record<string, unknown>
export type AppContextValue = {
  data: State; actorId: string; logout: () => Promise<void>;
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
export class AuthError extends Error {}
export type SessionUser = { id: string; name: string; role: string }
export type Session = { user: SessionUser | null; profile?: { email: string; first_name: string; last_name: string } }

export class RequestError extends Error {
  constructor(message: string, readonly field = "") { super(message) }
}

function csrfToken() {
  return document.cookie.split("; ").find(row => row.startsWith("csrftoken="))?.split("=")[1] || ""
}

async function post(url: string, body: unknown) {
  return fetch(url, { method: "POST", headers: { "Content-Type": "application/json", "X-CSRFToken": csrfToken() },
    body: JSON.stringify(body) })
}

export async function getSession(): Promise<Session> {
  const response = await fetch("/api/v1/auth/me")
  if (!response.ok) throw new Error("Server is unavailable.")
  return response.json()
}

export async function accountRequest(path: "register" | "login" | "logout" | "google", body: ActionData = {}): Promise<Session> {
  let response: Response
  let result: Session & { error?: string; field?: string }
  try {
    // Makes sure the CSRF cookie exists before the first POST.
    if (!csrfToken()) await getSession()
    response = await post("/api/v1/auth/" + path, body)
    result = await response.json()
  } catch {
    throw new RequestError("Server is unavailable. Check that it is running and try again.")
  }
  if (!response.ok) throw new RequestError(result.error || "Request failed", result.field)
  return result
}

export async function getState(): Promise<State> {
  const response = await fetch("/api/v1/state")
  if (response.status === 401) throw new AuthError("Please log in.")
  if (!response.ok) throw new Error("Unable to load the workspace.")
  return response.json()
}

export async function sendAction(action: string, payload: ActionData) {
  const response = await post("/api/v1/actions", { ...payload, action })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || "Request failed")
  return result as Record<string, unknown>
}

export function homePath(role: string) {
  return role === "employer" ? "/employer" : role === "admin" ? "/admin" : "/jobs"
}
