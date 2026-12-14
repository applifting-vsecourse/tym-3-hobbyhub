import { Alert, AlertDescription } from "@/components/ui/alert"

import { LegalInlineText } from "@/features/legal/components/LegalDocumentPage/LegalInlineText"
import type { LegalBlock } from "@/features/legal/lib/legalBlocks"

/** One block of a legal text (format in `legalBlocks.ts`). */
export function LegalBlockView({ block }: { block: LegalBlock }) {
  switch (block.kind) {
    case "section":
      return (
        <h2 className="mt-4 typo-h3 text-foreground">
          <LegalInlineText content={block.content} />
        </h2>
      )
    case "subsection":
      return (
        <h3 className="mt-2 typo-title text-foreground">
          <LegalInlineText content={block.content} />
        </h3>
      )
    case "notice":
      return (
        // Part of the text, not an alarm that interrupts a screen reader.
        <Alert role="note">
          <AlertDescription>
            <p>
              <LegalInlineText content={block.content} />
            </p>
          </AlertDescription>
        </Alert>
      )
    case "list":
      return (
        <ul className="flex list-disc flex-col gap-2 pl-6 typo-body text-foreground">
          {block.items.map((item, index) => (
            <li key={index}>
              <LegalInlineText content={item} />
            </li>
          ))}
        </ul>
      )
    case "paragraph":
      return (
        <p className="typo-body text-foreground">
          <LegalInlineText content={block.content} />
        </p>
      )
  }
}
