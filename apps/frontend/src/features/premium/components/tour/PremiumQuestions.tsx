import { useId } from "react"
import { useTranslation } from "react-i18next"

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"

const QUESTIONS = ["payment", "cancel", "end", "headStart"] as const

/** What people want to know before they pay. The first answer is open: it is about the money. */
export function PremiumQuestions() {
  const { t } = useTranslation()
  const headingId = useId()

  return (
    <section
      aria-labelledby={headingId}
      className="flex max-w-3xl flex-col gap-4"
    >
      <h2
        id={headingId}
        className="typo-h2 text-foreground md:typo-h1"
      >
        {t("premium.tour.questions.title")}
      </h2>
      <Accordion
        type="single"
        collapsible
        defaultValue={QUESTIONS[0]}
        className="border-y border-border"
      >
        {QUESTIONS.map((question) => (
          <AccordionItem
            key={question}
            value={question}
            className="border-border"
          >
            <AccordionTrigger>{t(`premium.tour.questions.${question}.question`)}</AccordionTrigger>
            <AccordionContent className="max-w-prose text-muted-foreground">
              {t(`premium.tour.questions.${question}.answer`)}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  )
}
