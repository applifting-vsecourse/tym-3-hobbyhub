-- ADR-0047: a new version of the privacy policy. It says that a half-written
-- event or group waits in the browser while its author pays for premium
-- (ADR-0054). The rest is taken from the version before it, whichever that is,
-- so a version added in the meantime loses nothing.
DO $migration$
BEGIN
  INSERT INTO "legal_document" ("id", "type", "version", "effectiveFrom", "contentCs", "contentEn")
  SELECT
    'legal_privacy_2026_12_30',
    'PRIVACY',
    '2026-12-30',
    DATE '2026-12-30',
    replace(
      latest."contentCs",
      '- Rozdělaná platba: stránka, na kterou se po zaplacení vrátíte. Zmizí se zavřením záložky.',
      '- Rozdělaná platba: stránka, na kterou se po zaplacení vrátíte, a akce nebo skupina, kterou jste na ní měli rozepsanou. Zmizí po návratu, nejpozději se zavřením záložky.'
    ),
    replace(
      latest."contentEn",
      '- A payment in progress: the page you return to after paying. It disappears when you close the tab.',
      '- A payment in progress: the page you return to after paying and the event or group you were writing there. It disappears once you return, at the latest when you close the tab.'
    )
  FROM (
    SELECT "contentCs", "contentEn"
    FROM "legal_document"
    WHERE "type" = 'PRIVACY' AND "effectiveFrom" < DATE '2026-12-30'
    ORDER BY "effectiveFrom" DESC
    LIMIT 1
  ) AS latest
  WHERE latest."contentCs" LIKE '%- Rozdělaná platba: stránka, na kterou se po zaplacení vrátíte. Zmizí se zavřením záložky.%'
    AND latest."contentEn" LIKE '%- A payment in progress: the page you return to after paying. It disappears when you close the tab.%';

  -- A text that changed would be copied without a word about the draft.
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The privacy policy has no paragraph about a payment in progress to extend';
  END IF;
END
$migration$;
