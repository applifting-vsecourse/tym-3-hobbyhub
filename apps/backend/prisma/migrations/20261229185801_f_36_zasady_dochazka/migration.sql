-- ADR-0047: a new version of the privacy policy, about attendance (ADR-0056). It takes the newest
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
      ('cs', $old$žádosti, účasti,$old$, $new$žádosti, účasti a docházku (jestli jste podle organizátora na akci byli),$new$),
      ('cs', $old$řešení nahlášení a prokázání$old$, $new$řešení nahlášení, přehled organizátora o tom, kdo na akci přišel, a prokázání$new$),
      ('cs', $old$Správce aplikace má přístup k údajům, které potřebuje k řešení nahlášení a provozu.$old$, $new$Jestli jste na akci přišli, mohou od jejího začátku zapsat a vidí to organizátoři té akce. Vy vidíte jen svůj záznam. Ostatním účastníkům se neukazuje a do hodnocení se nepromítá.

Správce aplikace má přístup k údajům, které potřebuje k řešení nahlášení a provozu.$new$),
      ('en', $old$requests, participation,$old$, $new$requests, participation and attendance (whether you were at the event according to the organizer),$new$),
      ('en', $old$dealing with reports and proving$old$, $new$dealing with reports, the organizer's record of who came to an event, and proving$new$),
      ('en', $old$An administrator of the app has access to the data they need for dealing with reports and running the app.$old$, $new$From the start of an event its organizers can record whether you came, and they see it. You see only your own record. It is not shown to other participants and does not affect ratings.

An administrator of the app has access to the data they need for dealing with reports and running the app.$new$)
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
  VALUES ('legal_privacy_f_36', 'PRIVACY', to_char(day, 'YYYY-MM-DD'), day, cs, en);
END
$migration$;
