// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { ContinuationExperiment } from "./ContinuationExperiment"
import type { ContinuationCandidate } from "../continuation-experiment"

vi.mock("@lingui/react/macro", () => ({ Trans: ({children}: {children: React.ReactNode}) => <>{children}</> }))
const candidate: ContinuationCandidate = {
  key:"v1", previousPageId:"pg12", nextPageId:"pg13", previousPageNumber:12, nextPageNumber:13,
  previousVersion:1,nextVersion:1,previousSectionId:"left",nextSectionId:"right",
  previousQuestion:4,nextQuestion:5,previousPreview:"4. Example?",nextPreview:"5. Example?",
}
afterEach(cleanup)
function view(candidates: ContinuationCandidate[], onReview = vi.fn(), disabled = false) {
  return <ContinuationExperiment candidates={candidates} onReview={onReview} disabled={disabled}/>
}
describe("continuation review panel", () => {
  it("hides the panel when no possible continuation exists", () => {
    render(view([]))
    expect(screen.queryByRole("heading")).toBeNull()
  })
  it("shows both previews and navigates only when requested", () => {
    const onReview = vi.fn()
    render(view([candidate],onReview))
    expect(screen.getByText("4. Example?")).toBeTruthy()
    expect(screen.getByText("5. Example?")).toBeTruthy()
    expect(onReview).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole("button",{name:"Review next page"}))
    expect(onReview).toHaveBeenCalledWith("pg13")
  })
  it("dismisses a suggestion until its version changes", () => {
    const onReview = vi.fn()
    const rendered=render(view([candidate],onReview))
    fireEvent.click(screen.getByRole("button",{name:"Dismiss"}))
    expect(screen.queryByRole("heading")).toBeNull()
    expect(onReview).not.toHaveBeenCalled()
    rendered.rerender(view([{...candidate,key:"v2"}],onReview))
    expect(screen.getByRole("heading")).toBeTruthy()
  })
  it("blocks navigation when another mutation is pending", () => {
    const onReview=vi.fn()
    render(view([candidate],onReview,true))
    expect((screen.getByRole("button",{name:"Review next page"}) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByRole("button",{name:"Review next page"}))
    expect(onReview).not.toHaveBeenCalled()
  })
})
