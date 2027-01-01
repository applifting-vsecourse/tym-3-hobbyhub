import { useState } from "react"
import { toast } from "sonner"

import florbalPhoto from "@/assets/event-photos/florbal.jpg"
import volejbalPhoto from "@/assets/event-photos/volejbal.jpg"
import { AgendaRow } from "@/components/hobbyhub/landing/AgendaRow"
import { DayTile } from "@/components/hobbyhub/landing/DayTile"
import { FlipDay } from "@/components/hobbyhub/landing/FlipDay"
import { ForOrganizers } from "@/components/hobbyhub/landing/ForOrganizers"
import { HeroSearch } from "@/components/hobbyhub/landing/HeroSearch"
import { HostInvitation } from "@/components/hobbyhub/landing/HostInvitation"
import { PhotoHero } from "@/components/hobbyhub/landing/PhotoHero"
import { Button } from "@/components/ui/button"

import { Example } from "@/features/design-system/components/Example"
import { ShowcaseSection } from "@/features/design-system/components/ShowcaseSection"

const DAYS = [
  { label: "Středa", shortLabel: "St", dayOfMonth: 16, question: "ve středu?", events: "1 akce" },
  { label: "Čtvrtek", shortLabel: "Čt", dayOfMonth: 17, question: "ve čtvrtek?", events: "3 akce" },
  { label: "Pátek", shortLabel: "Pá", dayOfMonth: 18, question: "v pátek?", events: null },
]

/** The parts only the landing page uses; picking a day turns the title over. */
export function LandingSection() {
  const [selected, setSelected] = useState(1)

  return (
    <ShowcaseSection
      id="uvodni-stranka"
      title="Úvodní stránka"
      description="Fotka s překlápěcím nadpisem a hledáním, týden po dnech, řádek programu, pozvánka k pořádání a rámeček pro organizátora. Jen na úvodní stránce, jinde platí běžné karty a řádky."
    >
      <PhotoHero
        photo={{ src: volejbalPhoto, alt: "Plážový volejbal v parku" }}
        title={
          <>
            Co děláš
            <br />
            <FlipDay
              day={DAYS[selected]?.question ?? "dnes?"}
              intro={[]}
            />
          </>
        }
        text="Ať už hledáš spoluhráče pro sport, deskovky, nebo chceš zorganizovat svoji akci."
        search={
          <HeroSearch
            label="Hledat akce"
            placeholder="Název, místo nebo aktivita"
            action="Hledat"
          />
        }
      />
      <Example label="Dny týdne: vybraný, s akcemi, prázdný">
        <div className="grid w-full max-w-xl grid-cols-3 gap-3">
          {DAYS.map(({ label, shortLabel, dayOfMonth, events }, index) => (
            <DayTile
              key={label}
              label={label}
              shortLabel={shortLabel}
              dayOfMonth={dayOfMonth}
              note={events ?? "Začni ty"}
              name={`${label} ${dayOfMonth}. prosince, ${events ?? "Začni ty"}`}
              isEmpty={events === null}
              isSelected={index === selected}
              onSelect={() => setSelected(index)}
            />
          ))}
        </div>
      </Example>
      <Example label="Řádek programu">
        <div className="w-full">
          <AgendaRow
            time="18:30"
            title="Čtvrteční florbal"
            details="Hala Žižkov · začátečníci · pořádá Marek"
            taken={7}
            max={10}
            photo={{ src: florbalPhoto, alt: "" }}
          />
        </div>
      </Example>
      <Example label="Pozvánka k pořádání">
        <div className="max-w-md">
          <HostInvitation
            day="Pátek 18. prosince"
            title="V pátek zatím nikdo nezve. Začni ty."
            text="Vypiš akci, řekni, kolik lidí potřebuješ, a nech místa zaplnit."
            action={
              <Button
                size="xl"
                variant="outline"
                className="border-highlight text-highlight"
                onClick={() => toast("Vypsat akci")}
              >
                Vypsat akci na pátek
              </Button>
            }
          />
        </div>
      </Example>
      <Example label="Pro organizátora: hřiště s volným místem a tři kroky">
        <div className="w-full">
          <ForOrganizers />
        </div>
      </Example>
    </ShowcaseSection>
  )
}
