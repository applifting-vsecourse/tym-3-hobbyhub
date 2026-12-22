# Design contract

Read this before writing or changing any UI — human or agent.

These are rules, not suggestions. When a rule and a "nicer looking" idea disagree, the rule wins. Consistency across every screen beats a clever one.

`src/components/ui/**` is vendored shadcn — treat it as a third-party kit and restyle via tokens rather than rewriting it.

**Tokens live in `apps/frontend/src/styles/global.css`.** That file is the only source of truth for colour, type, radius, shadows and motion; its values come from the Figma file _HobbyHub – návrh designu_ (pages _Design system_ and _Komponenty_). This file says how to _use_ them. When Figma and the tokens disagree, change the tokens — never patch a value in a component.

**Domain components live in `apps/frontend/src/components/hobbyhub/`** (seats, roster, event cards, pins, loaders…), in topic folders such as `seats/`, `cards/`, `map/`, `filters/` and `premium/`. Build screens from them and from `components/ui`; don't re-draw a seat or a roster in a feature folder. Every token and component is shown on the `/design-system` page — add new ones there too.

## Colour

- **Never hardcode a colour in a component.** No `#hex`, no `bg-blue-500`, no `rgb()`. Use the semantic classes only: `bg-background`, `text-foreground`, `text-muted-foreground`, `bg-card`, `bg-popover`, `bg-primary`, `bg-secondary`, `bg-muted`, `bg-accent`, `border-border`, `border-input`, `bg-overlay`, plus the state families below.
- The only hex values outside `global.css` are the `theme-color` metas in `index.html` (they mirror `--background` in each theme) and illustrations that carry their own palette: avatars, profile covers, the app icon, event photos.
- **UI SVGs are coloured by tokens**: `currentColor` for icons, `var(--primary)`, `var(--signal)`, `var(--success)`… for pins and loaders. Never bake a hex into an icon, or it breaks in dark mode.
- **`primary` is for actions and for the user's place in the app**: buttons, filled (taken) seats, the active bottom-nav item and its badge dot. Not decoration. One primary button per view; everything else is `outline`, `ghost`, `secondary` or a plain link.
- **`accent` is the quiet violet tint, not the brand colour.** It is the hover/active surface of menu items and ghost buttons, the text colour of ghost buttons (`text-accent-foreground`), and the surface that invites the visitor in: `YourSeat`, the time pill and roster band on `EventCard`, a selected `ActivityToken`. Text on it is `text-accent-foreground`.
- **`destructive` only for destructive actions and errors.** Never for emphasis.
- Body text is `foreground`; supporting text is `muted-foreground`. There is no third level. On the dark signal surface the same two levels are `signal-foreground` and `signal-soft`.
- **States have four tokens each**: `signal` (people are missing — graphite and dashes), `success` (approved, full), `pending` (waiting for approval), `destructive` (error, irreversible). Solid `bg-{state}` + `text-{state}-foreground`, or a soft surface `bg-{state}-soft` with `text-{state}-ink`.
- **`signal` means "people are missing" and nothing else.** As line work it marks empty places: the dashes of a missing `Seat`, the dashed free `ActivityAvatar`, the map pin with a missing count, `text-signal-ink` for the missing count in roster rows. As a solid surface it is rare: the `Hero`, the roster band in e-mails, the desktop roster card, the "chybí N" pill and the "Uzávěrka" badge. Nowhere else.
- **`premium` (gold) means HobbyHub Premium and nothing else.** It marks the way into a premium feature: the outline and the crown field of `PremiumButton`, and the sheet it opens. That sheet is a `ResponsiveSheet` with `premium`: a solid gold header with the crown, the title and the one fact that matters most in `typo-display`; below it gold is for icons and the crowns of `PremiumAllowance` (uses left this month), never for text. The page of premium opens with `PremiumCard`, the same card for a member and for someone without premium. These two are the only solid gold surfaces, one on screen at a time, in `premium-surface`: a bright gold that stays the same in both themes. The other gold marks are small: the coin of the premium badge and the crown of `PremiumNotice` (#303, below). **One source of truth:** the gold values are written once (`--gold-*` in `global.css`), the `premium*` tokens point to them, and only components in `components/hobbyhub/` use those tokens as classes (`PremiumButton`, `PremiumCard`, `PremiumCareBand`, `PremiumFacts`, `PremiumAllowance`, `PromotedMark`, `EventPin`, `PremiumAvatar`, `PremiumMedal`, `PremiumNotice`, `ResponsiveSheet`). A feature folder composes these and never writes `bg-premium` itself; `premium-colors.test.ts` checks it. Never a decoration, a warning or a rating. On the dark roster surface use the `premium-inverse` pair, through `surface="dark"`.
- **Someone with HobbyHub Premium wears the premium badge** (#303, [ADR-0041](docs/adr/adr-0041.md)): `PremiumAvatar`, a gold ring around their avatar with `PremiumMedal`, a gold coin with the crown, on its corner. Where the name has no avatar (the organizer on the roster card) the medal alone stands after it, `surface="dark"` on the signal surface. It sits on the avatar, never after the name, so it is not taken for `PromotedMark`. Only on the profile, by the organizer of an event, in the participants list and in the search for friends; never in a feature folder as a crown or gold of its own.
- How many people are missing is shown with seats (`Seat`, `SeatMeter`, `RosterSeats`), never as a percentage and never inside a status badge. "Missing" always counts towards the minimum.
- **An attendee reads free seats, not the minimum** (#215). Where a card is for someone looking for a game (the landing page), its words say how many seats are free: `FreeSeatsLabel` gives "2 volná místa", "Chybíš už jenom ty" (`highlight`) for the last one, and just "Volno" (`success-ink`) from four on. The seats still draw missing and free, as small quiet `OpenSeat` circles. A roster of more than four seats on such a card is summed up by `RosterSummary`: one filled seat with the number going, then at most three open seats. The one place that counts to the minimum in words is the landing page's program of a day ("Chybí 3 do počtu"), where the row has no seats.
- **Every screen works in both themes.** The theme (Nastavení, or the switcher on `/design-system`) flips `.dark` on the root; check new UI in both on `/design-system`. The app's header has no language or theme switcher: they live in Nastavení, the language also in the footer and under the sign-in forms, and the appearance also in the footer, for visitors too (#215); only the administration keeps both in its header (#262). `.light` forces light values inside a dark page and exists for the design-system page only.

## Layout

- **Cards are for separable items in a list** — an event, a join request, a search result. They are not page sections and not layout tools.
- **Never nest a card inside a card.** If content needs grouping inside a card, use spacing, a hairline divider or a tinted band (like the roster band on `EventCard`).
- **A page is not a card.** Page content sits on `background`, not inside a floating panel. The `Hero` is the one coloured section surface, and a screen has at most one. The landing page has no `Hero`: it opens with `PhotoHero` (see "The landing page"), and its last section, the invitation to groups, sits on a dashed violet tint, the surface that invites the visitor in.
- **The content decides the width, not the screen** (#224). A large monitor must not look like a phone app shrunk to the middle. Every page frame uses the fluid side gutter `px-page` (16 px on a phone, about 3.5 % of the window above that) instead of stepping `px-4 md:px-6 lg:px-8`.
  - **Discovery screens** (the landing page, Akce, Skupiny, Moje akce) use the page frame `max-w-page`, which stops only on an ultrawide monitor. The space goes where it is worth something: the **map takes every pixel** the list leaves, **card grids add columns** (`2xl:grid-cols-4`) and the cards keep their width, **rows** gain a line of detail from `lg` (who runs the event and its price, a group's usual time and description). A row that is wide (`ScheduleRow` from `@3xl` of its own width, as on Moje akce) puts the photo beside the time and lays its texts out in two columns instead of stacking them; the narrow list beside the map keeps the stacked row. A narrow row (every phone) is built to stay about 100px tall (#294): the title takes at most two lines, the subtitle one, and the seats, "chybí N" and the badge share one line under them instead of a column of their own; a row's menu sits over its top right corner.
  - **Reading pages** keep text at its line length (`max-w-prose`); the extra width goes to a **side panel** with what belongs next to it, never to longer lines. Detail pages are `max-w-column-6xl` with a right column that grows from `xl`: on an event, the photo and the roster card one under the other, equally wide, and the organizer with their tools inside the roster card; the participants, the members and one's own profile are `max-w-column-2xl` on a phone and `lg:max-w-column-5xl` with a panel beside them. A panel shows only what the viewer may see (visibility matrix): one's own upcoming events on one's own profile, never on someone else's.
  - **Forms and sign-in stay narrow** (`max-w-column-4xl`, `max-w-column-sm`): a wider form is only harder to fill in.
  - **The header and the footer are `max-w-page`** on every page, whatever the column under them, so the navigation on the right stays put between pages.
  - **A column narrower than the frame takes `max-w-column-*`, never a plain `max-w-*`, beside `px-page`.** The gutter is padding, so `max-w-sm px-page` loses it from its own width and the column gets narrower the wider the window is — the sign-in form was down to 244 px on a 2000 px window. `max-w-column-sm px-page` keeps the content at the width the name says. `max-w-page` is the frame itself and stays as it is.
- **Every page keeps the app chrome.** The header is present on every route, including login and sign-up. Pages never render as standalone islands. The administration (`/admin/*`) keeps its own chrome, `AdminShell`, instead of the user one.
- **Tables are for the administration only.** A list of records to scan and compare (users, events, groups in `/admin`) is the kit's `Table` from `md` up; below `md` each row stacks into lines separated by a hairline, never into a card. The rest of the app lists items as cards or rows, not tables.
- Forbidden by default: the centred-hero-plus-three-feature-cards layout, carousels, and any section whose only purpose is to look full. The one carousel is `CardStrip` on the landing page: a plain strip without a scrollbar, the next card cut off at the edge to show it goes on.

## The landing page

The landing page has its own look, in `components/hobbyhub/landing/`. None of it is used elsewhere.

- **It opens with `PhotoHero`**: one photo over the whole width under a `photo-ink` scrim, the same in both themes. Text on it is `photo-foreground`, and so is the one filled button. `PhotoHeader` lies on the photo (`AppShell` with `isHeaderOnPhoto`) and scrolls away with it; its `on-photo` utility turns the page's colours white, so the header's controls work there as they are. The one thing in it that stays a solid surface is the search field, white in both themes (`photo-paper`): beside the logo from `xl`, on a line of its own under it below that. Searching or filtering there opens Akce already filtered.
- **The title asks about a day** ("Co děláš ve čtvrtek?") and the day turns over like a flip calendar (`FlipDay`). It runs through two other days once when the page opens, and flips whenever the visitor picks a day under it. A screen reader hears only the day itself.
- **The week is the page's main content**: seven `DayTile`s, the picked one in `primary`, a day nobody hosts on dashed. Under them is the program of that day as `AgendaRow`s, not cards, and beside it `HostInvitation` with the day filled in. On a phone the invitation shows only for a day with no event. The section ends with "Zobrazit vše", an outline button to Akce.
- **At most two card styles**: `OrganizerCard` in "Top akce" and `TicketCard` in "Ve tvém okolí". A third needs a new rule here first. The time never sits over a photo, where an organizer's picture could hide it. Once the viewer holds a seat or asked for one, `TicketCard` stamps its stub with the state (`success-soft` "Jdeš", `pending-soft` "Čeká na schválení") and its foot keeps the seats; `OrganizerCard` and `AgendaRow` say it in place of the seats.
- **"Jak to funguje" sits in a solid 1 px `primary` frame**, the invitation to groups in a dashed one on a violet tint.
- **`highlight` is violet text that is not a filled action**: links on this page, who is still missing, "Začni ty".

## Spacing

- **Screens use the scale only**: `1, 2, 3, 4, 6, 8, 12, 16` (Tailwind units — 4px…64px). Related things get `gap-2`/`gap-3`; separate blocks get `gap-6`/`gap-8`.
- **Inside `components/hobbyhub/`**, sizes and offsets follow the Figma geometry and may use finer steps (`size-5.5`, `gap-0.75`, `px-3.5`). That precision stays inside the component — a screen composing components goes back to the scale. An offset that follows another element's size rather than the scale — the avatar reaching halfway over the cover (`OverCover`), room for the button inside the password field (`PasswordInput`), overlapping avatars (`ActivityAvatarGroup`) — is such geometry: it moves into a component there instead of being written on the screen.
- **Room under a phone action bar fixed to the bottom** is `pb-action-bar` (with `md:pb-0` or as `max-md:pb-action-bar` where the bar stops being fixed), never a hand-written `pb-24`.
- ESLint checks the scale in `src/**/*.tsx` outside `components/hobbyhub` and `components/ui`: a padding, margin, gap or space step off the scale is an error.
- Arbitrary values (`p-[13px]`) are not allowed. The exceptions are values the scale cannot express: viewport units (`max-h-[85vh]`), safe-area insets (`pb-[max(1.5rem,env(safe-area-inset-bottom))]`), percentages, grid templates, and the 3 px focus ring (`ring-[3px]`) used by the kit.

## Type

- One `h1` per page. Headings step down without skipping.
- Use the type styles, not raw sizes: `typo-display`, `typo-h1`, `typo-h2`, `typo-h3`, `typo-title`, `typo-body-lg`, `typo-body`, `typo-label-lg`, `typo-label`, `typo-small`, `typo-caption`. They carry font, size, line height, weight and tracking — don't add `text-sm`, `font-semibold` or `tracking-*` next to them.
- The landing page has its own larger scale (`typo-poster`, `typo-section`, `typo-section-lg`, `typo-frame`, `typo-invite`, `typo-day`, `typo-clock`, `typo-event`, `typo-card-title`, `typo-ticket-time`, `typo-ticket-title`, `typo-lead`, `typo-text`, `typo-action`, `typo-note`). Each style holds its phone and its desktop size. They belong to that page and the footer; other screens keep the styles above.
- One `typo-*` per element per breakpoint. tailwind-merge does not know these classes, so two of them on one element are resolved by stylesheet order, not by the order you wrote them. Responsive steps are fine: `typo-h1 lg:typo-display`.
- Headings and numbers are Outfit, everything else Inter. Time and seat counts have their own styles (`typo-time`, `typo-numeral`) because they are the main content of a card — only the time is big.
- Field labels use `typo-label-lg` (the `Label` component already does). Buttons and nav links use `typo-label`; badges use `typo-caption`.
- Sentence case everywhere. No ALL CAPS.

## Surfaces

- **Borders are hairlines**: `border border-border`. One border, not two adjacent ones. Form fields and free seats use the stronger `border-input`; dashed borders mean an empty place (`signal`) or an invitation to take it (`primary` on `YourSeat`). The landing page and the footer draw their lines in the quieter `hairline`, and the tear line of a ticket in `hairline-strong`.
- **One shadow, `shadow-float`** (`drop-shadow-float` for pins). Only for things that genuinely float — map pins, dropdowns, popovers, dialogs, toasts. Cards and inputs do not get shadows, and there are no gradients. The smaller shadow steps (`shadow-xs`, `shadow-sm`) are deliberately empty in the tokens, so a stray one from the shadcn CLI renders nothing — still delete it.
- **Radius hierarchy**: menu items `rounded-sm`; fields, buttons, menus and photos inside cards `rounded-md`; cards and bordered blocks `rounded-lg`; the event card, `Hero`, dialogs and the drawer's top edge `rounded-xl`; seats, avatars, chips, badges, pills and the search field `rounded-full`. On the landing page the days and the cards are `rounded-tile` (20 px) and its two framed sections `rounded-frame` (28 px). Never mix radii in one component. The bottom-nav "Přidat" button is the one exception: it reproduces the app-icon shape.
- Scrims behind dialogs and drawers are `bg-overlay`.

## Icons and illustrations

- Activity icons come from `ActivityIcon` (24 px grid, 1.75 px stroke, `currentColor`); UI icons from `src/assets/ui-icons/` imported as components (`?react`). Size them with `size-*`.
- Icons are decorative (`aria-hidden`) unless they stand alone — then they get a label.
- Profile covers (`src/assets/covers/`, listed in `profileCovers.ts`) are drawn like the avatars — graphite 4 px outline, the avatar palette, round caps, no faces — one per sport plus mixed and brand ones. A new one follows that style.
- People are drawn as `ActivityAvatar` illustrations — never photos or initials, and the face is always blank. An empty place is the dashed free avatar with a plus.
- The logo comes from `Logo`; the header shows the wordmark at every width, as in the Figma header. On the photo of the landing page it is white.

## Forms

- Every input has a visible `<label>`. Placeholders are examples, never labels. (The pill search field is the one exception: its label is `sr-only`.)
- Validation runs client-side _and_ server-side. The client message appears under the field.
- The submit button shows a pending state and is disabled while submitting.
- Never disable a submit button just because the form is untouched — let the user try and show them what's wrong.
- Numbers of people are entered with `Counter`, photos with `PhotoPicker`.
- **Activities are always picked with `ActivityCombobox`** — in forms and in filters alike (`isMultiple` where several may be chosen). Never as a row of chips or pills: the lookup grows to dozens of activities, and chips do not scale. The chosen ones may show as removable chips outside the picker, as on the event list.
  - **The one exception is the onboarding's "Rychlý výběr"** (`PopularActivities`): under the combobox, the 15 most popular activities as tags, and "Načíst další" adds 20 more. An activity chosen in the combobox that has no tag on show gets one on top. "Načíst další" sits in the middle of a hairline across the column: an `outline` button made a `rounded-full` pill with a `ring` border and `accent-foreground` text, so it is noticed without competing with the screen's one primary action. It is a quick first pick for someone who has never seen the app; the combobox above still finds every activity. Nowhere else.
  - **A chosen activity fills its token with `primary`**: the `ActivityToken` circle turns `bg-primary` with a `primary-foreground` icon, the name goes to `typo-label-lg` and a `text-primary` check sits at the end. Picking an activity is the person's own choice, so it takes `primary` like a taken seat; it also stays clear of the `accent` tint of a highlighted row. The same in the combobox and on the onboarding tags.

## Phones first

- Every screen works at 375 px wide with no horizontal scroll. Layouts stack below `md` and go side by side from `md`. An absolute element (`sr-only` too) inside a sideways strip of cards needs a positioned ancestor inside the strip: otherwise it escapes the strip's clipping, the page grows wider than the phone, and every sheet's scroll lock takes the difference for a scrollbar and squeezes the page to the left. The marks after a title (`PromotedMark`, `PrivateMark`) and the strips themselves are `relative` for this.
- Touch targets are at least 44 px on phones (buttons M and `icon`, filter chips `h-11 md:h-9`). The S sizes (`sm`, `icon-sm`) are for `md` and up, or must be made 44 px on phones the same way.
- On phones, every modal is a bottom sheet. Anything that opens over the page — a confirmation, a short form, filters, sharing an event — uses `ResponsiveSheet`: a drawer that slides up from the bottom on phones, a centred dialog from `md`. Its one primary action sits at the bottom, full width. Never use the kit's `Dialog` on its own in a feature folder. Use the ready-made `FiltersSheet` and `ShareEventSheet`. The one place where a sheet gives way on a large screen is the filters: from `xl` (`useFiltersPanel`) the same fields sit open in a `FiltersPanel` beside the results, applied with "Použít" like the dialog, and fold into a strip that remembers it is folded. While the panel is open the chosen filters are not repeated as chips under the search field; the chips come back when it is folded.
- **The cookie banner (`CookieBanner`) is the one thing that may float over a page uninvited** (#2), and only while the app has an optional cookie the person has not answered about; today there is none. "Odmítnout" and "Souhlasím" are the same `outline` button side by side: refusing must never look like the lesser choice.
- Fixed bottom UI (`BottomNav`) respects the safe-area inset. An action bar fixed to the bottom of a form (`fixed inset-x-0 bottom-0 z-30`) uses `pb-above-bottom-nav`, which puts its button above the `BottomNav`.
- Text you type into is at least 16 px on phones, or iOS Safari zooms the page in on focus and leaves it zoomed: fields use `typo-body-lg md:typo-body`. The kit's `Input`, `Textarea`, `CommandInput` and `SearchField` already do.
- Date and time fields are always the kit's `Input` (`type="date"`, `"time"`): it strips the iOS native appearance that otherwise makes them taller than other fields and wider than their column. Never style a native date or time input in a feature folder.
- A field inside a `ResponsiveSheet` or dialog stays visible above the on-screen keyboard; the sheet's sticky primary action must not cover it. Check focus with the keyboard open on a phone.
- Full-height layouts use `min-h-svh` (or `dvh`), never `100vh` or `h-screen`: on iOS `vh` includes the Safari toolbar and the bottom of the page ends up under it.

## Buttons and loaders

- **One primary action per screen.** Destructive only for irreversible actions and never next to a filled primary. The landing page is the exception: it is several screens long and each of its sections (hero, how it works, groups) ends in its own filled call to action, one per screen of scrolling. The way to host an event is an outline there. Sizes: M (`default`, 44 px) and S (`sm`, 36 px), on the landing page `xl` (48 px) and `2xl` (52 px, on the photo); icon buttons `icon` (44 px) and `icon-sm` (36 px).
- **A promoted event is marked with `PromotedMark` after its title** wherever it is listed (`ScheduleRow` and the cards have `isPromoted`): a small gold crown, its meaning in words for screen readers and on hover. On the map `EventPin` carries the same crown on its corner, and the pin's name says it in words. The detail says it with a badge, except to its main organizer, whom `PremiumCareBand` tells instead (below). Topping (#298) is paid promotion too and gets exactly the same marks; that a topped event comes first is its only difference. Nothing else marks paid promotion for the people who look for a game. A private event gets `PrivateMark` there instead, on its organizer's list (`isPrivate`, #301): a lock in `muted-foreground`, never gold.
- **Its main organizer sees what premium did for the event in `PremiumCareBand`** (#334), under the time and place of the detail: the gold outline and the crown field of `PremiumButton` around one or two big facts (whom the promotion reached, from 5 exactly; that the event is first in the lists and until when). The facts stay in the page's colours, so the band is no solid gold surface, and nobody else ever sees it. It reports what happened and holds no action: the way into the feature stays the `PremiumButton` among the organizer's tools.
- **Every button that opens a premium feature, or leads to the page of premium, is `PremiumButton`** (`components/hobbyhub/`): promoting an event, making a new event private and the invite link of a private event (#301), and topping an event (#298), and the way out of the daily limit of Najdi parťáka (#302). Najdi parťáka itself is free, so its way in on Přátelé and its consent sheet stay plain; premium starts at the limit, where the offer opens. Never a crown or gold added to a plain button in a feature folder. It is the way in, not the confirmation: the sheet it opens ends in the ordinary primary button. It does not count as the screen's primary action, and it keeps the same look for someone without premium, whom it leads to the offer.
- **The offer of premium is one sheet for every feature** (`PremiumOfferSheet`, #303): the same gold header as the feature's own sheet, its facts, the price under a hairline, "Předplatit" as the primary action and "Co všechno premium umí" as a ghost link that opens the page of premium in a new window. After paying, the user comes back to the page and the feature they left. A quieter way in is `PremiumNotice`: the kit's alert with the gold crown, on the page (never a popup, never inside a card), closed with its own button for as long as the page decides.
- The main action of a free seat ("Obsadit místo") sits inside `YourSeat`, not under it.
- A loader appears only after 300 ms, there is only one at a time, it always has a text label and it stands still under reduced motion — use `Loader`, pick the variant by context. Any other movement (rise, scale, blur) runs only under `motion-safe:`; under reduced motion an animation may at most cross-fade in opacity, as the `enter` and `seat-enter` utilities do. The flipping day of the landing page (`FlipDay`) just changes its text there.

## Every list has three states

Loading, empty, and error — all three, always. An empty list renders an empty state with one sentence saying what would appear here, not a blank area. An error renders the message and a way to retry.

The landing page has two exceptions to the empty state. "Top akce" with nothing in it is left out. A day of the week with no event is an invitation instead: its tile is dashed and says "Začni ty", and `HostInvitation` offers to host on that day. A section that failed to load stays in its place with its error and a retry.

Data refreshes itself: refetch when the tab regains focus, and invalidate the query after a mutation. A manual "reload" button in normal UI means one of those is missing — retry belongs in the error state only.

## Accessibility (the floor, not the ceiling)

- Buttons are `<button>`, links are `<a>`/`<Link>`. Never a `div` with `onClick`. Anything that changes the route is a link, including bottom-nav items.
- Every icon-only control has an `aria-label`.
- Graphics that carry numbers (`SeatMeter`, `RosterSeats`, `MapPin`) are `role="img"` with the numbers in their accessible name.
- Focus rings are never removed. If you restyle focus, it must stay clearly visible.
- Text contrast at least 4.5:1 — the tokens are chosen to satisfy this; hardcoded colours are how you break it.

## When you are unsure

Prefer less: fewer borders, fewer boxes, fewer font sizes, more whitespace. If a screen feels plain, the fix is usually better spacing and clearer hierarchy, not another container.

## Extending this file

When a code review keeps repeating the same UI feedback, add it here as a rule. That is the point of the file: expectations live in the repo, not in someone's head.
