# #1300 — assisted cross-page activity detection (experiment)

**Status:** experimental, not an approved spec or a production implementation. This branch is for evaluation only and must not be merged as-is.

## Motivation

The existing manual cross-page merge can combine a textbook activity split across pages, but the editor has to discover the split first. Issue [#1300](https://github.com/unicef/adt-studio/issues/1300) requests detection and assisted review. SPEC-0003 explicitly defers automatic cross-page merging; the production contract requires review/approval before implementation.

## Implemented in this experiment

In Sectioning → Overview, when current, dynamic, non-fixed-layout saved data contains a high-confidence numbering continuation, the panel shows both textual previews, page numbers, and the consecutive question numbers. It links to the second page, where the user can use Studio's existing explicit Merge controls. Clicking review or dismiss never mutates a book. The detection reads only the data Overview already loads; it adds no API request, model call, storage mutation, dependency, stage-run logic or migration. No panel on unmatched pages, in Storyboard, or when the mode is not eligible. Dismissal is scoped to the currently open overview and the two saved versions.

Rules accept consecutive Arabic-digit question numbering, including separate activity_number/activity_question leaves, with matching activity types and at least two consecutive numbers on each side. Reject unrelated instructions/headings at the start of the next section, mismatched section types, missing/stale page data, pruned boundaries, previously merged sections, fixed-layout viewports, and non-consecutive page numbers. Numbered options are excluded.

## Proposal for review

1. Begin with only Dynamic numbered activities. Measure precision and recall on a labeled, permissioned corpus of textbook boundaries, including confusing negatives, different activity conventions and languages. Do not claim measured performance or user outcomes until tested on real representative books.
2. Decide which navigation/confirmation experience is preferable. The experiment deliberately routes through the manual workflow. If direct approval in the panel is wanted, preserve the existing explicit warnings and version guards by resolving current stable IDs to indices, checking both displayed versions, then using the existing cross-page merge route. The current UI says the action cannot be undone; history preservation is not proof of user-visible undo. Confirm recovery semantics with maintainers before promising them.
3. Consider chains, tables, prose, split pages, dismissal persistence and batch confirmation only in a subsequent reviewed design. No automatic merges; no new provider calls; no API changes in the first reviewable slice. Align strings with all six Studio locales before production.
4. Product and non-author maintainer sign-off on proposed SPEC-0003 amendment before any upstream implementation. Release requires green CI plus visual checks.

## Acceptance coverage / limitations

On fork baseline 5262453, the detector, review panel and existing Sectioning confirmation suites passed (3 files, 22 tests); Studio TypeScript build and git diff --check also passed. UI tests use the repository’s existing Lingui mock pattern, not a running browser. The experiment includes pure detector tests and UI component tests with synthetic trees. It does not establish real-book accuracy; no paid provider was used, no actual workbook was mutated, and no upstream production code is proposed here. Full release and real-browser acceptance, cross-page merge transaction and undo/recovery, translation catalog review, and benchmark corpus remain open. AI assistance was used in drafting the experiment.

To try the branch locally: follow Studio setup instructions in README, open a Dynamic sectioned test book, choose Sectioning's Overview, and inspect a numbered cross-page activity. Open a copy, not an irreplaceable book.
