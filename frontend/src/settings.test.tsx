import { fireEvent, render, screen } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { expect, it, vi } from "vitest"
import { SettingsPage } from "./settings"

const fixture = vi.hoisted(() => ({ setLang: vi.fn(), setTheme: vi.fn() }))
vi.mock("./api", async importOriginal => ({
  ...await importOriginal<typeof import("./api")>(),
  getSession: async () => ({ profile: { first_name: "Alex", last_name: "Example", email: "alex@example.test" } }),
  useApp: () => ({ lang: "en", theme: "light", ...fixture, data: { actor: { role: "employer", name: "Alex Example" } }, t: (key: string) => key })
}))

it("shows the three settings sections and employer deletion warning", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={client}><SettingsPage/></QueryClientProvider>)
  expect(await screen.findByText("alex@example.test")).toBeInTheDocument()
  fireEvent.click(screen.getByRole("button", { name: "Display" }))
  expect(screen.getByRole("heading", { name: "Display" })).toBeInTheDocument()
  fireEvent.click(screen.getByRole("button", { name: "Delete account" }))
  expect(screen.getByText("Your company and its internships will also be deleted.")).toBeInTheDocument()
})
