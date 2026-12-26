-- ADR-0047: a new version of the privacy policy, a working draft like the
-- one before it. It adds attendance (ADR-0051) and the noticeboard (ADR-0052).
INSERT INTO "legal_document" ("id", "type", "version", "effectiveFrom", "contentCs", "contentEn") VALUES
('legal_privacy_2026_12_27', 'PRIVACY', '2026-12-27', DATE '2026-12-27', $legal$> Pracovní návrh. Toto znění ještě neprošlo právní kontrolou a údaje v hranatých závorkách doplní provozovatel. Před ostrým spuštěním ho nahradí nová verze.

## 1. Kdo údaje spravuje

Správcem osobních údajů je [doplní provozovatel: název, IČO, sídlo]. S čímkoli kolem svých údajů se obraťte na [doplní provozovatel: kontaktní e-mail].

## 2. Jaké údaje zpracováváme

- Účet: e-mail, přezdívka, heslo v nečitelné (hašované) podobě, rok narození, pohlaví, jazyk a kdy jste potvrdili plnoletost a s jakými verzemi dokumentů jste se registrovali.
- Přihlášení přes Google: e-mail, jméno a profilová fotka, které nám Google předá. Fotku uložíme k účtu, jméno jako přezdívku nepoužíváme.
- Profil: fotka, text o sobě, aktivity a úroveň, místo, od kterého hledáte akce, a dojezd.
- Používání: akce a kontakt, který u nich uvedete, skupiny, žádosti, účasti a docházku (jestli jste podle organizátora na akci byli), zprávy a komu byly určeny, reakce a hlasy v anketách na nástěnce akce, přátelství, hodnocení, blokace a nahlášení.
- Platby: co jste si koupili, částka, stav platby a poslední čtyři číslice karty. Celé číslo karty nikdy nevidíme.
- Technické údaje: IP adresa a typ prohlížeče u přihlášení.

Celé datum narození neznáme a nechceme. Polohu zařízení použijeme, jen když si ji v prohlížeči sami povolíte pro řazení akcí podle vzdálenosti; neukládáme ji.

## 3. Proč a na jakém základě

- Plnění smlouvy: vedení účtu, akce, skupiny, upozornění na změny, placené funkce.
- Oprávněný zájem: bezpečnost, prevence zneužití, řešení nahlášení, přehled organizátora o tom, kdo na akci přišel, a prokázání, s čím jste při registraci souhlasili.
- Právní povinnost: doklady o platbách.
- Souhlas: poloha zařízení a Najdi parťáka. Souhlas můžete kdykoli vzít zpět.

Věk a pohlaví slouží k ověření hranice 18 let a ke složení účastníků akce, které se ostatním ukazuje jen souhrnně. Údaje neprodáváme a nevyužíváme pro cizí reklamu.

## 4. Kdo údaje uvidí

Přihlášení uživatelé vidí váš veřejný profil: přezdívku, fotku, text o sobě, aktivity a souhrnné hodnocení. Historii akcí vidí přátelé, pokud ji v Nastavení nevypnete. E-mail, rok narození, pohlaví ani bydliště ostatním uživatelům neukazujeme.

Jestli jste na akci přišli, mohou od jejího začátku zapsat a vidí to organizátoři té akce. Vy vidíte jen svůj záznam. Ostatním účastníkům se neukazuje a do hodnocení se nepromítá.

Zprávy organizátora zůstávají na nástěnce akce. Zprávu všem účastníkům vidí lidé s místem na akci, i ti schválení později, a organizátoři. Zprávu vybraným vidí jen vybraní a organizátoři. U reakcí a anket se ukazují jen počty: nikdo, ani organizátor, nevidí, jak kdo reagoval nebo hlasoval.

Správce aplikace má přístup k údajům, které potřebuje k řešení nahlášení a provozu.

## 5. Komu údaje předáváme

- Google: jen když se přihlašujete přes Google.
- Mapbox: mapy a vyhledávání adres. Dostane hledaný text, zobrazenou oblast a IP adresu.
- Stripe: platby. Číslo karty zadáváte přímo na jeho stránce.
- Hosting a odesílání e-mailů: [doplní provozovatel: názvy dodavatelů].

Google, Mapbox a Stripe mohou údaje zpracovávat i mimo Evropskou unii. [Doplní provozovatel: záruky předání a zpracovatelské smlouvy.]

## 6. Jak dlouho údaje uchováváme

- Údaje účtu držíme, dokud účet máte. Smazáním účtu se smažou okamžitě, i s vašimi hodnoceními, reakcemi, hlasy a nahlášeními. Smažou se i zprávy, které jste jako organizátor poslali účastníkům, vaše odpovědi na žádosti, upozornění, která jste způsobili, a pozvánky do skupin na váš e-mail. Akce a skupiny, které jste vedli s někým dalším, přejdou na něj i s popisem; váš kontakt u akce se odstraní.
- Zpráva smazaná z nástěnky se přestane zobrazovat, její text ale zůstává v databázi, dokud existuje akce. Upozornění, které už přišlo, se nemaže.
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
- Use of the app: events and the contact you give with them, groups, requests, participation and attendance (whether you were at the event according to the organizer), messages and whom they were for, reactions and poll votes on an event's noticeboard, friendships, ratings, blocks and reports.
- Payments: what you bought, the amount, the state of the payment and the last four digits of the card. We never see the whole card number.
- Technical data: the IP address and browser type of a sign-in.

We do not know your full date of birth and do not want to. We use the position of your device only when you allow it in the browser to sort events by distance; we do not store it.

## 3. Why and on what basis

- Performance of a contract: running the account, events, groups, notices of changes, paid features.
- Legitimate interest: security, preventing abuse, dealing with reports, the organizer's record of who came to an event, and proving what you agreed to when signing up.
- Legal obligation: payment records.
- Consent: the position of your device and Find a partner. You can withdraw consent at any time.

Age and gender serve to check the limit of 18 years and to show who is coming to an event, which others only see in summary. We do not sell the data or use it for other companies' advertising.

## 4. Who sees the data

Signed-in users see your public profile: nickname, photo, text about yourself, activities and overall rating. Friends see your event history unless you turn it off in Settings. We do not show your e-mail, year of birth, gender or home to other users.

From the start of an event its organizers can record whether you came, and they see it. You see only your own record. It is not shown to other participants and does not affect ratings.

The organizer's messages stay on the event's noticeboard. A message to all participants is seen by the people with a seat, including those approved later, and by the organizers. A message to selected people is seen only by them and the organizers. Reactions and polls show numbers only: nobody, not even an organizer, sees how a person reacted or voted.

An administrator of the app has access to the data they need for dealing with reports and running the app.

## 5. Whom we pass the data to

- Google: only when you sign in with Google.
- Mapbox: maps and address search. It receives the searched text, the area shown and the IP address.
- Stripe: payments. You enter the card number directly on its page.
- Hosting and sending e-mails: [to be added by the operator: names of the suppliers].

Google, Mapbox and Stripe may process data outside the European Union too. [To be added by the operator: transfer safeguards and data processing agreements.]

## 6. How long we keep the data

- We keep the account's data as long as you have the account. Deleting the account deletes it immediately, with your ratings, reactions, votes and reports. The messages you sent to participants as an organizer, your answers to requests, the notifications you caused and the group invitations sent to your e-mail are deleted too. Events and groups you ran with someone else pass to them with their descriptions; your contact on the event is removed.
- A message deleted from the noticeboard is no longer shown, but its text stays in the database as long as the event exists. A notification that already arrived is not deleted.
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

-- ADR-0052: deleting an account now deletes the person's messages; these are
-- the texts left behind by accounts deleted before that.
DELETE FROM "event_message" WHERE "senderId" IS NULL;
