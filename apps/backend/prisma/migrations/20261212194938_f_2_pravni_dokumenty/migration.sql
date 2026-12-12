-- #2, ADR-0047: the terms of use and the privacy policy with their versions.

-- CreateEnum
CREATE TYPE "legal_document_type" AS ENUM ('TERMS', 'PRIVACY');

-- AlterTable
ALTER TABLE "user" ADD COLUMN     "privacyVersion" VARCHAR(20);

-- CreateTable
CREATE TABLE "legal_document" (
    "id" TEXT NOT NULL,
    "type" "legal_document_type" NOT NULL,
    "version" VARCHAR(20) NOT NULL,
    "effectiveFrom" DATE NOT NULL,
    "contentCs" TEXT NOT NULL,
    "contentEn" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "legal_document_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "legal_document_type_version_key" ON "legal_document"("type", "version");

-- CreateIndex
CREATE UNIQUE INDEX "legal_document_type_effectiveFrom_key" ON "legal_document"("type", "effectiveFrom");

ALTER TABLE "legal_document" ADD CONSTRAINT "legal_document_not_blank"
  CHECK (btrim("version") <> '' AND btrim("contentCs") <> '' AND btrim("contentEn") <> '');

-- The first version of each document: a working draft until the operator's
-- lawyer supplies the final text. That comes as a new version in a new
-- migration; this one is never edited. Accounts from before keep "2026-10".
INSERT INTO "legal_document" ("id", "type", "version", "effectiveFrom", "contentCs", "contentEn") VALUES
('legal_terms_2026_12', 'TERMS', '2026-12', DATE '2026-12-12', $legal$> Pracovní návrh. Toto znění ještě neprošlo právní kontrolou a údaje v hranatých závorkách doplní provozovatel. Před ostrým spuštěním ho nahradí nová verze.

## 1. Kdo HobbyHub provozuje

Provozovatelem aplikace HobbyHub je [doplní provozovatel: název, IČO, sídlo]. Napsat nám můžete na [doplní provozovatel: kontaktní e-mail].

Tyto podmínky upravují, jak se HobbyHub používá. Souhlasíte s nimi při registraci. Jak nakládáme s osobními údaji, popisují [zásady ochrany osobních údajů](/privacy).

## 2. Co HobbyHub dělá

HobbyHub pomáhá lidem najít spoluhráče a partu na sportovní a zájmové akce. Akce a skupiny zakládají a vedou sami uživatelé. Provozovatel akce nepořádá, neúčastní se jich a není stranou dohod mezi uživateli.

## 3. Kdo se může registrovat

- HobbyHub je jen pro lidi, kterým je alespoň 18 let. Při registraci uvádíte rok narození a svou plnoletost výslovně potvrzujete.
- Účet je osobní. Údaje v něm mají být pravdivé a přihlašovací údaje si nechte pro sebe.
- Účet člověka mladšího 18 let můžeme zablokovat nebo smazat.

## 4. Odpovědnost za setkání

Na akcích se potkáváte s lidmi, které nemusíte znát. Provozovatel neověřuje totožnost uživatelů ani jejich schopnosti a nekontroluje místo, vybavení ani průběh akce.

- Za přípravu a průběh akce odpovídá její organizátor. Má pravdivě popsat, co se bude dít, kde, za kolik a pro koho je akce vhodná.
- Každý účastník sám zvažuje, jestli je akce vhodná pro jeho zdraví a zkušenosti, a odpovídá za své jednání a za své věci.
- O placení nákladů akce se domlouvají organizátor a účastníci mezi sebou.
- Pojištění akce ani účastníků HobbyHub nezajišťuje.

Pro první setkání doporučujeme veřejné místo a dát vědět někomu blízkému, kam jdete. V ohrožení volejte 112.

Nic v těchto podmínkách neomezuje odpovědnost, kterou podle zákona omezit nelze, zejména odpovědnost za újmu na zdraví nebo způsobenou úmyslně či z hrubé nedbalosti.

## 5. Pravidla chování

Chovejte se k ostatním tak, jak chcete, aby se chovali k vám. Na HobbyHubu není dovoleno:

- obtěžovat, urážet, zastrašovat nebo diskriminovat ostatní;
- vydávat se za někoho jiného nebo uvádět nepravdivé údaje o akci;
- zveřejňovat osobní údaje a fotky jiných lidí bez jejich svolení;
- nabízet nebo pořádat cokoli nezákonného nebo nebezpečného;
- rozesílat reklamu a nevyžádané zprávy;
- narušovat provoz aplikace nebo z ní hromadně stahovat data.

Když se přihlásíte na akci, počítá se s vámi. Pokud nemůžete přijít, zrušte účast co nejdřív, ať se místo uvolní pro někoho dalšího.

## 6. Obsah a hodnocení

Za texty a fotky, které do HobbyHubu vložíte, odpovídáte vy. Dovolujete nám je v aplikaci zobrazovat podle nastavení viditelnosti, dokud je nesmažete nebo dokud nezrušíte účet.

Hodnocení po akci má popisovat vlastní zkušenost s danou akcí. Domluvená, vynucená nebo urážlivá hodnocení nejsou dovolena.

## 7. Nahlášení a porušení pravidel

Nevhodnou akci nebo uživatele můžete nahlásit přímo v aplikaci. Správce nahlášení posoudí. Při porušení podmínek může skrýt akci, zabránit kontaktu mezi dvěma uživateli, omezit účet nebo ho zablokovat.

Pokud s rozhodnutím nesouhlasíte, napište nám na [doplní provozovatel: kontaktní e-mail].

## 8. HobbyHub Premium a placené funkce

Základní používání HobbyHubu je zdarma. Cenu Premium a dalších placených funkcí vidíte vždy před zaplacením.

Premium se platí na měsíc dopředu a samo se obnovuje. Zrušit ho můžete kdykoli, zůstane vám do konce zaplaceného období.

> V testovacím provozu jdou platby přes testovací režim platební brány a nic se nestrhává. Podmínky odstoupení od smlouvy a reklamace [doplní provozovatel před spuštěním ostrých plateb].

## 9. Zrušení účtu

Účet můžete kdykoli smazat v Nastavení. Smazání je okamžité a nejde vrátit. Pokud jste jediným organizátorem nadcházející akce nebo vedete skupinu s dalšími členy, aplikace vás nejdřív požádá, abyste to vyřešili.

## 10. Změny podmínek

Každá verze podmínek má označení a datum, od kterého platí. Starší verze zůstávají dostupné na této stránce. U účtu uchováváme, se kterou verzí jste při registraci souhlasili a kdy.

## 11. Závěrečná ustanovení

Podmínky se řídí českým právem. Spotřebitel může spor řešit mimosoudně u České obchodní inspekce, [www.coi.cz](https://www.coi.cz).$legal$, $legal$> Working draft. This text has not been through a legal review yet, and the operator will fill in the details in square brackets. A new version will replace it before the full launch.

> This is a translation. The Czech text is the binding one.

## 1. Who runs HobbyHub

The HobbyHub app is run by [to be added by the operator: name, company ID, registered office]. You can write to us at [to be added by the operator: contact e-mail].

These terms say how HobbyHub is used. You agree to them when you sign up. How we handle personal data is described in the [privacy policy](/privacy).

## 2. What HobbyHub does

HobbyHub helps people find teammates and company for sports and hobby events. The users themselves create and run the events and groups. The operator does not organize the events, does not take part in them and is not a party to agreements between users.

## 3. Who can sign up

- HobbyHub is only for people who are at least 18 years old. When signing up you give your year of birth and expressly confirm that you are an adult.
- An account is personal. The details in it should be true, and you should keep your sign-in details to yourself.
- We may block or delete the account of a person under 18.

## 4. Responsibility for meetings

At events you meet people you may not know. The operator does not verify the identity or the skills of users and does not check the place, the equipment or the course of an event.

- The organizer is responsible for preparing and running the event. They should describe truthfully what will happen, where, for how much and whom the event suits.
- Each participant decides for themselves whether an event suits their health and experience, and is responsible for their own conduct and belongings.
- The organizer and the participants agree on paying the costs of an event among themselves.
- HobbyHub does not insure the events or the participants.

For a first meeting we recommend a public place and letting someone close to you know where you are going. In danger, call 112.

Nothing in these terms limits liability that cannot be limited by law, in particular for harm to health or harm caused intentionally or through gross negligence.

## 5. Rules of conduct

Treat others the way you want to be treated. On HobbyHub it is not allowed to:

- harass, insult, intimidate or discriminate against others;
- pretend to be someone else or give false information about an event;
- publish other people's personal data and photos without their permission;
- offer or organize anything illegal or dangerous;
- send advertising and unsolicited messages;
- disrupt the app or download data from it in bulk.

When you join an event, people count on you. If you cannot come, cancel as soon as possible, so the place is free for someone else.

## 6. Content and ratings

You are responsible for the texts and photos you add to HobbyHub. You allow us to show them in the app according to the visibility settings until you delete them or close your account.

A rating after an event should describe your own experience of that event. Arranged, forced or insulting ratings are not allowed.

## 7. Reports and breaking the rules

You can report an unsuitable event or user right in the app. An administrator reviews the report. If the terms were broken, they may hide an event, prevent contact between two users, restrict an account or block it.

If you disagree with a decision, write to us at [to be added by the operator: contact e-mail].

## 8. HobbyHub Premium and paid features

Basic use of HobbyHub is free. You always see the price of Premium and other paid features before you pay.

Premium is paid a month in advance and renews itself. You can cancel it at any time, and you keep it until the end of the paid period.

> During the trial run, payments go through the payment gateway's test mode and nothing is charged. The terms of withdrawal and complaints are [to be added by the operator before real payments start].

## 9. Closing your account

You can delete your account in Settings at any time. The deletion is immediate and cannot be undone. If you are the only organizer of an upcoming event or run a group with other members, the app asks you to sort that out first.

## 10. Changes to the terms

Every version of the terms has a name and the date it is valid from. Older versions stay available on this page. With your account we keep which version you agreed to when signing up, and when.

## 11. Final provisions

The terms are governed by Czech law. A consumer can resolve a dispute out of court with the Czech Trade Inspection Authority, [www.coi.cz](https://www.coi.cz).$legal$),
('legal_privacy_2026_12', 'PRIVACY', '2026-12', DATE '2026-12-12', $legal$> Pracovní návrh. Toto znění ještě neprošlo právní kontrolou a údaje v hranatých závorkách doplní provozovatel. Před ostrým spuštěním ho nahradí nová verze.

## 1. Kdo údaje spravuje

Správcem osobních údajů je [doplní provozovatel: název, IČO, sídlo]. S čímkoli kolem svých údajů se obraťte na [doplní provozovatel: kontaktní e-mail].

## 2. Jaké údaje zpracováváme

- Účet: e-mail, přezdívka, heslo v nečitelné (hašované) podobě, rok narození, pohlaví, jazyk a kdy jste potvrdili plnoletost a s jakými verzemi dokumentů jste se registrovali.
- Přihlášení přes Google: e-mail, jméno a profilová fotka, které nám Google předá. Fotku uložíme k účtu, jméno jako přezdívku nepoužíváme.
- Profil: fotka, text o sobě, aktivity a úroveň, místo, od kterého hledáte akce, a dojezd.
- Používání: akce a kontakt, který u nich uvedete, skupiny, žádosti, účasti, zprávy, přátelství, hodnocení, blokace a nahlášení.
- Platby: co jste si koupili, částka, stav platby a poslední čtyři číslice karty. Celé číslo karty nikdy nevidíme.
- Technické údaje: IP adresa a typ prohlížeče u přihlášení.

Celé datum narození neznáme a nechceme. Polohu zařízení použijeme, jen když si ji v prohlížeči sami povolíte pro řazení akcí podle vzdálenosti; neukládáme ji.

## 3. Proč a na jakém základě

- Plnění smlouvy: vedení účtu, akce, skupiny, upozornění na změny, placené funkce.
- Oprávněný zájem: bezpečnost, prevence zneužití, řešení nahlášení a prokázání, s čím jste při registraci souhlasili.
- Právní povinnost: doklady o platbách.
- Souhlas: poloha zařízení a Najdi parťáka. Souhlas můžete kdykoli vzít zpět.

Věk a pohlaví slouží k ověření hranice 18 let a ke složení účastníků akce, které se ostatním ukazuje jen souhrnně. Údaje neprodáváme a nevyužíváme pro cizí reklamu.

## 4. Kdo údaje uvidí

Přihlášení uživatelé vidí váš veřejný profil: přezdívku, fotku, text o sobě, aktivity a souhrnné hodnocení. Historii akcí vidí přátelé, pokud ji v Nastavení nevypnete. E-mail, rok narození, pohlaví ani bydliště ostatním uživatelům neukazujeme.

Správce aplikace má přístup k údajům, které potřebuje k řešení nahlášení a provozu.

## 5. Komu údaje předáváme

- Google: jen když se přihlašujete přes Google.
- Mapbox: mapy a vyhledávání adres. Dostane hledaný text, zobrazenou oblast a IP adresu.
- Stripe: platby. Číslo karty zadáváte přímo na jeho stránce.
- Hosting a odesílání e-mailů: [doplní provozovatel: názvy dodavatelů].

Google, Mapbox a Stripe mohou údaje zpracovávat i mimo Evropskou unii. [Doplní provozovatel: záruky předání a zpracovatelské smlouvy.]

## 6. Jak dlouho údaje uchováváme

- Údaje účtu držíme, dokud účet máte. Smazáním účtu se smažou okamžitě, i s vašimi hodnoceními, zprávami a nahlášeními.
- Záznamy o platbách zůstávají i po smazání účtu kvůli účetním předpisům, ale bez vazby na vaši osobu. Doba: [doplní provozovatel].
- Záznamy o zásazích správců zůstávají jako doklad jejich práce. Doba: [doplní provozovatel].
- Zálohy databáze: [doplní provozovatel].

## 7. Cookies a úložiště prohlížeče

Používáme jen to, co je pro fungování aplikace nutné nebo co jste si sami nastavili:

- Přihlašovací cookie (better-auth.session_token): drží vás přihlášené. Při přihlášení přes Google se na pár minut uloží i cookies, které návrat z Googlu ověří.
- Nastavení v tomto prohlížeči: jazyk, vzhled, sbalený panel filtrů a město, které jste si vybrali na úvodní stránce.
- Rozdělaná platba: stránka, na kterou se po zaplacení vrátíte. Zmizí se zavřením záložky.
- Mapy: když otevřete mapu, Mapbox si uloží náhodný identifikátor, který se po 24 hodinách mění, a počítá podle něj načtené mapy.

Analytické ani reklamní cookies nepoužíváme, proto se vás na ně neptáme. Kdybychom nějaké nepovinné přidali, nejdřív vás požádáme o souhlas.

## 8. Vaše práva

Máte právo na přístup ke svým údajům, opravu, výmaz, omezení zpracování, přenositelnost a právo vznést námitku.

- Údaje opravíte v úpravě profilu.
- Kopii dat si stáhnete v Nastavení.
- Účet i s daty smažete v Nastavení.
- S ostatním nám napište na [doplní provozovatel: kontaktní e-mail].

Stížnost můžete podat u Úřadu pro ochranu osobních údajů, [www.uoou.gov.cz](https://www.uoou.gov.cz).

## 9. Změny zásad

Každá verze zásad má označení a datum, od kterého platí. Starší verze zůstávají dostupné na této stránce. Pravidla používání aplikace najdete v [podmínkách používání](/terms).$legal$, $legal$> Working draft. This text has not been through a legal review yet, and the operator will fill in the details in square brackets. A new version will replace it before the full launch.

> This is a translation. The Czech text is the binding one.

## 1. Who controls the data

The controller of personal data is [to be added by the operator: name, company ID, registered office]. For anything about your data, contact [to be added by the operator: contact e-mail].

## 2. What data we process

- Account: e-mail, nickname, password in an unreadable (hashed) form, year of birth, gender, language, when you confirmed being an adult and which versions of the documents you signed up with.
- Signing in with Google: the e-mail, name and profile photo Google passes on to us. We store the photo with the account; we do not use the name as a nickname.
- Profile: photo, text about yourself, activities and level, the place you look for events from and how far you travel.
- Use of the app: events and the contact you give with them, groups, requests, participation, messages, friendships, ratings, blocks and reports.
- Payments: what you bought, the amount, the state of the payment and the last four digits of the card. We never see the whole card number.
- Technical data: the IP address and browser type of a sign-in.

We do not know your full date of birth and do not want to. We use the position of your device only when you allow it in the browser to sort events by distance; we do not store it.

## 3. Why and on what basis

- Performance of a contract: running the account, events, groups, notices of changes, paid features.
- Legitimate interest: security, preventing abuse, dealing with reports and proving what you agreed to when signing up.
- Legal obligation: payment records.
- Consent: the position of your device and Find a partner. You can withdraw consent at any time.

Age and gender serve to check the limit of 18 years and to show who is coming to an event, which others only see in summary. We do not sell the data or use it for other companies' advertising.

## 4. Who sees the data

Signed-in users see your public profile: nickname, photo, text about yourself, activities and overall rating. Friends see your event history unless you turn it off in Settings. We do not show your e-mail, year of birth, gender or home to other users.

An administrator of the app has access to the data they need for dealing with reports and running the app.

## 5. Whom we pass the data to

- Google: only when you sign in with Google.
- Mapbox: maps and address search. It receives the searched text, the area shown and the IP address.
- Stripe: payments. You enter the card number directly on its page.
- Hosting and sending e-mails: [to be added by the operator: names of the suppliers].

Google, Mapbox and Stripe may process data outside the European Union too. [To be added by the operator: transfer safeguards and data processing agreements.]

## 6. How long we keep the data

- We keep the account's data as long as you have the account. Deleting the account deletes it immediately, with your ratings, messages and reports.
- Payment records stay after the account is deleted because of accounting rules, but without a link to you. Period: [to be added by the operator].
- Records of administrators' actions stay as evidence of their work. Period: [to be added by the operator].
- Database backups: [to be added by the operator].

## 7. Cookies and browser storage

We use only what the app needs to work or what you set yourself:

- Sign-in cookie (better-auth.session_token): keeps you signed in. When you sign in with Google, cookies that verify your return from Google are also stored for a few minutes.
- Settings in this browser: language, appearance, the folded filter panel and the city you picked on the home page.
- A payment in progress: the page you return to after paying. It disappears when you close the tab.
- Maps: when you open a map, Mapbox stores a random identifier, which changes after 24 hours, and uses it to count loaded maps.

We use no analytics or advertising cookies, so we do not ask you about them. If we added any optional ones, we would ask for your consent first.

## 8. Your rights

You have the right to access your data, to have it corrected or erased, to restrict its processing, to data portability and to object.

- You correct your data by editing your profile.
- You download a copy of your data in Settings.
- You delete your account and its data in Settings.
- For anything else, write to us at [to be added by the operator: contact e-mail].

You can file a complaint with the Czech Office for Personal Data Protection, [www.uoou.gov.cz](https://www.uoou.gov.cz).

## 9. Changes to this policy

Every version of the policy has a name and the date it is valid from. Older versions stay available on this page. The rules for using the app are in the [terms of use](/terms).$legal$);
