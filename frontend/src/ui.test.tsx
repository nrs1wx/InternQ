import { act, fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { Avatar, CompanyMark, FormModal, Score, StyledSelect } from "./ui"

vi.mock("./api", async importOriginal => ({ ...await importOriginal<typeof import("./api")>(), useApp: () => ({ t: (key: string) => key }) }))

describe("workspace components", () => {
  it("renders initials", () => {
    render(<Avatar name="Aisha Sadykova"/>)
    expect(screen.getByText("AS")).toBeInTheDocument()
  })
  it("shows a photo and falls back to initials when it fails", () => {
    const { container } = render(<Avatar name="Aisha Sadykova" photo="/photo.jpg"/>)
    const image = container.querySelector("img")!
    expect(image).toHaveAttribute("src", "/photo.jpg")
    fireEvent.error(image)
    expect(screen.getByText("AS")).toBeInTheDocument()
  })
  it("renders a company mark", () => {
    render(<CompanyMark name="Aster Labs"/>)
    expect(screen.getByText("AL")).toBeInTheDocument()
  })
  it("shows unknown scores without a percentage", () => {
    render(<Score score={null}/>)
    expect(screen.getByText("—")).toBeInTheDocument()
  })
  it("distinguishes high scores", () => {
    render(<Score score={75}/>)
    expect(screen.getByText("75%")).toHaveClass("score-high")
  })
  it("submits form values", async () => {
    const save = vi.fn().mockResolvedValue(undefined)
    render(<FormModal title="Post" fields={[{ name: "body", label: "Body", required: true }]} onClose={() => {}} onSubmit={save}/>)
    fireEvent.change(screen.getByLabelText(/Body/), { target: { value: "Hello" } })
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Save" })) })
    await vi.waitFor(() => expect(save).toHaveBeenCalledWith({ body: "Hello" }))
  })
})

describe("styled selection", () => {
  it("selects an option with the keyboard", () => {
    const change = vi.fn()
    render(<StyledSelect label="Format" value="Hybrid" onChange={change} options={[["Hybrid", "Hybrid"], ["Remote", "Remote"]]}/>)
    const trigger = screen.getByRole("button", { name: "Format" })
    fireEvent.keyDown(trigger, { key: "ArrowDown" })
    fireEvent.keyDown(trigger, { key: "ArrowDown" })
    fireEvent.keyDown(trigger, { key: "Enter" })
    expect(change).toHaveBeenCalledWith("Remote")
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument()
  })
})
