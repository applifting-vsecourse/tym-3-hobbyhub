import { useEffect, useState } from "react"
import { ChevronDown, Plus } from "lucide-react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"

import { AppForm } from "@/components/form/AppForm"
import { ActivityCombobox } from "@/components/hobbyhub/ActivityCombobox"
import { Counter } from "@/components/hobbyhub/Counter"
import { ExternalGroupsField } from "@/components/hobbyhub/ExternalGroupsField"
import { FilterChip } from "@/components/hobbyhub/FilterChip"
import { PageTab, PageTabs } from "@/components/hobbyhub/PageTabs"
import { PersonAvatar } from "@/components/hobbyhub/PersonAvatar"
import { PhotoPicker } from "@/components/hobbyhub/PhotoPicker"
import { PopularActivities } from "@/components/hobbyhub/PopularActivities"
import { PremiumAvatar, PremiumMedal } from "@/components/hobbyhub/PremiumBadge"
import { PremiumButton } from "@/components/hobbyhub/PremiumButton"
import { PremiumCard } from "@/components/hobbyhub/PremiumCard"
import { PremiumCareBand } from "@/components/hobbyhub/PremiumCareBand"
import { PremiumNotice } from "@/components/hobbyhub/PremiumNotice"
import { PrivateMark } from "@/components/hobbyhub/PrivateMark"
import {
  ProfilePicturePicker,
  type ProfilePicture,
} from "@/components/hobbyhub/ProfilePicturePicker"
import { PromotedMark } from "@/components/hobbyhub/PromotedMark"
import { ScrollToTopButton } from "@/components/hobbyhub/ScrollToTopButton"
import { StatusBadge } from "@/components/hobbyhub/StatusBadge"
import { ViewToggle, type EventsView } from "@/components/hobbyhub/ViewToggle"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"

import { SearchWithFilters } from "@/features/design-system/components/SheetDemos"
import { Example, ShowcaseSection } from "@/features/design-system/components/ShowcaseSection"

const BUTTON_TYPES = [
  { variant: "default", label: "Primární" },
  { variant: "secondary", label: "Sekundární" },
  { variant: "outline", label: "Obrys" },
  { variant: "ghost", label: "Duch" },
  { variant: "destructive", label: "Destruktivní" },
] as const

const FILTERS = ["Chybí lidé", "Vítáni nováčci", "Tento týden"]

const BALL = { id: "micove-sporty", name: "Míčové sporty", icon: "micove-sporty", order: 1 }
const PRECISION = { id: "presnost", name: "Přesnost a míření", icon: "presnost", order: 3 }
const BOARD = {
  id: "deskovky",
  name: "Deskové a karetní hry",
  icon: "deskove-a-karetni-hry",
  order: 11,
}

const ACTIVITY_OPTIONS = [
  { id: "florbal", label: "Florbal", icon: "florbal", category: BALL },
  { id: "volejbal", label: "Volejbal", icon: "volejbal", category: BALL },
  { id: "lukostrelba", label: "Lukostřelba", icon: "lukostrelba", category: PRECISION },
  { id: "sipky", label: "Šipky", icon: "sipky", category: PRECISION },
  { id: "sachy", label: "Šachy", icon: "sachy", category: BOARD },
  { id: "deskove-hry", label: "Deskové hry", icon: "deskove-hry", category: BOARD },
]

const POPULAR_EXAMPLE = ACTIVITY_OPTIONS.map((option, index) => ({
  id: option.id,
  name: option.label,
  icon: option.icon,
  category: option.category,
  popularityRank: index + 1,
}))

function UnsavedChangesExample() {
  const form = useForm({ defaultValues: { note: "" } })

  return (
    <AppForm
      form={form}
      onSubmit={() => form.reset()}
      className="flex flex-col gap-1.5"
    >
      <Label htmlFor="ds-unsaved">Rozpracované změny</Label>
      <Input
        id="ds-unsaved"
        placeholder="Napište něco a zkuste odejít na jinou stránku"
        {...form.register("note")}
      />
      <p className="typo-small text-muted-foreground">
        Každý formulář přes AppForm se před odchodem ze stránky zeptá, dokud změny nejsou odeslané.
      </p>
    </AppForm>
  )
}

// #320: who the people outside the app are, inside a form of its own here.
function ExternalGroupsExample() {
  const form = useForm({
    defaultValues: {
      externalGroups: { men: 3, women: 2, age: "28" },
    },
  })

  return (
    <AppForm
      form={form}
      isGuarded={false}
      onSubmit={() => form.reset()}
    >
      <ExternalGroupsField seats={6} />
    </AppForm>
  )
}

function ActivityComboboxExample() {
  const [activity, setActivity] = useState("")

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="ds-activity">Aktivita</Label>
      <ActivityCombobox
        id="ds-activity"
        options={ACTIVITY_OPTIONS}
        value={activity}
        onValueChange={setActivity}
        placeholder="Vyberte aktivitu"
      />
    </div>
  )
}

function ActivityFilterExample() {
  const [activities, setActivities] = useState<string[]>(["florbal"])

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="ds-activities">Aktivity ve filtru (jde vybrat i celou kategorii)</Label>
      <ActivityCombobox
        id="ds-activities"
        isMultiple
        options={ACTIVITY_OPTIONS}
        value={activities}
        onValueChange={setActivities}
        placeholder="Všechny aktivity"
      />
    </div>
  )
}

function PopularActivitiesExample() {
  const [chosen, setChosen] = useState<string[]>(["volejbal"])

  return (
    <PopularActivities
      activities={POPULAR_EXAMPLE}
      activityLabel={(activity) => activity.name}
      chosenIds={chosen}
      onToggle={(id) =>
        setChosen((current) =>
          current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
        )
      }
    />
  )
}

function FilterExample() {
  const [active, setActive] = useState<string[]>(["Chybí lidé"])

  return (
    <div className="flex flex-wrap gap-2">
      {FILTERS.map((filter) => (
        <FilterChip
          key={filter}
          pressed={active.includes(filter)}
          onPressedChange={(isPressed) =>
            setActive((current) =>
              isPressed ? [...current, filter] : current.filter((item) => item !== filter),
            )
          }
        >
          {filter}
        </FilterChip>
      ))}
    </div>
  )
}

function PhotoPickerExample() {
  const [photo, setPhoto] = useState<string>()

  // Release the object URL when it is replaced or the page unmounts.
  useEffect(() => {
    return () => {
      if (photo) URL.revokeObjectURL(photo)
    }
  }, [photo])

  return (
    <PhotoPicker
      value={photo}
      onFileSelect={(file) => setPhoto(URL.createObjectURL(file))}
    />
  )
}

function ProfilePicturePickerExample() {
  const [picture, setPicture] = useState<ProfilePicture | null>(null)

  return (
    <ProfilePicturePicker
      value={picture}
      onChange={setPicture}
    />
  )
}

export function ControlSections() {
  const [view, setView] = useState<EventsView>("map")
  const [minimum, setMinimum] = useState(8)

  return (
    <>
      <ShowcaseSection
        id="tlacitka"
        title="Tlačítko"
        description="Hlavní akce je vždy jedna na obrazovku (Primární). Destruktivní jen pro nevratné akce a nikdy vedle plného Primárního. Velikost M (44 px) je výchozí, S (36 px) je size sm."
      >
        <Example label="Velikost M">
          {BUTTON_TYPES.map(({ variant, label }) => (
            <Button
              key={variant}
              variant={variant}
            >
              {label}
            </Button>
          ))}
        </Example>
        <Example label="Velikost S">
          {BUTTON_TYPES.map(({ variant, label }) => (
            <Button
              key={variant}
              variant={variant}
              size="sm"
            >
              {label}
            </Button>
          ))}
        </Example>
        <Example label="S ikonou, jen ikona, odkaz, zakázané">
          <Button>
            <Plus />
            Vypsat akci
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Přidat"
          >
            <Plus />
          </Button>
          <Button variant="link">Zobrazit všechny</Button>
          <Button disabled>Požádat o účast</Button>
        </Example>
        <Example label="Premium (PremiumButton): vstup do každé prémiové funkce; velikost M, S a zakázané">
          <PremiumButton>Propagovat akci</PremiumButton>
          <PremiumButton size="sm">Najít parťáka</PremiumButton>
          <PremiumButton disabled>Topovat akci</PremiumButton>
        </Example>
        <Example label="Členská karta (PremiumCard): zlatá hlavička stránky Premium, pro člena i bez premia">
          <div className="w-full max-w-md">
            <PremiumCard
              title="HobbyHub Premium"
              state="Aktivní"
              name="CaffeinatedDuck"
              detail="Platí do 23. prosince 2026"
              price="99 Kč měsíčně"
            />
          </div>
        </Example>
        <Example label="Pás péče (PremiumCareBand): co premium udělalo pro akci, jen pro jejího hlavního organizátora pod časem a místem (#334)">
          <div className="w-full max-w-2xl">
            <PremiumCareBand
              title="Tahle akce dostává péči navíc"
              note="vidíte jen vy"
              facts={[
                {
                  figure: "14",
                  text: "lidí z okolí dostalo pozvánku",
                  detail: "propagováno 6. 12. 2026",
                },
                { figure: "1.", text: "v seznamech akcí", detail: "topováno do 7. 12. 2026 6:30" },
              ]}
            />
          </div>
        </Example>
        <Example label="Propagovaná akce (PromotedMark): korunka za názvem v seznamech">
          <p className="typo-title text-foreground">
            Malá kopaná na umělce
            <PromotedMark />
          </p>
        </Example>
        <Example label="Soukromá akce (PrivateMark): zámek za názvem v seznamu Pořádám (#301)">
          <p className="typo-title text-foreground">
            Parta z čtvrtka
            <PrivateMark />
          </p>
        </Example>
        <Example label="Premium na tmavém povrchu soupisky (surface dark)">
          <div className="rounded-xl bg-signal p-4">
            <PremiumButton surface="dark">Propagovat akci</PremiumButton>
          </div>
        </Example>
        <Example label="Odznak premium (PremiumAvatar): zlatý prstenec a medaile na avataru předplatitele; velikost sm, md a lg na profilu (#303)">
          <PremiumAvatar
            isPremium
            size="sm"
          >
            <PersonAvatar
              name="Tereza Malá"
              size="md"
            />
          </PremiumAvatar>
          <PremiumAvatar isPremium>
            <PersonAvatar
              name="Tereza Malá"
              size="xl"
            />
          </PremiumAvatar>
          <PremiumAvatar
            isPremium
            size="lg"
          >
            <PersonAvatar
              name="Tereza Malá"
              size="2xl"
              className="ring-4 ring-background"
            />
          </PremiumAvatar>
        </Example>
        <Example label="Medaile premium (PremiumMedal): u jména bez avataru, např. organizátor na soupisce (#303)">
          <p className="rounded-xl bg-signal p-4 typo-small text-signal-soft">
            Pořádá <span className="text-signal-foreground underline">Tereza Malá</span>{" "}
            <PremiumMedal
              size="sm"
              surface="dark"
              className="align-middle"
            />
          </p>
        </Example>
        <Example label="Upozornění premium (PremiumNotice): klidná nabídka funkce pod soupiskou vlastní akce; zavřít ji jde na týden (#303)">
          <div className="w-full max-w-md">
            <PremiumNotice
              title="Sežeňte hráče rychleji"
              text="Propagace pošle pozvánku lidem z okolí, kteří mají tuhle aktivitu mezi oblíbenými."
              action={
                <Button
                  variant="link"
                  className="h-auto p-0"
                >
                  Jak propagace funguje
                </Button>
              }
              dismissLabel="Skrýt na týden"
              onDismiss={() => undefined}
            />
          </div>
        </Example>
        <Example label="Zpět nahoru (ScrollToTopButton): do lišty, která zůstává vidět při posouvání dlouhé stránky; na začátek stránky, nebo s targetId k sekci, které lišta patří">
          <ScrollToTopButton />
        </Example>
      </ShowcaseSection>

      <ShowcaseSection
        id="stitky"
        title="Štítek stavu (Štítek)"
        description="Stav přihlášky nebo vlastnost akce. Údaj o chybějících lidech patří do Místa, ne do štítku."
      >
        <Example label="Čeká na schválení, Schváleno, Zamítnuto, Uzávěrka, Neutrální">
          <StatusBadge status="pending" />
          <StatusBadge status="approved" />
          <StatusBadge status="rejected" />
          <StatusBadge status="deadline">Uzávěrka za 2 dny</StatusBadge>
          <StatusBadge status="neutral" />
        </Example>
      </ShowcaseSection>

      <ShowcaseSection
        id="filtry"
        title="Vyhledávání, filtr a přepínač"
        description="Vyhledávání s tlačítkem filtrů, přepínací filtry pod ním, přepínač výpisu mezi mapou a seznamem a taby stránky, které žijí v adrese."
      >
        <Example label="Vyhledávání — tlačítko filtrů otevře spodní panel">
          <SearchWithFilters />
        </Example>
        <Example label="Filtr (vybráno / nevybráno)">
          <FilterExample />
        </Example>
        <Example label="Přepínač Mapa / Seznam">
          <ViewToggle
            value={view}
            onValueChange={setView}
          />
        </Example>
        <Example label="Taby stránky v adrese (odkazy, např. /groups?tab=mine)">
          <PageTabs label="Ukázka tabů stránky">
            <PageTab
              to="/groups"
              search={{}}
              isActive
            >
              Objevit
            </PageTab>
            <PageTab
              to="/groups"
              search={{ tab: "mine" }}
              isActive={false}
            >
              Moje skupiny
            </PageTab>
          </PageTabs>
        </Example>
      </ShowcaseSection>

      <ShowcaseSection
        id="formulare"
        title="Pole formuláře"
        description="Popisek ve stylu Label L nad polem, hodnota v Body, chybová zpráva pod polem. Placeholder je příklad, nikdy popisek. Ve formulářích používejte Form z components/ui/form."
      >
        <div className="grid gap-6 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ds-name">Název akce</Label>
            <Input
              id="ds-name"
              placeholder="Čtvrteční florbal"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ds-place">Místo</Label>
            <Input
              id="ds-place"
              defaultValue="Hala ZŠ Dolní"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ds-email">E-mail</Label>
            <Input
              id="ds-email"
              type="email"
              defaultValue="honza@"
              aria-invalid
              aria-describedby="ds-email-error"
            />
            <p
              id="ds-email-error"
              className="typo-small text-destructive-ink"
            >
              Zadejte celý e-mail, třeba honza@example.cz.
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ds-note">Vzkaz pro hráče</Label>
            <Textarea
              id="ds-note"
              placeholder="Přijď se podívat, nikdo tě nebude zkoušet z úrovně."
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ds-otp">Kód z aplikace</Label>
            <InputOTP
              id="ds-otp"
              maxLength={6}
              inputMode="numeric"
              defaultValue="1234"
            >
              <InputOTPGroup>
                {[0, 1, 2, 3, 4, 5].map((index) => (
                  <InputOTPSlot
                    key={index}
                    index={index}
                  />
                ))}
              </InputOTPGroup>
            </InputOTP>
            <p className="typo-small text-muted-foreground">
              Jednorázový kód (InputOTP), zatím jen dvoufázové ověření správců.
            </p>
          </div>
          <ActivityComboboxExample />
          <ActivityFilterExample />
          <PopularActivitiesExample />
          <UnsavedChangesExample />
          <PhotoPickerExample />
          <ProfilePicturePickerExample />
          <ExternalGroupsExample />
          <Counter
            label="Minimum"
            value={minimum}
            onValueChange={setMinimum}
            min={2}
            max={30}
          />
          <div className="flex min-h-11 items-center justify-between gap-3">
            <Label htmlFor="ds-remember">Zůstat přihlášen</Label>
            <Switch
              id="ds-remember"
              defaultChecked
            />
          </div>
        </div>
      </ShowcaseSection>

      <ShowcaseSection
        id="kit"
        title="Další prvky z shadcn/ui"
        description="Přestylované jen přes tokeny: hlášení, dialog (poloměr xl, stín float), menu, skeleton a toast."
      >
        <Example label="Hlášení">
          <Alert className="max-w-md">
            <AlertTitle>Akce je naplněná</AlertTitle>
            <AlertDescription>Můžete se zapsat jako náhradník.</AlertDescription>
          </Alert>
          <Alert
            variant="destructive"
            className="max-w-md"
          >
            <AlertTitle>Žádost se nepodařilo odeslat</AlertTitle>
            <AlertDescription>Zkontrolujte připojení a zkuste to znovu.</AlertDescription>
          </Alert>
        </Example>
        <Example label="Dialog, menu, toast">
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline">Zrušit akci…</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Zrušit čtvrteční florbal?</DialogTitle>
                <DialogDescription>
                  Všem přihlášeným pošleme e-mail. Zrušení nejde vrátit.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="outline">Ponechat</Button>
                <Button variant="destructive">Zrušit akci</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                Seřadit
                <ChevronDown />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem>Nejdřív začínající</DropdownMenuItem>
              <DropdownMenuItem>Nejvíc chybějících</DropdownMenuItem>
              <DropdownMenuItem>Nejblíž</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            variant="secondary"
            onClick={() => toast.success("Žádost odeslána")}
          >
            Ukázat toast
          </Button>
        </Example>
        <Example label="Skeleton">
          <div className="flex w-full max-w-sm items-center gap-3">
            <Skeleton className="size-10 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
        </Example>
      </ShowcaseSection>
    </>
  )
}
