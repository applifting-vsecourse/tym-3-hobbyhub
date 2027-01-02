-- User: domovská poloha může být jen město nebo jeho část (ADR-0063). Povinné
-- zůstává město, země a souřadnice; ulice, PSČ a část města jsou navíc. Bez
-- města dál nesmí zbýt nic. Dočasná poloha se nemění.
-- Uvolnění podmínky: každý dosavadní řádek jí vyhovuje.
ALTER TABLE "user" DROP CONSTRAINT "user_home_location_all_or_nothing";
ALTER TABLE "user" ADD CONSTRAINT "user_home_location_all_or_nothing" CHECK (
  ("homeCity" IS NOT NULL AND "homeCountry" IS NOT NULL AND "homeLatitude" IS NOT NULL AND "homeLongitude" IS NOT NULL)
  OR
  ("homeStreet" IS NULL AND "homeCity" IS NULL AND "homePostalCode" IS NULL AND "homeCountry" IS NULL AND "homeLatitude" IS NULL AND "homeLongitude" IS NULL AND "homeDistrict" IS NULL AND "homePlaceName" IS NULL)
);
