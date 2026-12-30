import { useTranslation } from "react-i18next"

// The recommendations are a fixed text of the app, not a versioned legal
// document: nobody agrees to them, so there is nothing to keep older copies of.
const SECTIONS = [
  {
    titleKey: "safety.before.title",
    itemKeys: [
      "safety.before.profile",
      "safety.before.tell",
      "safety.before.money",
      "safety.before.contact",
    ],
  },
  {
    titleKey: "safety.during.title",
    itemKeys: [
      "safety.during.public",
      "safety.during.transport",
      "safety.during.leave",
      "safety.during.drink",
    ],
  },
  {
    titleKey: "safety.after.title",
    itemKeys: ["safety.after.emergency", "safety.after.report", "safety.after.block"],
  },
] as const

export function SafetyGuidance() {
  const { t } = useTranslation()

  return (
    <article className="flex flex-col gap-8">
      <header className="flex flex-col gap-3">
        <h1 className="typo-h1 text-foreground">{t("safety.title")}</h1>
        <p className="max-w-prose typo-body-lg text-foreground">{t("safety.intro")}</p>
      </header>
      {SECTIONS.map(({ titleKey, itemKeys }) => (
        <section
          key={titleKey}
          className="flex flex-col gap-3"
        >
          <h2 className="typo-h3 text-foreground">{t(titleKey)}</h2>
          <ul className="flex max-w-prose list-disc flex-col gap-2 pl-6 typo-body text-foreground">
            {itemKeys.map((key) => (
              <li key={key}>{t(key)}</li>
            ))}
          </ul>
        </section>
      ))}
    </article>
  )
}
