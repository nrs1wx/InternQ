import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { expect, it, vi } from "vitest"
import { ProfilePage } from "./workspace"

const fixture = vi.hoisted(() => ({
  actor: { id: "a", name: "Alex Example", headline: "Student", city: "Almaty", about: "Hello",
    links: {}, skills: ["Python"], skill_levels: { Python: "Intermediate" }, education: [{ university: "University", major: "IT" }],
    experience: [], projects: [], certificates: [], languages: { English: "B2" },
    preferences: {}, open_to_work: true, resumes: [{ id: "r", title: "Intern", skills: ["Python"], primary: true }] },
  act: vi.fn().mockResolvedValue({})
}))
vi.mock("./api", async importOriginal => ({
  ...await importOriginal<typeof import("./api")>(),
  getSession: async () => ({ user: null }),
  useApp: () => ({ data: { actor: fixture.actor, skills: ["Python", "Linux", "Django"] }, act: fixture.act, t: (key: string) => key })
}))

it("shows one action per section and opens resume management", () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/in/me"]}>
    <Routes><Route path="/in/:id" element={<ProfilePage/>}/></Routes>
  </MemoryRouter></QueryClientProvider>)
  expect(screen.getByRole("heading", { name: "Alex Example" })).toBeInTheDocument()
  expect(screen.getByText("My resumes")).toBeInTheDocument()
  expect(screen.getByText("University")).toBeInTheDocument()
  expect(screen.getByText("English")).toBeInTheDocument()
  for (const name of ["My resumes", "Search preferences", "Education", "Experience", "Certificates", "Portfolio", "Skills", "Languages"]) {
    const section = screen.getByRole("heading", { name }).closest("section")!
    expect(within(section).getAllByRole("button")).toHaveLength(1)
  }
  fireEvent.click(within(screen.getByRole("heading", { name: "My resumes" }).closest("section")!).getByRole("button", { name: "Edit" }))
  expect(screen.getByRole("dialog")).toBeInTheDocument()
  fireEvent.click(screen.getByRole("button", { name: "Edit resume" }))
  expect(screen.getByRole("dialog")).toBeInTheDocument()
})

it("lets a student choose a proficiency level for each skill", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/in/me"]}>
    <Routes><Route path="/in/:id" element={<ProfilePage/>}/></Routes>
  </MemoryRouter></QueryClientProvider>)
  const section = screen.getByRole("heading", { name: "Skills" }).closest("section")!
  fireEvent.click(within(section).getByRole("button", { name: "Edit" }))
  fireEvent.change(screen.getByRole("combobox", { name: "Skill level: Python" }), { target: { value: "Advanced" } })
  fireEvent.click(screen.getByRole("button", { name: "Save" }))
  await waitFor(() => expect(fixture.act).toHaveBeenCalledWith("profile", expect.objectContaining({
    skills: ["Python"], skill_levels: { Python: "Advanced" }
  })))
})
