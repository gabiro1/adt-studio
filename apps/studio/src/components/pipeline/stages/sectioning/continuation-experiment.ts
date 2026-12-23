import type { ContentNode, PageDetail, PageSummaryItem } from "@/api/client"
import { isFixedLayoutConfig } from "@/lib/render-strategy"

type Summary = Pick<PageSummaryItem, "pageId" | "pageNumber" | "sectioningVersion">
type Section = NonNullable<PageDetail["sectioningTree"]>["sections"][number] & {
  sourcePageIds?: string[]
  viewport?: unknown
}
type Detail = Pick<PageDetail, "pageId" | "versions" | "sectioningTree">

export type ContinuationCandidate = {
  key: string
  previousPageId: string
  nextPageId: string
  previousPageNumber: number
  nextPageNumber: number
  previousVersion: number
  nextVersion: number
  previousSectionId: string
  nextSectionId: string
  previousQuestion: number
  nextQuestion: number
  previousPreview: string
  nextPreview: string
}

// Conservative feasibility probe; never calls a model, mutates a book or infers
// question numbers from section identifiers.
function visibleLeaves(nodes: ContentNode[]): ContentNode[] {
  return nodes.flatMap(node => node.isPruned || node.structure === "activity_option" ? [] :
    node.children?.length ? visibleLeaves(node.children) : [node])
}

function numberAt(nodes: ContentNode[], index: number): number | null {
  const node = nodes[index]
  if (!node) return null
  if (node.role === "activity_number") {
    // The real tree can keep a printed question number as a separate leaf.
    // A following question is necessary so a numbered label is not mistaken
    // for an exercise item.
    const match = node.text?.trim().match(/^(\d{1,3})[.)]?$/)
    return match && nodes[index + 1]?.role === "activity_question" ? Number(match[1]) : null
  }
  if (node.role !== "text" && node.role !== "activity_question") return null
  const match = node.text?.trim().match(/^(\d{1,3})[.)]\s+\S/)
  return match ? Number(match[1]) : null
}

function questionNumbers(nodes: ContentNode[]): number[] {
  return nodes.map((_node, index) => numberAt(nodes, index)).filter((n): n is number => n !== null)
}

function sequential(numbers: number[]): boolean {
  return numbers.length >= 2 && numbers.every((n, i) => i === 0 || n === numbers[i - 1] + 1)
}

function preview(nodes: ContentNode[]): string {
  return nodes.flatMap(n => typeof n.text === "string" ? [n.text.trim()] : []).filter(Boolean).join(" ").slice(0, 180)
}

function eligible(section: Section | undefined): section is Section {
  return !!section && !section.isPruned && !section.viewport &&
    !section.sourcePageIds?.length && section.sectionType.startsWith("activity_")
}

/** Use the same effective-mode defaults as Sectioning and do not guess a
 * configuration while it is loading. Fixed-layout is outside this experiment. */
export function continuationExperimentEnabled(config: Record<string, unknown> | undefined): boolean {
  if (!config || isFixedLayoutConfig(config)) return false
  const mode = (config.page_sectioning as { mode?: unknown } | undefined)?.mode
  return mode === undefined || mode === "dynamic" || mode === "section"
}

/** Only compare adjacent, successfully loaded, unchanged ordinary pages. Do not
 * bridge missing page results or pruned boundary sections. */
export function findContinuations(
  pages: Summary[],
  details: Detail[],
  allowed: boolean
): ContinuationCandidate[] {
  if (!allowed) return []
  const byId = new Map(details.map(detail => [detail.pageId, detail]))
  const candidates: ContinuationCandidate[] = []
  for (let i = 1; i < pages.length; i++) {
    const left = pages[i - 1], right = pages[i]
    if (right.pageNumber !== left.pageNumber + 1) continue
    const a = byId.get(left.pageId), b = byId.get(right.pageId)
    if (!a || !b) continue
    const av = a.versions.sectioning, bv = b.versions.sectioning
    if (av === null || bv === null || av !== left.sectioningVersion || bv !== right.sectioningVersion) continue
    const prev = a.sectioningTree?.sections.at(-1) as Section | undefined
    const next = b.sectioningTree?.sections[0] as Section | undefined
    if (!eligible(prev) || !eligible(next) || prev.sectionType !== next.sectionType) continue
    const prevNodes = visibleLeaves(prev.nodes), nextNodes = visibleLeaves(next.nodes)
    const x = questionNumbers(prevNodes), y = questionNumbers(nextNodes)
    if (!sequential(x) || !sequential(y)) continue
    const last = x[x.length - 1], first = y[0]
    if (last + 1 !== first || numberAt(nextNodes, 0) !== first) continue
    candidates.push({
      key: JSON.stringify([left.pageId, prev.sectionId, av, right.pageId, next.sectionId, bv]),
      previousPageId: left.pageId, nextPageId: right.pageId,
      previousPageNumber: left.pageNumber, nextPageNumber: right.pageNumber,
      previousVersion: av, nextVersion: bv,
      previousSectionId: prev.sectionId, nextSectionId: next.sectionId,
      previousQuestion: last, nextQuestion: first,
      previousPreview: preview(prevNodes), nextPreview: preview(nextNodes),
    })
  }
  return candidates
}
