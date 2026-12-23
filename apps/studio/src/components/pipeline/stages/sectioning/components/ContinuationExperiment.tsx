import { useState } from "react"
import { Trans } from "@lingui/react/macro"
import { Button } from "@/components/ui/button"
import type { ContinuationCandidate } from "../continuation-experiment"

export function ContinuationExperiment({
  candidates, onReview, disabled,
}: {
  candidates: ContinuationCandidate[]
  onReview: (pageId: string) => void
  disabled: boolean
}) {
  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set())
  const visible = candidates.filter(candidate => !dismissed.has(candidate.key))
  if (!visible.length) return null
  return (
    <section aria-labelledby="continuation-experiment-title" className="rounded-lg border bg-card p-3 space-y-3">
      <h2 id="continuation-experiment-title" className="text-sm font-semibold">
        <Trans>Possible cross-page activities</Trans>
      </h2>
      <p className="text-xs text-muted-foreground">
        <Trans>Review the two pages before merging. No content has been changed. Use the existing Merge menu on the next page to merge into the previous page.</Trans>
      </p>
      <ul className="space-y-2">
        {visible.map(c => (
          <li key={c.key} className="rounded border p-3 space-y-2">
            <p className="text-sm font-medium">
              <Trans>Questions {c.previousQuestion} and {c.nextQuestion} may continue across pages {c.previousPageNumber} and {c.nextPageNumber}.</Trans>
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="min-w-0 rounded bg-muted p-2 text-xs break-words">
                <span className="font-medium"><Trans>Page {c.previousPageNumber}</Trans></span>
                <p>{c.previousPreview}</p>
              </div>
              <div className="min-w-0 rounded bg-muted p-2 text-xs break-words">
                <span className="font-medium"><Trans>Page {c.nextPageNumber}</Trans></span>
                <p>{c.nextPreview}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" disabled={disabled} onClick={() => onReview(c.nextPageId)}>
                <Trans>Review next page</Trans>
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setDismissed(previous => new Set([...previous, c.key]))}>
                <Trans>Dismiss</Trans>
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
