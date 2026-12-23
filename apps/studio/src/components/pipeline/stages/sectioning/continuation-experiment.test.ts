import { describe, expect, it } from "vitest"
import type { ContentNode, PageDetail, PageSummaryItem } from "@/api/client"
import { continuationExperimentEnabled, findContinuations } from "./continuation-experiment"

type Section = NonNullable<PageDetail["sectioningTree"]>["sections"][number]
const section = (id: string, numbers: number[], extra: Partial<Section> = {}): Section => ({
  sectionId: id, sectionType: "activity_multiple_choice", isPruned: false,
  pageNumber: null, textColor: "#000", backgroundColor: "#fff",
  nodes: numbers.map((n): ContentNode => ({nodeId: `${id}_${n}`, role: "text", text: `${n}. Question?`, isPruned: false})),
  ...extra,
})
const fixtures = () => {
  const pages = [12,13].map(n => ({pageId: `pg${n}`, pageNumber: n, sectioningVersion: 1})) as PageSummaryItem[]
  const details = [
    {pageId: "pg12", versions: {sectioning: 1}, sectioningTree: {reasoning: "", sections: [section("left", [1,2,3,4])]}},
    {pageId: "pg13", versions: {sectioning: 1}, sectioningTree: {reasoning: "", sections: [section("right", [5,6,7,8])]}},
  ] as PageDetail[]
  return {pages, details}
}

describe("continuation experiment", () => {
  it("recognizes the default and legacy Dynamic modes but not By Page, unknown or unavailable config", () => {
    expect(continuationExperimentEnabled({})).toBe(true)
    expect(continuationExperimentEnabled({page_sectioning:{mode:"section"}})).toBe(true)
    expect(continuationExperimentEnabled({page_sectioning:{mode:"page"}})).toBe(false)
    expect(continuationExperimentEnabled({page_sectioning:{mode:"unknown"}})).toBe(false)
    expect(continuationExperimentEnabled(undefined)).toBe(false)
  })
  it("rejects a fixed-layout render strategy even in Dynamic mode", () => {
    expect(continuationExperimentEnabled({page_sectioning:{mode:"dynamic"},default_render_strategy:"fixed_layout",render_strategies:{fixed_layout:{render_type:"fixed_layout"}}})).toBe(false)
  })
  it("suggests adjacent numbered activities without changing saved sections", () => {
    const {pages, details} = fixtures()
    const before = structuredClone({pages, details})
    const result = findContinuations(pages, details, true)
    expect(result).toHaveLength(1)
    expect(result[0]).toMatchObject({previousPageId:"pg12",nextPageId:"pg13",previousSectionId:"left",nextSectionId:"right",previousQuestion:4,nextQuestion:5})
    expect({pages, details}).toEqual(before)
  })
  it("reads separately tagged printed activity numbers and question roles", () => {
    const {pages, details} = fixtures()
    for (const [i, numbers] of [[0,[1,2]],[1,[3,4]]] as const) {
      const row = details[i].sectioningTree!.sections[0]
      row.nodes = numbers.flatMap(n => [{nodeId:`n${n}`,role:"activity_number",text:`${n}.`,isPruned:false},
        {nodeId:`q${n}`,role:"activity_question",text:"Example?",isPruned:false}])
    }
    expect(findContinuations(pages, details, true)[0]).toMatchObject({previousQuestion:2,nextQuestion:3})
  })
  it("does not treat numbered answer options as questions", () => {
    const {pages, details} = fixtures()
    for (const row of details) {
      const s = row.sectioningTree!.sections[0]
      s.nodes = [{nodeId:"options",structure:"activity_option",isPruned:false,children:s.nodes}]
    }
    expect(findContinuations(pages, details, true)).toEqual([])
  })
  it("does not enable itself", () => {
    const {pages, details} = fixtures()
    expect(findContinuations(pages, details, false)).toEqual([])
  })
  it("rejects incomplete or stale results", () => {
    const {pages, details} = fixtures()
    expect(findContinuations(pages, details.slice(0,1), true)).toEqual([])
    details[1].versions.sectioning = 2
    expect(findContinuations(pages, details, true)).toEqual([])
  })
  it("does not bridge a gap in page numbers or a missing page", () => {
    const {pages, details} = fixtures()
    pages[1].pageNumber = 14
    expect(findContinuations(pages, details, true)).toEqual([])
  })
  it("rejects a new instruction or title", () => {
    const {pages, details} = fixtures()
    details[1].sectioningTree!.sections[0].nodes.unshift({nodeId:"h", role:"heading", text:"Exercise B",isPruned:false})
    expect(findContinuations(pages, details, true)).toEqual([])
  })
  it("rejects restarted numbering", () => {
    const {pages, details} = fixtures()
    details[1].sectioningTree!.sections = [section("right", [1,2])]
    expect(findContinuations(pages, details, true)).toEqual([])
  })
  it("rejects discontinuous numbers", () => {
    const {pages, details} = fixtures()
    details[1].sectioningTree!.sections = [section("right", [5,7])]
    expect(findContinuations(pages, details, true)).toEqual([])
  })
  it("rejects different activity types and pruned boundaries", () => {
    const {pages, details} = fixtures()
    const right = details[1].sectioningTree!.sections[0]
    right.sectionType = "activity_true_false"
    expect(findContinuations(pages, details, true)).toEqual([])
    right.sectionType = "activity_multiple_choice"
    right.isPruned = true
    expect(findContinuations(pages, details, true)).toEqual([])
  })
  it("rejects already merged sections and fixed layout viewports", () => {
    const {pages, details} = fixtures()
    const left = details[0].sectioningTree!.sections[0]
    Object.assign(left, {sourcePageIds:["pg11"]})
    expect(findContinuations(pages, details, true)).toEqual([])
    Object.assign(left, {sourcePageIds:[],viewport:{width:100,height:200}})
    expect(findContinuations(pages, details, true)).toEqual([])
  })
  it("updates dismissal identity when the version changes", () => {
    const {pages, details} = fixtures()
    const initial = findContinuations(pages, details, true)[0]
    pages[1].sectioningVersion = 2
    details[1].versions.sectioning = 2
    expect(findContinuations(pages, details, true)[0].key).not.toBe(initial.key)
  })
})
