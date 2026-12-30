-- ADR-0047: a new version of the privacy policy, about the noticeboard (ADR-0052). It takes the newest
-- version, whichever that is, and adds its own sentences, so versions of other
-- branches lose nothing in any merge order. It takes effect the day after the
-- newest one, at the earliest on 28 December 2026.
DO $migration$
DECLARE
  latest "legal_document"%ROWTYPE;
  change RECORD;
  cs TEXT;
  en TEXT;
  day DATE;
BEGIN
  SELECT * INTO latest FROM "legal_document"
    WHERE "type" = 'PRIVACY' ORDER BY "effectiveFrom" DESC LIMIT 1;
  cs := latest."contentCs";
  en := latest."contentEn";

  FOR change IN
    SELECT * FROM (VALUES
      ('cs', $old$zprávy, přátelství$old$, $new$zprávy a komu byly určeny, reakce a hlasy v anketách na nástěnce akce, přátelství$new$),
      ('cs', $old$Správce aplikace má přístup k údajům, které potřebuje k řešení nahlášení a provozu.$old$, $new$Zprávy organizátora zůstávají na nástěnce akce. Zprávu všem účastníkům vidí lidé s místem na akci, i ti schválení později, a organizátoři. Zprávu vybraným vidí jen vybraní a organizátoři. U reakcí a anket se ukazují jen počty: nikdo, ani organizátor, nevidí, jak kdo reagoval nebo hlasoval.

Správce aplikace má přístup k údajům, které potřebuje k řešení nahlášení a provozu.$new$),
      ('cs', $old$i s vašimi hodnoceními, zprávami a nahlášeními.$old$, $new$i s vašimi hodnoceními, reakcemi, hlasy a nahlášeními. Smažou se i zprávy, které jste jako organizátor poslali účastníkům, vaše odpovědi na žádosti, upozornění, která jste způsobili, a pozvánky do skupin na váš e-mail. Akce a skupiny, které jste vedli s někým dalším, přejdou na něj i s popisem; váš kontakt u akce se odstraní.
- Zpráva smazaná z nástěnky se přestane zobrazovat, její text ale zůstává v databázi, dokud existuje akce. Upozornění, které už přišlo, se nemaže.$new$),
      ('en', $old$messages, friendships$old$, $new$messages and whom they were for, reactions and poll votes on an event's noticeboard, friendships$new$),
      ('en', $old$An administrator of the app has access to the data they need for dealing with reports and running the app.$old$, $new$The organizer's messages stay on the event's noticeboard. A message to all participants is seen by the people with a seat, including those approved later, and by the organizers. A message to selected people is seen only by them and the organizers. Reactions and polls show numbers only: nobody, not even an organizer, sees how a person reacted or voted.

An administrator of the app has access to the data they need for dealing with reports and running the app.$new$),
      ('en', $old$with your ratings, messages and reports.$old$, $new$with your ratings, reactions, votes and reports. The messages you sent to participants as an organizer, your answers to requests, the notifications you caused and the group invitations sent to your e-mail are deleted too. Events and groups you ran with someone else pass to them with their descriptions; your contact on the event is removed.
- A message deleted from the noticeboard is no longer shown, but its text stays in the database as long as the event exists. A notification that already arrived is not deleted.$new$)
    ) AS c(lang, find_text, put_text)
  LOOP
    -- A text that changed would be copied without a word about the feature.
    IF position(change.find_text IN CASE change.lang WHEN 'cs' THEN cs ELSE en END) = 0 THEN
      RAISE EXCEPTION 'The privacy policy has no text to extend: %', change.find_text;
    END IF;
    IF change.lang = 'cs' THEN
      cs := replace(cs, change.find_text, change.put_text);
    ELSE
      en := replace(en, change.find_text, change.put_text);
    END IF;
  END LOOP;

  day := greatest(DATE '2026-12-28', latest."effectiveFrom" + 1);
  INSERT INTO "legal_document" ("id", "type", "version", "effectiveFrom", "contentCs", "contentEn")
  VALUES ('legal_privacy_f_38', 'PRIVACY', to_char(day, 'YYYY-MM-DD'), day, cs, en);
END
$migration$;

-- ADR-0052: deleting an account now deletes the person's messages; these are
-- the texts left behind by accounts deleted before that.
DELETE FROM "event_message" WHERE "senderId" IS NULL;
