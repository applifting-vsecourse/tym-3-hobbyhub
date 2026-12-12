import { useState } from "react"
import { toast } from "sonner"

import deskovkyPhoto from "@/assets/event-photos/deskovky.jpg"
import florbalPhoto from "@/assets/event-photos/florbal.jpg"
import volejbalPhoto from "@/assets/event-photos/volejbal.jpg"
import vyletPhoto from "@/assets/event-photos/vylet.jpg"
import { AdminTable } from "@/components/hobbyhub/AdminTable"
import { CountdownCard } from "@/components/hobbyhub/cards/CountdownCard"
import { EventCard } from "@/components/hobbyhub/cards/EventCard"
import { EventDetailCard } from "@/components/hobbyhub/cards/EventDetailCard"
import { EventPhoto } from "@/components/hobbyhub/cards/EventPhoto"
import { FriendsGoing } from "@/components/hobbyhub/cards/FriendsGoing"
import { GroupRow } from "@/components/hobbyhub/cards/GroupRow"
import { JoinRequestCard } from "@/components/hobbyhub/cards/JoinRequestCard"
import { OrganizerCard } from "@/components/hobbyhub/cards/OrganizerCard"
import { ScheduleRow } from "@/components/hobbyhub/cards/ScheduleRow"
import { TicketCard } from "@/components/hobbyhub/cards/TicketCard"
import { ChatShare } from "@/components/hobbyhub/ChatShare"
import { AddressSearch } from "@/components/hobbyhub/fields/AddressSearch"
import { Hero } from "@/components/hobbyhub/Hero"
import { Loader, type LoaderVariant } from "@/components/hobbyhub/Loader"
import { ApproximateAreaMark } from "@/components/hobbyhub/map/ApproximateAreaMark"
import { EventClusterPin, EventPin } from "@/components/hobbyhub/map/EventPin"
import { GroupClusterPin, GroupPin } from "@/components/hobbyhub/map/GroupPin"
import { MapPin } from "@/components/hobbyhub/map/MapPin"
import { BottomNav } from "@/components/hobbyhub/navigation/BottomNav"
import { RatingScore } from "@/components/hobbyhub/rating/RatingScore"
import { StarRatingInput } from "@/components/hobbyhub/rating/StarRatingInput"
import { FreeSeatsLabel, RosterSummary } from "@/components/hobbyhub/seats/FreeSeats"
import { RosterRow } from "@/components/hobbyhub/seats/RosterRow"
import { RosterSeats } from "@/components/hobbyhub/seats/RosterSeats"
import { Seat } from "@/components/hobbyhub/seats/Seat"
import { SeatMeter } from "@/components/hobbyhub/seats/SeatMeter"
import { YourSeat } from "@/components/hobbyhub/seats/YourSeat"
import { StatusBadge } from "@/components/hobbyhub/StatusBadge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

import { ShareEventDemo } from "@/features/design-system/components/SheetDemos"
import { Example, ShowcaseSection } from "@/features/design-system/components/ShowcaseSection"

const ADMIN_TABLE_EXAMPLE = [
  { name: "Jana Nováková", email: "jana@example.com", isBlocked: false },
  { name: "Petr Svoboda", email: "petr@example.com", isBlocked: true },
]

const CAPACITY_EXAMPLES = [
  { label: "7 z 10", taken: 7, min: 10 },
  { label: "5 z 5", taken: 5, min: 5 },
  { label: "4 z 6", taken: 4, min: 6 },
  { label: "8 z 12 (minimum 10)", taken: 8, min: 10, max: 12 },
]

const LOADER_VARIANTS: { variant: LoaderVariant; usage: string }[] = [
  { variant: "ball", usage: "Míč skáče · výpis akcí" },
  { variant: "volleyball", usage: "Volejbal · odesílání" },
  { variant: "dice", usage: "Kostka · výběr náhradníka" },
  { variant: "seats", usage: "Místa · soupiska a kapacita" },
  { variant: "bike", usage: "Kolo · mapa a okolí" },
  { variant: "player", usage: "Panáček · hledání hráčů" },
]

const notify = (message: string) => () => toast(message)

function AddressSearchExample() {
  const [address, setAddress] = useState("")
  return (
    <div className="w-full max-w-sm">
      <AddressSearch
        isStreetAllowed
        value={address}
        onSelect={(picked) => setAddress(picked.label)}
        placeholder="Najít adresu"
      />
    </div>
  )
}

function BottomNavExample() {
  return (
    <div className="w-full max-w-sm overflow-hidden rounded-lg border border-border bg-background">
      <BottomNav
        active="discover"
        isSignedIn
        hasNewRequests
      />
    </div>
  )
}

function RatingInputDemo() {
  const [stars, setStars] = useState<number | null>(null)
  return (
    <Example
      label="Zadání hvězdiček"
      className="flex-col items-start gap-2"
    >
      <span
        id="rating-input-demo"
        className="typo-label-lg text-foreground"
      >
        Jak se ti akce líbila?
      </span>
      <StarRatingInput
        value={stars}
        onValueChange={setStars}
        aria-labelledby="rating-input-demo"
      />
      <span className="typo-small text-muted-foreground">
        {stars === null ? "Nic nevybráno" : `Vybráno ${stars} z 5`}
      </span>
    </Example>
  )
}

// Two hours from when the page was opened, so the countdown runs.
const COUNTDOWN_DEMO_START = new Date(Date.now() + 2 * 60 * 60 * 1000)

export function DomainSections() {
  return (
    <>
      <ShowcaseSection
        id="mista"
        title="Místo a ukazatel míst"
        description="Kapacita jako místa u stolu místo procent: plný kruh obsazeno, čárkovaný chybí (počítá se do minima), prázdný volno nad minimem."
      >
        <Example
          label="Místo — obsazeno, chybí, volno"
          className="items-center"
        >
          <Seat state="taken" />
          <Seat state="missing" />
          <Seat state="free" />
        </Example>
        {CAPACITY_EXAMPLES.map(({ label, ...capacity }) => (
          <Example
            key={label}
            label={`Ukazatel míst ${label} — normální a malé`}
            className="items-center gap-8"
          >
            <SeatMeter {...capacity} />
            <SeatMeter
              size="sm"
              {...capacity}
            />
          </Example>
        ))}
      </ShowcaseSection>

      <ShowcaseSection
        id="soupiska"
        title="Soupiska míst"
        description="Každá akce je soupiska. Obsazená místa jsou avatary aktivit, místa chybějící do minima přerušované kruhy s plusem, volná místa nad minimem prázdné kroužky. Velikosti sm, md, lg a xl, světlý a tmavý povrch."
      >
        <Example label="Světlý povrch — sm, md, lg">
          <div className="flex flex-col gap-4">
            <RosterSeats
              size="sm"
              taken={7}
              capacity={10}
            />
            <RosterSeats
              size="md"
              taken={4}
              min={6}
              capacity={10}
            />
            <RosterSeats
              size="lg"
              taken={9}
              capacity={10}
            />
          </div>
        </Example>
        <Example label="Tmavý povrch (signal) — lg">
          <div className="rounded-xl bg-signal p-5">
            <RosterSeats
              size="lg"
              surface="dark"
              taken={2}
              min={3}
              capacity={10}
            />
          </div>
        </Example>
      </ShowcaseSection>

      <ShowcaseSection
        id="hrdinska-plocha"
        title="Hrdinská plocha"
        description="Tmavá plocha se soupiskou. Na mobilu pod sebou, od šířky md text vedle soupisky. Barva signal se používá jen tady, v pásu soupisky v e-mailu, na kartě Soupiska na desktopu a ve štítku „chybí N“."
      >
        <Hero
          kicker="Čtvrteční florbal · dnes 19:00"
          title="Doplňte chybějící hráče dřív, než se akce zruší"
          text="Chybí 3 do minima. Jedno z nich může být tvoje."
          taken={7}
          capacity={10}
          action={<Button onClick={notify("Místo obsazeno")}>Obsadit místo</Button>}
          secondaryAction={<Button variant="secondary">Vypsat akci</Button>}
        />
      </ShowcaseSection>

      <ShowcaseSection
        id="karty"
        title="Karta akce a řádek rozpisu"
        description="Karta akce má zaoblení xl, ostatní karty lg, bez gradientů a stínů. Ve výpisech se používá řádek rozpisu bez karty; detailní karta slouží pro detail a náhled z mapy."
      >
        <Example label="Karta akce (vzhled Soupiska)">
          <div className="grid w-full gap-4 sm:grid-cols-2">
            <EventCard
              title="Čtvrteční florbal"
              isPromoted
              when="Dnes 19:00"
              meta="ZŠ Kobylisy · pokročilí"
              taken={7}
              min={8}
              max={10}
              photo={{ src: florbalPhoto, alt: "Hráči florbalu v tělocvičně" }}
            />
            <EventCard
              title="Deskovky v herně"
              when="Pá 18:30"
              meta="Herna Dobrá Kostka · začátečníci"
              taken={6}
              min={4}
              max={6}
              photo={{ src: deskovkyPhoto, alt: "Desková hra rozložená na stole" }}
            />
            <EventCard
              title="Šachy v kavárně (bez fotky)"
              when="Zítra 16:00"
              meta="Kavárna Šach, Brno-střed · pokročilí"
              taken={1}
              min={2}
              max={2}
              activity="sachy"
            />
          </div>
        </Example>
        <Example label="Karty úvodní stránky (#215): Vstupenka, Odpočet, Organizátor">
          <div className="grid w-full gap-4 md:grid-cols-3">
            <TicketCard
              title="Středeční florbal Letná"
              day="st 25. 11."
              time="19:00"
              place="Hala Letná, Praha 7"
              activity="florbal"
              taken={10}
              min={10}
              max={14}
              friends={[{ name: "tomas.b", photo: null }]}
              viewerState="PENDING"
            />
            <CountdownCard
              title="Malá kopaná na umělce"
              startAt={COUNTDOWN_DEMO_START}
              activity="fotbal"
              activityLabel="Fotbal"
              place="Kobylisy, Praha 8"
              taken={3}
              min={4}
              max={4}
            />
            <OrganizerCard
              title="Okruh kolem Slap, 70 km"
              when="so 28. 11. · 9:00"
              organizerName="pedal_petra"
              organizerScore={{ average: 4.9, count: 44 }}
              activity="cyklistika"
              taken={7}
              min={6}
              max={10}
              viewerState="JOINED"
            />
          </div>
        </Example>
        <Example label="Volná místa, souhrn velké soupisky a přátelé">
          <div className="flex w-full flex-col gap-3">
            <div className="flex flex-wrap items-center gap-6">
              <FreeSeatsLabel
                taken={2}
                max={8}
              />
              <FreeSeatsLabel
                taken={5}
                max={8}
              />
              <FreeSeatsLabel
                taken={7}
                max={8}
              />
            </div>
            <RosterSummary
              taken={9}
              min={12}
              max={20}
            />
            <FriendsGoing
              friends={[
                { name: "anna_k", photo: null },
                { name: "tomas.b", photo: null },
              ]}
            />
          </div>
        </Example>
        <Example label="Řádek rozpisu">
          <div className="flex w-full max-w-md flex-col">
            <ScheduleRow
              day="15. 10."
              time="čt 19:00"
              title="Čtvrteční florbal"
              subtitle="Hala ZŠ Dolní, pokročilí"
              taken={7}
              min={10}
              photo={{ src: florbalPhoto, alt: "Hráči florbalu v tělocvičně" }}
              details="Pořádá Florbal Kobylisy · 80 Kč"
              badge={<StatusBadge status="approved" />}
            />
            <ScheduleRow
              day="Zítra"
              time="20:30"
              title="Volejbal pod lampami (bez fotky)"
              isPromoted
              subtitle="Stromovka, mírně pokročilí"
              taken={5}
              min={5}
              activity="volejbal"
            />
          </div>
        </Example>
        <Example label="Řádek skupiny">
          <div className="flex w-full max-w-md flex-col">
            <GroupRow
              title="Čtvrteční florbalisté"
              subtitle="Praha 8 · florbal · 14 členů"
              activity="florbal"
              schedule="Každý čtvrtek 19:00"
              description="Hrajeme pro radost, ne o body. Hledáme hlavně lidi, kteří chtějí chodit pravidelně a nevadí jim, že se po hře jde na pivo."
              badge="Veřejná"
            />
            <GroupRow
              title="Cyklovýlety bez cíle"
              subtitle="Cyklistika · 2 členové"
              activity="cyklistika"
              badge="Organizátor"
            />
          </div>
        </Example>
        <Example label="Karta akce (detail) — chybí / naplněno">
          <div className="grid w-full gap-4 sm:grid-cols-2">
            <EventDetailCard
              activity="florbal"
              title="Čtvrteční florbal"
              day="Dnes"
              isToday
              time="19:00"
              endTime="20:30"
              place="Hala ZŠ Dolní"
              level="Pokročilí"
              taken={7}
              min={10}
              action={<Button onClick={notify("Žádost odeslána")}>Požádat o účast</Button>}
            />
            <EventDetailCard
              activity="florbal"
              title="Čtvrteční florbal"
              day="16. 10."
              time="pá 19:00"
              endTime="20:30"
              place="Hala ZŠ Dolní"
              level="Pokročilí"
              taken={5}
              min={5}
              action={<Button variant="outline">Zapsat se jako náhradník</Button>}
            />
          </div>
        </Example>
        <Example label="Fotka akce — zaoblení md, lg, xl">
          <div className="grid w-full gap-4 sm:grid-cols-3">
            <EventPhoto
              src={volejbalPhoto}
              alt="Volejbal na hřišti"
              rounding="md"
            />
            <EventPhoto
              src={vyletPhoto}
              alt="Skupina na výletě v přírodě"
              rounding="lg"
            />
            <EventPhoto
              src={florbalPhoto}
              alt="Hráči florbalu v tělocvičně"
              rounding="xl"
            />
          </div>
        </Example>
      </ShowcaseSection>

      <ShowcaseSection
        id="radek-soupisky"
        title="Řádek soupisky, Tvoje místo a žádost o účast"
        description="Čárkuje se jen kruh místo avatara, ne celý řádek. Hlavní akce „Obsadit místo“ je uvnitř komponenty Tvoje místo, ne pod ní."
      >
        <Example label="Řádek soupisky — člověk, čeká, volné místo">
          <div className="flex w-full max-w-md flex-col gap-2">
            <RosterRow
              kind="person"
              avatar="florbalista"
              name="Tomáš_N"
              note="Organizátor"
            />
            <RosterRow
              kind="pending"
              avatar="hrac-her"
              name="Tomáš_N"
              note="Žádost odeslána"
            />
            <RosterRow
              kind="free"
              action={
                <ShareEventDemo
                  trigger={
                    <Button
                      size="sm"
                      variant="outline"
                    >
                      Sdílet do chatu
                    </Button>
                  }
                />
              }
            />
          </div>
        </Example>
        <Example label="Tvoje místo — světlý a tmavý povrch">
          <div className="grid w-full gap-4 sm:grid-cols-2">
            <YourSeat
              description="Organizátor žádost schválí ručně. Odhlásit se můžeš do čt 12:00."
              action={<Button>Obsadit místo</Button>}
            />
            <YourSeat
              surface="dark"
              description="Organizátor žádost schválí ručně. Odhlásit se můžeš do čt 12:00."
              action={<Button>Obsadit místo</Button>}
            />
          </div>
        </Example>
        <Example label="Žádost o účast">
          <JoinRequestCard
            className="max-w-sm"
            name="Honza_K"
            hasVerifiedEmail
            bio="Florbal hraju od školy, poslední roky za firemní tým."
            message="Hraju třetí rok za firemní tým. V Praze jsem nový a hledám pravidelnou čtvrteční skupinu."
            outcome="Po schválení bude minimum splněno (8 z 8)."
            onApprove={notify("Žádost schválena")}
            onReject={notify("Žádost zamítnuta")}
          />
        </Example>
        <Example label="Vyřízená žádost (přehled účastníků)">
          <JoinRequestCard
            className="max-w-sm"
            name="Petra"
            bio="Běhám a o víkendech hraju volejbal."
            note="Místo má od 3. 11. 2026"
          />
        </Example>
        <Example label="Zpráva do chatu (Sdílení do chatu)">
          <ChatShare
            className="max-w-sm"
            message="Čtvrtek florbal, chybí 2. Potvrď, jestli jdeš:"
            url="https://hobbyhub.cz/akce/ctvrtecni-florbal"
          />
        </Example>
      </ShowcaseSection>

      <ShowcaseSection
        id="hodnoceni"
        title="Hodnocení"
        description="Zadání 1–5 hvězdiček je skupina přepínačů z kitu: šipky, čtečka řekne „4 hvězdičky z 5“, vybrané hvězdy primary jako vlastní volba. Skóre je průměr na desetiny s počtem; pod 3 hodnoceními ho ostatní nevidí."
      >
        <RatingInputDemo />
        <Example
          label="Skóre — průměr s počtem, bez počtu, málo hodnocení"
          className="flex-col items-start gap-3"
        >
          <RatingScore
            average={4.8}
            count={23}
          />
          <RatingScore
            average={3.666}
            count={null}
          />
          <RatingScore
            average={null}
            count={null}
          />
        </Example>
      </ShowcaseSection>

      <ShowcaseSection
        id="mapa"
        title="Pin na mapě"
        description="Akce na mapě je špendlík-pilulka s ikonou sportu a názvem: grafitová, když lidé chybí, zelená, když je akce naplněná, černá s prstencem, když je vybraná. Za názvem je vždy napsáno, kolik lidí chybí. Shluk je neutrální pilulka „9 akcí“ a spojuje blízké akce. Starší kruhové piny níže zůstávají ve Figmě."
      >
        <Example
          label="Chybí, naplněno, shluk, vybraný"
          className="items-end gap-6"
        >
          <MapPin
            variant="missing"
            count={3}
          />
          <MapPin variant="filled" />
          <MapPin
            variant="cluster"
            count={5}
          />
          <MapPin
            variant="selected"
            count={1}
          />
        </Example>
        <Example
          label="Špendlík akce: chybí lidé, naplněno, vybraný, shluk"
          className="items-end gap-6"
        >
          <EventPin
            activity="florbal"
            title="Čtvrteční florbal"
            missingLabel="chybí 2"
            state="missing"
          />
          <EventPin
            activity="tenis"
            title="Tenis na Letné"
            state="full"
          />
          <EventPin
            activity="volejbal"
            title="Plážový volejbal"
            missingLabel="chybí 1"
            state="selected"
          />
          <EventClusterPin label="9 akcí" />
        </Example>
        <Example label="Propagovaná nebo topovaná akce: zlatá korunka v rohu; topovaná je nad ostatními špendlíky (ADR-0034, ADR-0037)">
          <EventPin
            activity="florbal"
            title="Čtvrteční florbal"
            missingLabel="chybí 2"
            state="missing"
            isPromoted
          />
          <EventPin
            activity="tenis"
            title="Tenis na Letné"
            state="full"
            isPromoted
          />
        </Example>
        <Example label="Přibližné místo: akce se skrytou adresou, jen oblast (ADR-0033)">
          <ApproximateAreaMark size={120} />
        </Example>
        <Example
          label="Špendlík skupiny: počet členů, shluk skupin"
          className="items-end gap-6"
        >
          <GroupPin count={24} />
          <GroupClusterPin count={5} />
        </Example>
        <Example label="Hledání adresy: našeptávač s polohou (potřebuje VITE_MAPBOX_TOKEN)">
          <AddressSearchExample />
        </Example>
      </ShowcaseSection>

      <ShowcaseSection
        id="navigace"
        title="Spodní navigace"
        description="Dolní lišta má vystouplé tlačítko s logem „Přidat akci“. Přihlášky a Pořádám jsou sloučené do Moje akce; tečka značí nové žádosti. Návštěvník má jen Akce, Přidat akci a Skupiny."
      >
        <BottomNavExample />
      </ShowcaseSection>

      <ShowcaseSection
        id="tabulka-administrace"
        title="Tabulka administrace"
        description="Jen pro administraci (/admin). Od šířky md hustá tabulka, pod ní se každý řádek rozloží do popisků a hodnot oddělených linkou, nikdy do karty. Administrace má vlastní hlavičku AdminShell místo AppShell."
      >
        <AdminTable
          label="Uživatelé (ukázka)"
          rows={ADMIN_TABLE_EXAMPLE}
          rowKey={(row) => row.email}
          primary={{ key: "name", header: "Jméno", cell: (row) => row.name }}
          columns={[
            { key: "email", header: "E-mail", cell: (row) => row.email },
            {
              key: "status",
              header: "Stav",
              cell: (row) => (
                <Badge variant={row.isBlocked ? "destructive" : "secondary"}>
                  {row.isBlocked ? "Zablokovaný" : "Aktivní"}
                </Badge>
              ),
            },
          ]}
        />
      </ShowcaseSection>

      <ShowcaseSection
        id="loadery"
        title="Loadery"
        description="Šest animovaných loaderů se sportovními a hobby motivy. Loader se ukáže až po 300 ms čekání, je vždy jen jeden, má textový popis a při omezeném pohybu se nehýbe. Tady jsou zobrazené všechny najednou jen pro ukázku."
      >
        <ul className="grid grid-cols-2 gap-6 sm:grid-cols-3">
          {LOADER_VARIANTS.map(({ variant, usage }) => (
            <li
              key={variant}
              className="flex flex-col items-center gap-2"
            >
              <Loader
                variant={variant}
                isImmediate
              />
              <span className="typo-caption text-muted-foreground">{usage}</span>
            </li>
          ))}
        </ul>
      </ShowcaseSection>
    </>
  )
}
