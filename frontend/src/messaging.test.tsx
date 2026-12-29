import { render, screen, waitFor } from "@testing-library/react"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { beforeEach, expect, it, vi } from "vitest"
import { MessagesPage } from "./messaging"

const fixture = vi.hoisted(() => ({
  act: vi.fn().mockResolvedValue({}),
  data: {
    actor: { id: "a", name: "Alex" },
    threads: [{ id: "t", other_id: "b", other: "Sam", messages: [
      { id: "in", sender_id: "b", body: "Hello", at: "2026-12-29T10:00:00Z", read: false },
      { id: "out", sender_id: "a", body: "Hi", at: "2026-12-29T10:01:00Z", read: true },
      { id: "sent", sender_id: "a", body: "Again", at: "2026-12-29T10:02:00Z", read: false }
    ] }]
  }
}))
vi.mock("./api", async importOriginal => ({
  ...await importOriginal<typeof import("./api")>(),
  useApp: () => ({ ...fixture, t: (key: string) => key, lang: "en" })
}))

beforeEach(() => {
  fixture.act.mockClear()
  vi.spyOn(document, "hasFocus").mockReturnValue(true)
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible")
})

function open(path: string) {
  return render(<MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/messaging" element={<MessagesPage/>}/>
    <Route path="/messaging/:id" element={<MessagesPage/>}/>
  </Routes></MemoryRouter>)
}

it("keeps the unread badge until a conversation is opened", () => {
  open("/messaging")
  expect(screen.getByText("1")).toBeInTheDocument()
  expect(fixture.act).not.toHaveBeenCalled()
})

it("marks incoming messages read on opening and shows outgoing statuses", async () => {
  open("/messaging/t")
  await waitFor(() => expect(fixture.act).toHaveBeenCalledWith("read_thread", { id: "t", messages: ["in"] }))
  expect(screen.getByLabelText("Read")).toBeInTheDocument()
  expect(screen.getAllByLabelText("Sent")).toHaveLength(2)
})
