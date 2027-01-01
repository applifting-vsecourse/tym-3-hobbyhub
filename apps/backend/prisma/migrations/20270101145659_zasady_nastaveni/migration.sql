-- ADR-0047: a new version of the privacy policy, about the settings (ADR-0059):
-- where data are corrected now that the private ones left the profile, that the
-- year of birth stays once given, and the e-mails a person switched off. It
-- takes the newest version, whichever that is, and changes only its own
-- sentences, so versions of other branches lose nothing in any merge order.
-- It takes effect the day after the newest one, at the earliest on 2 January 2027.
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
      ('cs', $old$rok narození, pohlaví, jazyk a kdy jste potvrdili$old$, $new$rok narození, pohlaví, jazyk, které e-maily jste si vypnuli a kdy jste potvrdili$new$),
      ('cs', $old$- Údaje opravíte v úpravě profilu.$old$, $new$- Veřejné údaje opravíte v úpravě profilu, bydliště, dojezd a pohlaví v Nastavení. Rok narození po vyplnění sami nezměníte, protože podle něj ověřujeme hranici 18 let. Když je v něm chyba, napište nám.
- Které e-maily vám chodí, si vyberete v Nastavení. Důležité, například o zrušené akci nebo platbě, chodí vždy.$new$),
      ('en', $old$year of birth, gender, language, when you confirmed$old$, $new$year of birth, gender, language, which e-mails you switched off, when you confirmed$new$),
      ('en', $old$- You correct your data by editing your profile.$old$, $new$- You correct your public data by editing your profile, and your home address, travel distance and gender in Settings. Once filled in, you cannot change the year of birth yourself, because we use it to check the age limit of 18. If it is wrong, write to us.
- You choose which e-mails you get in Settings. Important ones, for example about a cancelled event or a payment, always come.$new$)
    ) AS c(lang, find_text, put_text)
  LOOP
    -- A text that changed would be copied without a word about the settings.
    IF position(change.find_text IN CASE change.lang WHEN 'cs' THEN cs ELSE en END) = 0 THEN
      RAISE EXCEPTION 'The privacy policy has no text to change: %', change.find_text;
    END IF;
    IF change.lang = 'cs' THEN
      cs := replace(cs, change.find_text, change.put_text);
    ELSE
      en := replace(en, change.find_text, change.put_text);
    END IF;
  END LOOP;

  day := greatest(DATE '2027-01-02', latest."effectiveFrom" + 1);
  INSERT INTO "legal_document" ("id", "type", "version", "effectiveFrom", "contentCs", "contentEn")
  VALUES ('legal_privacy_settings', 'PRIVACY', to_char(day, 'YYYY-MM-DD'), day, cs, en);
END
$migration$;
