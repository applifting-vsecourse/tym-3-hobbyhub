# Matice viditelnosti

**Status:** Schváleno ✅ zadavatelem 5. 11. 2026 s úpravami ([F-13.8][90], [vyjádření zadavatele][po]) <br>
**Datum:** 06-11-2026

Kdo co v aplikaci vidí. Platí pro UI i API: co role nemá vidět, nesmí přijít ani v odpovědi API.

Viditelnost je daná rolí a vztahem k záznamu tak, jak ji popisuje matice. Jedinou výjimkou jsou **dva přepínače pro přátele** ([#227][227], [ADR-0026](../adr/adr-0026.md)), které si každý nastaví v Nastavení v části Soukromí:

- **„Přátelé vidí moji historii akcí“**, výchozí zapnuto: proběhlé akce na profilu.
- **„Přátelé vidí moje budoucí akce“**, výchozí vypnuto: nadcházející akce na profilu a jméno v detailu akce.

Přepínače vidí a mění jen vlastník účtu. Přátelům ukazují jen akce se schválenou účastí (po konci i „zúčastnil se“) a akce, které člověk pořádá; čekající žádosti, místa náhradníka, „nedostavil se“ a zrušené či neuskutečněné akce ne. Akce je nadcházející do svého konce, potom ji řídí přepínač historie ([#226][226]). Akce, kterou přítel sám vidět nesmí (skrytá, jen pro skupinu, soukromá skupina), se mu neukáže ani přes přítele. Jiný přepínač, například „soukromý profil“ nebo skrývání jednotlivých zájmů, v této verzi produktu není.

Je to živý dokument: popisuje cílový stav, i pro pole a role, které v aplikaci ještě nejsou.

## Jak matici číst

- Řádek je pole nebo skupina polí, sloupec je role a buňka říká, co role vidí.
- ✅ vidí, ❌ nevidí, ❓ čeká na rozhodnutí zadavatele. Text v buňce („jen své“, „jen na report“) je výjimka, kterou vysvětluje poznámka pod tabulkou.
- Role je vztah k zobrazenému záznamu. Organizátor jiné akce je pro tuto akci obyčejný přihlášený uživatel.
- Role se stejnými hodnotami jsou v jednom sloupci a pole se stejnými hodnotami na jednom řádku. Rozdělí se, až když se začnou lišit.
- Hodnota závislá na stavu má vlastní řádek, například veřejná a soukromá skupina.
- Matice řeší jen to, co kdo vidí. Kdo co smí upravit, určují zadání jednotlivých Issues.

## Jak matici udržovat

- Přidává Issue nové pole nebo roli? Uprav matici ve stejném PR.
- Padlo rozhodnutí? Nahraď ❓ výsledkem.
- Ke každému ❌ patří jeden test proti API, který tvrdí, že pole v odpovědi není. Ne test, že se nevykreslí: test, že nepřijde. Dokud test neexistuje, je řádek návrh, ne hotová věc. Testy přes HTTP (přihlášení, guardy, controller i DTO, jeden požadavek za sloupec) jsou v `apps/backend/src/visibility-matrix/`; pomocník `createHttpTestApp` z `src/test/` založí a přihlásí uživatele. Zatím pokrývají přesnou adresu, kontakt, popis cesty a chat v detailu akce, e-mail, rok narození a pohlaví v profilu ([#367][367]) a soukromé zprávy ([#387][387]).

## Pravidla napříč maticí

Platí pro všechny tabulky, ať se řádek týká akce, skupiny nebo profilu.

- **Vyhledávání a detail jsou dvě cesty k témuž záznamu.** Ohlídat jen výpis nestačí: záznam, který se nemá zobrazit, se nesmí vydat ani na přímý odkaz.
- **Nepřihlášený, který přijde na přímý odkaz, vidí přesně to, co by viděl ve výpisu.** Ne víc. Výjimkou je zvací odkaz soukromé akce, která ve výpisu není ([ADR-0035](../adr/adr-0035.md)).
- **Podobné akce pod detailem ukazují jen to, co by viděl výpis akcí** (#230): veřejné, budoucí, s volným místem, bez akcí lidí, kteří mě zablokovali. Dostane je jen ten, kdo smí otevřít detail; jinak je to stejné 404 jako u detailu. Nic navíc oproti kartě ve výpisu nepřináší.
- **Podobné skupiny pod detailem skupiny ukazují jen to, co by viděl výpis skupin** ([#305][305]): veřejné, aktivní, stejné kategorie aktivity, bez skupin, kde už jsem členem, a bez skupin vedených lidmi, kteří mě zablokovali. Dostane je jen ten, kdo smí otevřít detail skupiny; jinak je to stejné 404 jako u detailu. Řadí se podle vzdálenosti od mé aktuální polohy (domov / dočasná poloha), ta ale v odpovědi nikdy není a ani vzdálenost ke skupině se nevrací. Nic navíc oproti kartě ve výpisu nepřináší.
- **Agregát nesmí prozradit to, co skrývá jednotlivý údaj.** Údaj, který nikdo nemá vidět, nesmí jít dopočítat z údaje, který vidět smí. Proto komu se zobrazuje jmenný seznam účastníků, tomu se nezobrazuje složení účastníků. Totéž platí pro každé další souhrnné číslo, které v aplikaci vznikne.
- **Přítel, který to nepovolil, se nikde nezobrazuje ani nezapočítává** ([#227][227], [#226][226]). Do počtu přátel na akci, v seznamu ani v žádném jiném čísle se nepočítá a neexistuje hláška „X skrytých přátel“ ani „uživatel skryl své akce“: počet by prozradil, kdo na akci jde.
- **Nedostupný obsah se chová, jako by neexistoval**, ne jako by byl zamčený. Hláška „nemáte přístup“ prozrazuje, že tam něco je, a kdo to tam dal.
- **Hodnocení akcí i jednotlivců má stejné pravidlo** ([#44][44], [#236][236]): průměr hvězdiček a počet hodnocení je veřejný údaj, slovní hodnocení je soukromé mezi autorem a adresátem. U hodnocení akce to znamená mezi autorem a hlavním organizátorem. Nevidí ho ostatní účastníci, přátelé, spoluorganizátoři ani organizátor dalších akcí.
  - **Do konce lhůty ho vidí jen autor** ([ADR-0027](../adr/adr-0027.md)). Lhůta končí 7 dní po konci akce; pak se všechna hodnocení akce odkryjí najednou hodnoceným, i se jménem autora, a teprve tehdy se započítají do průměru.
  - **Průměr a počet ostatní vidí až od 3 odkrytých hodnocení.** Pod tím ani jedno číslo, aby nešlo poznat „žádné“ od „dvou“; vlastník svá čísla vidí vždy. Člověk má dvě oddělená skóre, jako organizátor a jako účastník.
- **Notifikace a e-mail nesou jen důvod a odkaz.** Detail se zobrazí až po přihlášení a tam platí matice. Upozornění v aplikaci vidí jen jeho příjemce a ukazuje jen to, co příjemce vidí podle matice ([ADR-0015](../adr/adr-0015.md)). E-mail žije mimo přihlášení, dá se přeposlat a zpětně ho nikdo neskryje, proto nenese jméno účastníka, přesnou adresu ani existenci neveřejné akce. Výjimky, kde obsah ve zprávě být musí: ověření e-mailu při registraci a při změně e-mailu ([#13][13], [#16][16]) a obnova hesla ([#16][16], [#57][57]), pro správce také pozvánka a obnova jeho hesla ([ADR-0024](../adr/adr-0024.md)). Další výjimka je **placená pozvánka na veřejnou akci** ([#300][300], [ADR-0034](../adr/adr-0034.md)): nese název akce, aktivitu, termín a město (u online akce „online“) a říká, že je placená. Nenese jméno organizátora ani nic dalšího z adresy.

## Superadmin

Správce aplikace ([#70][70], [#71][71], [#72][72]) je v každé tabulce samostatný sloupec, ne nepsaná výjimka. Je to samostatný účet s odděleným přihlášením do administrace, ne role běžného uživatele ([ADR-0010](../adr/adr-0010.md)); co vidí, dostává jen přes administrační API a v běžné aplikaci nic navíc neuvidí. Vidí všechny akce, skupiny a profily včetně konceptů a soukromých a může blokovat uživatele, akce i skupiny. Dvě hranice:

- **Soukromý obsah nevidí automaticky.** Slovní hodnocení a zprávy mezi uživateli vidí jen na základě nahlášení ([#64][64], [#73][73]) a jen to, co nahlášení popisuje. V tabulkách „jen na report“.
- **Každý přístup superadmina k soukromému obsahu se zaznamenává.**
- **Údaje o správcích** vidí jen správci, v seznamu správců: kdo koho pozval a odebral a jestli má zapnuté dvoufázové ověření ([ADR-0024](../adr/adr-0024.md), [ADR-0046](../adr/adr-0046.md)). Tajný klíč autentizační aplikace a záložní kódy neukáže server nikomu, ani správci samotnému; ten je vidí jednou, při nastavení.

## Zablokovaný uživatel

Blokování ([#65][65]) mění viditelnost napříč celou aplikací, proto je v každé tabulce samostatný sloupec **Zablokovaný**: koho organizátor akce, dotyčný člověk nebo vlastník skupiny zablokoval.

- Obsah toho, kdo mě zablokoval, pro mě **neexistuje**: nevidím jeho akce ve výpisu ani ve vyhledávání, nedostanu se na ně odkazem, nevidím jeho profil ani jeho skupiny a nedostávám jeho notifikace.
- **Nedozvím se, že jsem zablokovaný.** Obsah se chová, jako by nebyl, ne jako by byl zamčený.
- **Blokace dvojice ruší přátelství** ([#227][227], [ADR-0026](../adr/adr-0026.md)): když správce zablokuje dvojici, přestanou být přáteli a čekající žádosti mezi nimi tiše skončí; novou žádnou stranou poslat nejde. Přítel proto nikdy nevidí akce toho, s kým je zablokovaný.

**Blokace uživatelem** ([#65][65], [ADR-0031](../adr/adr-0031.md)) platí jedním směrem: ve sloupci Zablokovaný je jen ten, koho blokující zablokoval. Blokující obsah blokovaného dál vidí, ale nemůže mu poslat žádost o účast, o členství ani o přátelství. Nikdo z dvojice neslyší o tom, co ten druhý udělal: blokujícímu nechodí notifikace od blokovaného a naopak. Vazby mezi nimi se při zablokování uklidí jako u blokace správcem a přátelství skončí.

Blokovaný nemůže podat žádost o účast ani o členství ([#65][65]), v tabulce žádostí je proto mezi ostatními.

**Blokace dvojice správcem** ([#239][239], [ADR-0022](../adr/adr-0022.md)) platí oběma směry: oba jsou pro sebe navzájem ve sloupci Zablokovaný. Za „vlastníka skupiny“ se u ní počítá i admin skupiny: skupinu, kterou ten druhý vlastní nebo spravuje, nevidí, pokud v ní sám není. Navíc se navzájem nevidí ani v seznamech účastníků a členů cizích akcí a skupin. Že blokace existuje a proč, vidí jen superadmin; nikdo z dvojice se to nedozví.

## Akce

- **Návštěvník:** není přihlášený.
- **Přihlášený:** nemá k této akci vztah. Patří sem i organizátor jiné akce a člověk, který se odhlásil, žádost stáhl nebo byl zamítnut.
- **Žadatel:** má na akci čekající žádost, nebo je náhradník ([#34][34], [#412][412], [ADR-0051](../adr/adr-0051.md)).
- **Účastník:** má na akci schválenou účast.
- **Držitel odkazu:** návštěvník nebo přihlášený, který otevřel platný zvací odkaz soukromé akce ([ADR-0035](../adr/adr-0035.md)). Není to samostatný sloupec: vidí totéž co první sloupec, bez odkazu nevidí nic, viz poznámka pod tabulkou.
- **Přítel účastníka:** přihlášený nebo žadatel, který je přítelem někoho, kdo má na akci schválenou účast nebo ji pořádá. Není to samostatný sloupec: liší se jen v řádku o přátelích, viz poznámka pod tabulkou.
- **Organizátor:** hlavní organizátor a spoluorganizátoři ([ADR-0005](../adr/adr-0005.md)).
- **Superadmin** a **Zablokovaný:** viz výše.

| Pole                                                                             | Návštěvník, přihlášený, žadatel | Účastník                 | Organizátor              | Superadmin    | Zablokovaný | Zdroj                                         |
| -------------------------------------------------------------------------------- | ------------------------------- | ------------------------ | ------------------------ | ------------- | ----------- | --------------------------------------------- |
| Název, fotka, termín, aktivita, úroveň, obsazenost (počet přihlášených)          | ✅                              | ✅                       | ✅                       | ✅            | ❌          | [#7][7], [#319][319]                          |
| Popis, vybavení, příspěvek, způsob schvalování, náhradníci: zda a kolik nejvýš   | ✅                              | ✅                       | ✅                       | ✅            | ❌          | [#8][8], [#412][412]                          |
| Stav akce: zveřejněná, zrušená, proběhlá                                         | ✅                              | ✅                       | ✅                       | ✅            | ❌          | [#8][8], [PO][po]                             |
| Důvod zrušení a poznámka k němu                                                  | ✅                              | ✅                       | ✅                       | ✅            | ❌          | [#35][35]                                     |
| Jméno organizátora                                                               | ✅                              | ✅                       | ✅                       | ✅            | ❌          | [#8][8]                                       |
| Skupina, která akci pořádá                                                       | ✅                              | ✅                       | ✅                       | ✅            | ❌          | [#9][9]                                       |
| Veřejná adresa: čtvrť a město                                                    | ✅                              | ✅                       | ✅                       | ✅            | ❌          | [#6][6], [#7][7], [PO][po]                    |
| Název místa                                                                      | když zveřejnil adresu           | ✅                       | ✅                       | ✅            | ❌          | [#6][6], [#7][7], [#218][218]                 |
| Bod na mapě                                                                      | oblast; přesný, když zveřejnil  | ✅                       | ✅                       | ✅            | ❌          | [#7][7], [ADR-0033](../adr/adr-0033.md)       |
| Počet akcí, které filtr okruhu vynechal, protože nemají určenou polohu           | ✅                              | ✅                       | ✅                       | ✅            | ❌          | [#261][261]                                   |
| Přesná adresa                                                                    | když ji zveřejnil               | ✅                       | ✅                       | ✅            | ❌          | [#43][43], [#67][67], [#218][218], [PO][po]   |
| Odkaz na online akci                                                             | ❌                              | ✅                       | ✅                       | ✅            | ❌          | [ADR-0006](../adr/adr-0006.md), [PO][po]      |
| Praktické pokyny                                                                 | ❌                              | ✅                       | ✅                       | ✅            | ❌          | [#43][43]                                     |
| Odkaz na externí chat                                                            | ❌                              | ✅                       | ✅                       | ✅            | ❌          | [#43][43]                                     |
| Poznámka, jak se dostat dovnitř (i u veřejné adresy)                             | ❌                              | ✅                       | ✅                       | ✅            | ❌          | [#318][318]                                   |
| Kontakt, který organizátor sám vyplnil pro účastníky                             | ❌                              | ✅                       | ✅                       | ✅            | ❌          | [#43][43], [PO][po]                           |
| Jmenný seznam schválených účastníků: jména a profily                             | ❌                              | ✅                       | ✅                       | ✅            | ❌          | [#31][31], [#90][90], [PO][po]                |
| Docházka: zda účastník přišel                                                    | ❌                              | jen svoje                | ✅                       | ❌            | ❌          | [#36][36], [ADR-0056](../adr/adr-0056.md)     |
| Složení účastníků: věk v rozpětí desetiletí, pohlaví slovní kategorií, od 5 lidí | s premiem                       | ❌                       | ❌                       | ✅            | ❌          | [#45][45], [#320][320], [#410][410], [PO][po] |
| Složení lidí mimo aplikaci od organizátora: skupiny „počet × pohlaví, věk“       | ❌                              | ❌                       | ✅                       | ✅            | ❌          | [#320][320], [ADR-0039](../adr/adr-0039.md)   |
| Průměr hodnocení akce a počet hodnocení, od 3 odkrytých                          | ✅                              | ✅                       | ✅                       | ✅            | ❌          | [#44][44], [#236][236], [PO][po]              |
| Slovní hodnocení akce i se jménem autora                                         | ❌                              | jen své                  | hlavní, po lhůtě         | jen na report | ❌          | [#44][44], [#236][236], [PO][po]              |
| Počet náhradníků                                                                 | ✅                              | ✅                       | ✅                       | ✅            | ❌          | [#412][412], [ADR-0051](../adr/adr-0051.md)   |
| Pořadí náhradníků: jména, profily, pořadí a zpráva ze žádosti                    | jen své pořadí                  | ❌                       | ✅                       | ✅            | ❌          | [#34][34], [#412][412], [PO][po]              |
| Historie změn akce: posun termínu, změna místa                                   | ❌                              | ✅                       | ✅                       | ✅            | ❌          | [#35][35], [PO][po]                           |
| Hromadná zpráva organizátora účastníkům: text a kdo ji poslal                    | ❌                              | viz nástěnka             | viz nástěnka             | jen na report | ❌          | [#329][329], [ADR-0040](../adr/adr-0040.md)   |
| Nástěnka akce: text zprávy, kdo ji poslal, kdy a jestli je upravená              | ❌                              | ✅¹                      | ✅                       | ❌            | ❌          | [#38][38], [ADR-0052](../adr/adr-0052.md)     |
| Reakce a anketa na nástěnce: počty a vlastní volba                               | ❌                              | ✅¹                      | ✅                       | ❌            | ❌          | [#38][38], [ADR-0052](../adr/adr-0052.md)     |
| Kdo na nástěnce jak reagoval a hlasoval                                          | ❌                              | jen své                  | jen své                  | ❌            | ❌          | [#38][38], [ADR-0052](../adr/adr-0052.md)     |
| Že je akce placeně propagovaná: e-mailem lidem z okolí nebo topováním            | ✅                              | ✅                       | ✅                       | ✅            | ❌          | [#37][37], [#300][300], [#298][298], [PO][po] |
| Kolik lidí propagace akce osloví nebo oslovila, od 5                             | ❌                              | ❌                       | hlavní                   | ❌            | ❌          | [#300][300], [ADR-0034](../adr/adr-0034.md)   |
| Koho propagace akce oslovila                                                     | jen že mě                       | jen že mě                | ❌                       | ❌            | ❌          | [#300][300], [ADR-0034](../adr/adr-0034.md)   |
| Kdo akci topoval a kdy                                                           | ❌                              | ❌                       | ✅                       | ✅            | ❌          | [#298][298], [ADR-0037](../adr/adr-0037.md)   |
| Jestli bylo topování akce zaplacené nad měsíční limit                            | ❌                              | ❌                       | hlavní                   | ✅            | ❌          | [#299][299], [ADR-0038](../adr/adr-0038.md)   |
| Jestli byla propagace akce zaplacená nad měsíční limit                           | ❌                              | ❌                       | hlavní                   | ❌            | ❌          | [#334][334], [ADR-0043](../adr/adr-0043.md)   |
| Že je akce zablokovaná správcem, a důvod                                         | ❌                              | ❌                       | ✅                       | ✅            | ❌          | [#72][72], [PO][po]                           |
| Soukromá akce: že existuje a všechno z řádků výše podle role                     | jen s odkazem                   | ✅                       | ✅                       | ✅            | ❌          | [#301][301], [ADR-0035](../adr/adr-0035.md)   |
| Zvací odkaz soukromé akce                                                        | ❌                              | ❌                       | ✅                       | ❌            | ❌          | [#301][301], [ADR-0035](../adr/adr-0035.md)   |
| Koncept akce                                                                     | ❌                              | ❌                       | ✅                       | ✅            | ❌          | [#8][8], [PO][po]                             |
| Že na akci jde nebo ji pořádá můj přítel (po konci: že tam byl): jméno a profil  | jen přítel, když povolil        | jen přítel, když povolil | jen přítel, když povolil | ✅            | ❌          | [#226][226], [#227][227]                      |
| Že si akci uložil na seznam „Uložené“, a kolik lidí si ji uložilo                | jen své                         | jen své                  | ❌                       | ❌            | ❌          | [#231][231], [ADR-0030](../adr/adr-0030.md)   |
| Že hlídá plnou akci kvůli volnému místu, a kolik lidí ji hlídá                   | jen své                         | jen své                  | ❌                       | ❌            | ❌          | [#232][232], [ADR-0030](../adr/adr-0030.md)   |
| Že se o volném místě dozvěděl dřív než ostatní (premium), a do kdy náskok trvá   | jen své                         | jen své                  | ❌                       | ❌            | ❌          | [#409][409], [ADR-0053](../adr/adr-0053.md)   |
| Statistiky: zobrazení po dnech, kolik lidí požádalo, dostalo místo, odhlásilo se | ❌                              | ❌                       | hlavní, s premiem        | ❌            | ❌          | [#409][409], [ADR-0053](../adr/adr-0053.md)   |
| Kdo si detail akce otevřel                                                       | ❌                              | ❌                       | ❌                       | ❌            | ❌          | [#409][409], [ADR-0053](../adr/adr-0053.md)   |

- **Kdo uvidí přesnou adresu, rozhoduje organizátor** ([#218][218], [ADR-0029](../adr/adr-0029.md)): „Všichni hned“, nebo „Až schválení účastníci“ (výchozí). „Když (ji) zveřejnil“ v tabulce znamená první volbu: zveřejněnou adresu, název místa i bod na mapě pak vidí každý, kdo akci vidí; ulice je jen v detailu, ne ve výpisu. Skrytou vidí jen organizátoři a lidé s místem, ostatní jen čtvrť a město. Kontakt na organizátora a odkaz na chat zůstávají jen pro organizátory a lidi s místem v obou případech.
- **Skrytá adresa je na mapě jen oblast** ([ADR-0033](../adr/adr-0033.md)). Organizátor zadává jednu adresu. Když ji nezveřejní, server místo přesného bodu posílá střed čtverce pevné mřížky (asi 1 × 1 km) a poloměr kruhu, který celý čtverec pokryje; z něj se počítá i vzdálenost a filtr okruhu. Přesné souřadnice, ulice ani název místa se tomu, komu nepřísluší, nesmí poslat: ani v odpovědi API, ani v náhledu, ani v notifikaci.
- **Kontakt na organizátora** je text, který organizátor sám vyplní, nikdy e-mail jeho účtu. Veškerá komunikace jde přes aplikaci; kontakt mimo ni je rozhodnutí organizátora, ne vedlejší efekt přihlášky.
- **Jmenný seznam účastníků vidí ostatní účastníci.** Je to sdílená aktivita a lidé mají právo vědět, s kým někam jdou; organizátor je navíc všechny schválil. Proto se jim nezobrazuje složení účastníků: u malé skupiny jde z agregátu a jmen dopočítat konkrétní člověk.
- **Složení účastníků je jen s premiem** ([#410][410], [ADR-0055](../adr/adr-0055.md)). Přihlášený bez premia i návštěvník bez přihlášení vidí počet lidí na akci a rozmazané řádky se smyšlenými čísly, stejnými u každé akce. Skutečná čísla mu server neposílá, jen že je co ukázat. Že má akce známé složení aspoň 3 lidí, z toho poznat jde; kdo to je, ne. Kdo vidí jmenný seznam, nedostane složení ani s premiem.
- **Složení zahrnuje i lidi mimo aplikaci** ([#320][320], [ADR-0039](../adr/adr-0039.md)). Organizátor u míst obsazených mimo aplikaci může zadat skupiny „3× muž, 25 let“. Ty se do složení počítají každý člověk zvlášť, i když se z aplikace zatím nikdo nepřihlásil. Samotné skupiny vidí jen organizátoři a superadmin. Účastníci z aplikace se do složení počítají až od 3 lidí s vyplněným věkem i pohlavím. Organizátor zná své skupiny, takže by je jinak mohl od složení odečíst a poznat věk a pohlaví jednoho či dvou registrovaných. Medián věku je proto vždy buď jen z účastníků z aplikace (od 3), nebo jen z lidí mimo aplikaci, nikdy ze směsi: skupinami by jinak organizátor posouval medián na jednotlivé registrované a zjistil jejich věk.
- **Placená propagace musí být viditelně označená.** Neoznačená placená propagace klame člověka, který si v aplikaci hledá partu.
- **Propagace akce lidem z okolí** ([#300][300], [ADR-0034](../adr/adr-0034.md)): označená je pro každého, kdo ji vidí: v detailu akce, korunkou u názvu v seznamech akcí (Moje akce, profil), ve zvonečku i v e-mailu. Hlavní organizátor s premiem vidí jen počet oslovených, a to od 5; pod tím jen „méně než 5“, aby z malého čísla nešlo poznat, kdo v okolí bydlí a co má rád. Počet oslovených a to, do kdy je akce topovaná, mu po návratu na detail akce ukáže pás péče ([#334][334]), který mu tam nahrazuje štítek „Propagovaná akce“; nikdo jiný pás nevidí, ani spoluorganizátor, a všichni ostatní dál vidí štítek. Kdo to byl, se nedozví nikdo, ani spoluorganizátor a superadmin. Kolik propagací organizátorovi zbývá a které akce v zaplaceném měsíci propagoval, vidí jen on, v okně propagace a na stránce Premium; i tam je počet pozvaných přesný až od 5. Koho propagace neosloví: lidi, mezi kterými a kterýmkoli organizátorem je blokace, ať ji udělal kdokoli z nich, a lidi, kteří mají propagované akce v nastavení e-mailů vypnuté ([ADR-0060](../adr/adr-0060.md)); těm nepřijde e-mail ani oznámení ve zvonečku a organizátor se o tom nedozví. U skryté adresy se vzdálenost počítá ze středu čtverce ([ADR-0033](../adr/adr-0033.md)), takže pozvánka o místě neřekne víc než mapa. Propagace zaplacená nad měsíční limit ([#334][334], [ADR-0043](../adr/adr-0043.md)) nese stejné označení jako ta v ceně; že byla zaplacená, vidí jen propagující, v přehledu propagací a v historii plateb na stránce Premium. Administrace to zatím neukazuje.
- **Topování** ([#298][298], [ADR-0037](../adr/adr-0037.md)): topovaná akce nese stejné označení jako propagovaná, pro každého, kdo ji vidí: štítek „Propagovaná akce“ v detailu, korunku u názvu v seznamech, na kartách i na špendlíku mapy, i tam, kde topování pořadí nemění (řazení podle vzdálenosti). Zrušená akce označení ztrácí, i když se topování nevrací. Kdo a kdy akci topoval, vidí jen organizátoři a superadmin v detailu akce v administraci. Kolik topování mu v zaplaceném měsíci premium zbývá a které akce právě topuje, vidí sám topující na stránce Premium a superadmin. Topování zaplacené nad měsíční limit ([#299][299], [ADR-0038](../adr/adr-0038.md)) nese stejné označení jako to v ceně; že bylo zaplacené, vidí jen topující (v přehledu topování a v historii plateb) a superadmin v detailu akce v administraci.
- **Akce zablokovaná správcem** se pro všechny kromě organizátora a superadmina chová, jako by neexistovala ([#239][239], [ADR-0022](../adr/adr-0022.md)). Organizátor ji dál vidí v detailu a v Moje akce i s důvodem.
- **Soukromá akce** ([#301][301], [ADR-0035](../adr/adr-0035.md)) není v žádném výpisu, počtu, na mapě ani přes přátele. Bez odkazu ji vidí jen organizátoři a lidé s místem nebo čekající žádostí; pro ostatní neexistuje, i když znají její adresu.
  - **Držitel platného odkazu**, i nepřihlášený, vidí totéž co návštěvník u veřejné akce: bez jmen účastníků, kontaktu a skryté adresy. Odkaz platí do plánovaného konce akce, nebo dokud ho organizátor nevymění či nevypne. Blokace a skrytí správcem mají před odkazem přednost.
  - **Zvací odkaz** vidí v aplikaci jen hlavní organizátor a spoluorganizátoři. Účastníkovi ani superadminovi nepřijde v žádné odpovědi API.
  - Řádek přátel u soukromé akce není, nejde ji uložit do „Uložených“ ani u ní hlídat volné místo a nehodnotí se.
- **Hromadná zpráva účastníkům** ([#329][329], [ADR-0040](../adr/adr-0040.md)): píše ji hlavní organizátor nebo spoluorganizátor a dostanou ji jen schválení účastníci, všichni, nebo ti, které vybral; žadatelé a náhradníci ji nevidí. Kdo ji uvidí na nástěnce, říká další bod. Příjemce ji vidí ve zvonečku celou, se jménem odesílatele a názvem akce, jako prostý text. Odesílatel ji nedostane a vidí, kolika lidem odešla, a zprávu má na nástěnce spolu s ostatními organizátory. Komu jde psát, vybírá odesílatel ze stejného seznamu, jaký vidí v přehledu účastníků, bez lidí, mezi nimiž a ním je blokace, ať ji udělal kdokoli; počet „odešlo N lidem“ proto nic neprozradí. E-mail podle pravidla výše nenese text zprávy, název akce ani jméno odesílatele, jen „Máš novou zprávu od organizátora akce“ s odkazem na přehled upozornění. Superadmin text nevidí; zpráva je soukromá komunikace a nahlášení zprávy zatím neexistuje.
- **Nástěnka akce** ([#38][38], [ADR-0052](../adr/adr-0052.md)): tytéž zprávy, trvale v detailu akce. ¹ Účastník s místem vidí zprávy poslané všem (i před svým schválením) a zprávy poslané jemu jako vybranému; čekající žadatel jen větu, že nástěnku uvidí po schválení. Organizátoři vidí všechny zprávy akce, kromě autora, se kterým mají blokaci, a u zprávy vybraným štítek, ne jména příjemců. Zprávy odeslané před nástěnkou se neukazují a zprávy smazaného účtu se smažou; u akce skryté správcem nástěnka není. Reakce a hlasy se ukazují jen jako počty.
- **Upozornění na skrytí a odkrytí akce** dostanou organizátoři, schválení účastníci, žadatelé a náhradníci. Důvod nese jen upozornění organizátorů. Ostatní vidí v aplikaci jen název akce, kterou znali, a že ji správce odstranil, bez odkazu na ni; e-mail podle pravidla výše nenese ani název.
- **Náhradníci** ([#412][412], [ADR-0051](../adr/adr-0051.md)): počet náhradníků vidí každý, kdo vidí akci, protože říká jen to, kolik lidí čeká. Jména, pořadí a zprávu ze žádosti vidí jen organizátoři (hlavní i spoluorganizátoři) v přehledu účastníků pod „Náhradníci“; každý z nich může pořadí měnit a nikdo se o tom nedozví. Náhradník vidí jen svoje pořadí, ne kdo je před ním nebo za ním. Ostatní účastníci jména náhradníků nevidí: náhradník na akci zatím místo nemá, a proto nevidí ani přesnou adresu, kontakt, chat a jmenný seznam účastníků.
  - Uvolněné místo dostane hned první náhradník. Upozornění „Uvolnilo se místo a je tvoje“ dostane jen on. Organizátoři dostanou upozornění, kdo místo dostal; jméno je jen v aplikaci, e-mail podle pravidla výše nese jen důvod a odkaz na detail akce, ne jméno ani název akce. Hlídající se o volném místě dozví, jen když zůstane volné i po náhradnících.
  - Náhradník dostává upozornění na změnu a zrušení akce. Připomínky před začátkem a hromadné zprávy organizátora nedostává, ty patří jen lidem s místem.
- **Přítel účastníka** ([#226][226], [#227][227]) vidí u akce jméno přítele, **jen když to přítel povolil**: do konce akce přepínačem „Přátelé vidí moje budoucí akce“, po konci přepínačem „Přátelé vidí moji historii akcí“. Jinak se přítel nezobrazí ani nezapočítá. Návštěvník přátele nemá. Řádek s přáteli vidí každý přihlášený, i účastník a organizátor, a i jim ukazuje jen přátele, kteří to povolili; v jmenném seznamu účastníků přepínač nic neskrývá. U zrušené a neuskutečněné akce řádek není. Platí jen pro akce, které člověk sám vidět smí.
- **Závěr onboardingu** nabízí nejvýš tři akce podle vlastních aktivit a polohy. Jsou to jen veřejné akce, které by člověk našel i v seznamu akcí; akce lidí, kteří jsou před ním skrytí blokací, mezi nimi nejsou. Vzdálenost u nich vidí jen on.
- **Úvodní stránka** ([#215][215]) ukazuje jen veřejné akce, které by člověk našel i v seznamu akcí, a nic nového o lidech:
  - U akce je jméno organizátora, místo, úroveň, čas a volná místa, tedy to, co ukazuje i seznam akcí. Přátelé ani hodnocení organizátora na úvodní stránce nejsou, a to ani pro přihlášeného.
  - Pořadí „Top akce“ počítá s veřejným průměrem hodnocení organizátora (od 3 odkrytých hodnocení, jako na profilu), samotné číslo se nevrací; topované akce jsou v ní první ([#298][298]).
  - Přihlášený navíc vidí u akce svůj vlastní stav (má místo, čeká na schválení). Jeho vlastní bydliště se vrací jen jemu, pro odkaz „Akce v okolí“; nikomu jinému se neukazuje.
- **Seznam „Uložené“** ([#231][231], [ADR-0030](../adr/adr-0030.md), [ADR-0064](../adr/adr-0064.md)) vidí jen jeho vlastník: v detailu akce, že ji má uloženou, a v Moje akce celý seznam. Organizátor (ten si vlastní akci uložit nemůže), účastníci ani správce nevidí, kdo si akci uložil, ani kolik lidí; žádné počítadlo zájmu neexistuje. Akce, kterou vlastník mezitím vidět nesmí (skrytá správcem, jen pro skupinu, ze které odešel, blokace s organizátorem), se mu v seznamu nezobrazí ani nezapočítá.
- **Historie v Moje akce** ([#41][41]) nese u každé akce i to, že byla zrušena, také pro toho, kdo se předtím odhlásil nebo byl zamítnut. Je to stav akce, který vidí každý, kdo vidí akci; důvod zrušení přehled nenese.
- **Co čeká na vyřízení v Moje akce** ([#472][472]) vidí každý jen o sobě. Kolik žádostí čeká na akci a že jí do začátku chybí lidé, se dozví jen její organizátoři, ostatní dostanou nulu; žádosti od lidí, které před nimi skrývá blokace, se nepočítají. Že akci skryl správce a že je soukromá nebo jen pro členy skupiny, říká přehled také jen organizátorům. Uvolněné místo na hlídané akci se ostatním připomene, až skončí náskok členů s Premium.
- **Hlídání volného místa** ([#232][232], [ADR-0030](../adr/adr-0030.md)) je příznak téže položky seznamu „Uložené“ a vidí ho jen vlastník: v detailu akce a u řádku v Moje akce. Akce, na kterou se vlastník přihlásí, se v Uložených neukazuje, dokud se neodhlásí. Organizátor, účastníci ani správce se z žádné odpovědi API nedozví, kdo akci hlídá, ani kolik lidí. Upozornění „uvolnilo se místo“ dostanou nejdřív hlídající s premiem a ostatní po 15 minutách, když je místo pořád volné; u akce, která začíná do 2 hodin, všichni najednou ([#409][409], [ADR-0053](../adr/adr-0053.md)). Že někdo náskok má, ví jen on: vidí to v upozornění v aplikaci a v detailu akce i s časem, kdy se to dozví ostatní; e-mail o náskoku mlčí. Čas vidí, i když akci nikdo bez premia nehlídá, aby z něj nepoznal, že je sám. Upozornění přijde, jen pokud akci pořád smějí vidět, nemají na ní místo ani čekající či zamítnutou žádost (podáním žádosti nebo získáním místa se hlídání samo vypne); nejmenuje toho, kdo místo uvolnil (nemá původce), a ten ho sám nedostane. E-mail nese podle pravidla výše jen důvod a odkaz na detail akce, ne její název.
- **Statistiky akce** ([#409][409], [ADR-0053](../adr/adr-0053.md)) vidí jen její hlavní organizátor s premiem, v detailu akce: kolikrát si detail někdo otevřel v posledních dnech a kolik lidí požádalo, dostalo místo a odhlásilo se. Vždy jen počty, nikdy jména. Do počtů nepatří, koho organizátor kvůli blokaci nevidí ([ADR-0022](../adr/adr-0022.md), [ADR-0031](../adr/adr-0031.md)), stejně jako chybí v přehledu účastníků: rozdíl mezi nimi by blokaci prozradil. Kdo si akci otevřel, neví nikdo ani v databázi: ukládá se jen počet na den, bez uživatele. Otevření organizátorem se nepočítá. Organizátor bez premia skutečná čísla nedostane ani v odpovědi API; stránka mu ukáže rozmazaná smyšlená.

## Žádosti o účast a o členství

Pravidla jsou pro oba druhy žádostí stejná.

- **Ostatní:** všichni kromě autora žádosti a toho, kdo ji vyřizuje. Patří sem i schválený účastník téže akce, člen téže skupiny a zablokovaný uživatel.
- **Autor žádosti:** kdo žádost poslal, i když už je vyřízená nebo stažená.
- **Vyřizuje:** organizátor akce, nebo admin skupiny (role `ADMIN` a `OWNER`).
- **Zpráva při zrušení účasti** patří k účasti, která vznikla ze žádosti: autor je ten, kdo účast zrušil, vyřizují organizátoři akce (hlavní i spoluorganizátoři). Ostatní účastníci ji nevidí. Organizátor ji vidí v upozornění a v přehledu účastníků pod „Odhlášení“ spolu s tím, co vidí o žadateli (jméno, fotka, bio, ověřený e-mail). U nové žádosti po odhlášení ji organizátor nevidí: nové místo začíná bez ní.

| Pole                                                  | Ostatní | Autor žádosti | Vyřizuje | Superadmin | Zdroj                                                  |
| ----------------------------------------------------- | ------- | ------------- | -------- | ---------- | ------------------------------------------------------ |
| Kdo žádá: jméno, fotka, bio, jestli má ověřený e-mail | ❌      | ✅            | ✅       | ✅         | [#32][32], [#48][48]                                   |
| Zpráva od žadatele                                    | ❌      | ✅            | ✅       | ✅         | [#53][53], [#32][32], [#48][48], [PO][po]              |
| Stav žádosti                                          | ❌      | ✅            | ✅       | ✅         | [#41][41], [#31][31], [#52][52]                        |
| Důvod zamítnutí a zpráva při schválení                | ❌      | ✅            | ✅       | ✅         | [#52][52], [#153][153], [ADR-0019](../adr/adr-0019.md) |
| Zpráva organizátorům při zrušení účasti               | ❌      | ✅            | ✅       | ✅         | [#42][42], [ADR-0017](../adr/adr-0017.md)              |

## Profil uživatele

Co ostatní vidí o jednom konkrétním člověku („dotyčném“). Záleží na tom, v jakém vztahu k němu jsou.

- **Sám:** vlastní účet.
- **Návštěvník:** není přihlášený.
- **Přihlášený:** nemá k dotyčnému vztah. Patří sem i účastník akce, kterou dotyčný pořádá, a organizátor akce, které se dotyčný neúčastní.
- **Přítel:** je s dotyčným propojený.
- **Vyřizuje jeho žádost:** organizátor akce nebo admin skupiny, kam má dotyčný čekající žádost.
- **Organizátor jeho účasti:** organizátor akce, na které má dotyčný schválenou účast.
- **Superadmin** a **Zablokovaný** (koho dotyčný zablokoval): viz výše.

| Pole                                                                                       | Sám | Návštěvník | Přihlášený  | Přítel           | Vyřizuje jeho žádost | Organizátor jeho účasti | Superadmin    | Zablokovaný | Zdroj                                                                                                                                 |
| ------------------------------------------------------------------------------------------ | --- | ---------- | ----------- | ---------------- | -------------------- | ----------------------- | ------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Přezdívka, fotka, bio, seznam zájmů                                                        | ✅  | ❌         | ✅          | ✅               | ✅                   | ✅                      | ✅            | ❌          | [#19][19], [#212][212], [PO][po]                                                                                                      |
| Průměr a počet hodnocení jako organizátor a jako účastník, od 3                            | ✅  | ❌         | ✅          | ✅               | ✅                   | ✅                      | ✅            | ❌          | [#44][44], [#236][236], [PO][po]                                                                                                      |
| Stav přátelství: přátelé, žádost jedním či druhým směrem                                   | ✅  | ❌         | jen se mnou | jen se mnou      | jen se mnou          | jen se mnou             | jen se mnou   | ❌          | [#225][225], [ADR-0026](../adr/adr-0026.md)                                                                                           |
| Jestli má ověřený e-mail                                                                   | ✅  | ❌         | ❌          | ❌               | ✅                   | ✅                      | ✅            | ❌          | [#32][32], [PO][po]                                                                                                                   |
| Historie akcí: proběhlé akce se schválenou účastí a pořádané                               | ✅  | ❌         | ❌          | jen když povolil | ❌                   | ❌                      | ✅            | ❌          | [#56][56], [#227][227], [#226][226], [PO][po]                                                                                         |
| Nadcházející akce: se schválenou účastí a pořádané                                         | ✅  | ❌         | ❌          | jen když povolil | ❌                   | ❌                      | ✅            | ❌          | [#227][227], [#226][226]                                                                                                              |
| Nastavení, co z akcí vidí přátelé (dva přepínače)                                          | ✅  | ❌         | ❌          | ❌               | ❌                   | ❌                      | ✅            | ❌          | [#227][227], [ADR-0026](../adr/adr-0026.md)                                                                                           |
| Jazyk aplikace (čeština, angličtina)                                                       | ✅  | ❌         | ❌          | ❌               | ❌                   | ❌                      | ❌            | ❌          | [#262][262]                                                                                                                           |
| Které e-maily si vypnul                                                                    | ✅  | ❌         | ❌          | ❌               | ❌                   | ❌                      | ❌            | ❌          | [ADR-0059](../adr/adr-0059.md)                                                                                                        |
| Koho zablokoval                                                                            | ✅  | ❌         | ❌          | ❌               | ❌                   | ❌                      | ✅            | ❌          | [#65][65], [ADR-0031](../adr/adr-0031.md)                                                                                             |
| Hodnocení, která obdržel, i se jménem autora, po lhůtě                                     | ✅  | ❌         | ❌          | ❌               | ❌                   | ❌                      | jen na report | ❌          | [#44][44], [#236][236], [PO][po]                                                                                                      |
| Hodnocení, která sám dal, i před koncem lhůty                                              | ✅  | ❌         | ❌          | ❌               | ❌                   | ❌                      | jen na report | ❌          | [#236][236], [ADR-0027](../adr/adr-0027.md)                                                                                           |
| Lokalita a dojezd                                                                          | ✅  | ❌         | ❌          | ❌               | ❌                   | ❌                      | ✅            | ❌          | [#24][24], [#67][67], [PO][po]                                                                                                        |
| Rok narození, věk, pohlaví                                                                 | ✅  | ❌         | ❌          | ❌               | ❌                   | ❌                      | ✅            | ❌          | [#12][12], [#18][18], [#19][19], [#32][32], [#174][174], [PO][po]                                                                     |
| E-mailová adresa                                                                           | ✅  | ❌         | ❌          | ❌               | ❌                   | ❌                      | ✅            | ❌          | [#19][19], [#32][32], [PO][po]                                                                                                        |
| Odkdy smí znovu změnit přezdívku                                                           | ✅  | ❌         | ❌          | ❌               | ❌                   | ❌                      | ✅            | ❌          | [#212][212]                                                                                                                           |
| Premium: jestli ho má, do kdy, jestli se obnoví                                            | ✅  | ❌         | ❌          | ❌               | ❌                   | ❌                      | ✅            | ❌          | [#23][23], [#297][297], [PO][po]                                                                                                      |
| Odznak premium: že má premium teď, bez data a obnovy                                       | ✅  | ❌         | ✅          | ✅               | ✅                   | ✅                      | ✅            | ❌          | [#303][303], [#409][409], [ADR-0041](../adr/adr-0041.md)                                                                              |
| Zlatá obálka profilu, která po konci premia čeká na obnovení                               | ✅  | ❌         | ❌          | ❌               | ❌                   | ❌                      | ❌            | ❌          | [#409][409], [ADR-0053](../adr/adr-0053.md)                                                                                           |
| Platby za premium, topování a propagaci: částka, období či akce, jak dopadly, číslo a PDF  | ✅  | ❌         | ❌          | ❌               | ❌                   | ❌                      | ❓            | ❌          | [#297][297], [#299][299], [#334][334], [ADR-0058](../adr/adr-0058.md), [ADR-0038](../adr/adr-0038.md), [ADR-0043](../adr/adr-0043.md) |
| Karta, ze které se premium platí, a karta u každé platby: poslední 4 číslice               | ✅  | ❌         | ❌          | ❌               | ❌                   | ❌                      | ❓            | ❌          | [#297][297], [ADR-0032](../adr/adr-0032.md), [ADR-0058](../adr/adr-0058.md)                                                           |
| Topování: kolik mu v měsíci premium zbývá a které akce topuje                              | ✅  | ❌         | ❌          | ❌               | ❌                   | ❌                      | ✅            | ❌          | [#298][298], [ADR-0037](../adr/adr-0037.md)                                                                                           |
| Kolik má vypsaných a hlídaných akcí proti limitům bez premia                               | ✅  | ❌         | ❌          | ❌               | ❌                   | ❌                      | ❌            | ❌          | [#439][439], [ADR-0057](../adr/adr-0057.md)                                                                                           |
| Která představení funkcí premia už zavřel                                                  | ✅  | ❌         | ❌          | ❌               | ❌                   | ❌                      | ❌            | ❌          | [#439][439], [ADR-0057](../adr/adr-0057.md)                                                                                           |
| Přehledy: přihlášky, pořádané akce, žádosti o členství, notifikace                         | ✅  | ❌         | ❌          | ❌               | ❌                   | ❌                      | ✅            | ❌          | [#41][41], [#52][52], [#152][152], [#61][61], [PO][po]                                                                                |
| Blokace dvojice, kterou zadal správce, a její důvod                                        | ❌  | ❌         | ❌          | ❌               | ❌                   | ❌                      | ✅            | ❌          | [#239][239], [ADR-0022](../adr/adr-0022.md)                                                                                           |
| Žádosti o přátelství, které mi přišly a čekají                                             | ✅  | ❌         | ❌          | ❌               | ❌                   | ❌                      | ❌            | ❌          | [#228][228], [ADR-0026](../adr/adr-0026.md)                                                                                           |
| Seznam mých přátel: přezdívka, fotka, odkdy jsme přátelé                                   | ✅  | ❌         | ❌          | ❌               | ❌                   | ❌                      | ❌            | ❌          | [#226][226], [ADR-0026](../adr/adr-0026.md)                                                                                           |
| Akce přátel: nadcházející akce mých přátel a kdo z nich na nich je                         | ✅  | ❌         | ❌          | ❌               | ❌                   | ❌                      | ❌            | ❌          | [#226][226], [ADR-0026](../adr/adr-0026.md)                                                                                           |
| Export vlastních dat (ZIP s CSV)                                                           | ✅  | ❌         | ❌          | ❌               | ❌                   | ❌                      | ❌            | ❌          | [#307][307], [ADR-0036](../adr/adr-0036.md)                                                                                           |
| Kdy a s jakou verzí podmínek a zásad ochrany údajů se registroval                          | ✅  | ❌         | ❌          | ❌               | ❌                   | ❌                      | ❌            | ❌          | [#2][2], [ADR-0047](../adr/adr-0047.md)                                                                                               |
| Co brání smazání účtu: akce a skupiny, které pořádá sám, a platba, kterou brána nedořešila | ✅  | ❌         | ❌          | ❌               | ❌                   | ❌                      | ❌            | ❌          | [#307][307], [ADR-0036](../adr/adr-0036.md)                                                                                           |

- **Veřejný profil** je přezdívka, fotka, bio, seznam zájmů a průměrné hodnocení. Nic víc.
- **Přezdívka je unikátní** bez ohledu na velikost písmen a je to jediné jméno, které aplikace o člověku drží ([#212][212], [ADR-0025](../adr/adr-0025.md)). Formulář registrace se během psaní ptá, jestli je volná, takže i nepřihlášený zjistí, že nějaká přezdívka existuje. Víc o účtu tím nezjistí: profil ani to, komu patří. Přezdívku organizátora vidí nepřihlášený stejně v detailu akce.
- **Vyhledání lidí** ([#225][225]) najde člověka podle části přezdívky, nikdy podle e-mailu, a ve výsledku vrací jen přezdívku, fotku a stav přátelství se mnou. Nevrací mě samotného, zablokované ani smazané účty a nikdy celkový počet nalezených, aby nešel stáhnout seznam všech uživatelů. Hledá se od 2 znaků, po 20 výsledcích a nejvýš 100 lidí na jeden text: dál stránky nejdou a hledající dostane radu upřesnit přezdívku, takže ani krátký text nevypíše všechny uživatele.
- **Hledání akcí podle organizátora a skupiny** ([#306][306]): pole hledání ve výpisu akcí najde akci i podle přezdívky jejího organizátora a názvu její skupiny. Hledání jen zužuje výpis, který by člověk viděl i bez něj: soukromé, skryté, skupinové akce cizích skupin a akce zablokovaných lidí nenajde. Přezdívku organizátora výpis už ukazuje. Podle názvu skupiny najde jen akce veřejné aktivní skupiny, tedy ty, u kterých výpis skupinu ukazuje; soukromá ani zrušená skupina se k akci hledáním nepřiřadí. Spoluorganizátoři se zatím nehledají.
- **„Jen se mnou“** u stavu přátelství: každý vidí jen svůj vztah k dotyčnému („Žádost odeslána“, „Chce se spřátelit“, „Přítel“). Nikdo třetí nepozná, že si dva jiní lidé poslali žádost nebo jsou přátelé. Zamítnutí je tiché: žadatel ho nepozná a vidí znovu „Požádat o přátelství“.
- **Žádosti o přátelství, které mi přišly** ([#228][228]): vidí je jen příjemce, v záložce Přátelé → Žádosti a v upozornění. U každé jen veřejný profil odesílatele (přezdívka a fotka, [ADR-0025](../adr/adr-0025.md)) a kdy přišla, nikdy jeho e-mail. Žádosti od zablokovaných a smazaných účtů ani od lidí zablokovaných s příjemcem jedním či druhým směrem se nezobrazují ani nezapočítávají, protože by je nešlo vyřídit. Kolik jich čeká, vidí jen příjemce: číslo na záložce dává samostatný dotaz (`GET /api/friends/requests/received/count`), který počítá stejné žádosti jako seznam. Přehled žádostí, které jsem odeslal, v této verzi není; žadatel vidí stav jen na profilu příjemce.
- **Seznam přátel** ([#226][226]) vidí jen jeho vlastník, v záložce Přátelé: u každého přítele jen veřejný profil a odkdy jsou přátelé, s celkovým počtem. Cizí seznam přátel nevidí nikdo, ani přítel. Odebrání přítele je tiché: druhý se to nedozví, jen ho přestane vidět mezi přáteli.
- **Akce přátel** ([#226][226]): nadcházející akce, na které jdou nebo které pořádají přátelé s povoleným přepínačem „Přátelé vidí moje budoucí akce“, každá jednou a se jmény těch přátel. Jen akce, které vlastník sám vidět smí.
- **Export vlastních dat** ([#307][307], [ADR-0036](../adr/adr-0036.md)) dostane jen vlastník účtu, nikdy nikdo jiný ani superadmin: ZIP s CSV za profil, členství ve skupinách, akce (pořádané, účasti, žádosti, „Uložené“), texty, které sám napsal, jeho hodnocení (`ratings.csv`) a předplatné s platbami (`subscription.csv`: částky, stavy, období a poslední 4 číslice karty). Jen jeho data: u řádků je název akce nebo skupiny, ale ne jména, e-maily ani slova jiných lidí; u jeho slovního hodnocení není, koho hodnotil.
- **Smazaný účet neexistuje** ([#307][307], [ADR-0036](../adr/adr-0036.md)). Smaže se okamžitě a celý, včetně slovních hodnocení, která dal i dostal, a nahlášení, která podal nebo která se ho týkají. Nikde nezůstane jako „smazaný uživatel“; akce a skupiny, které spolupořádal, přejdou na dalšího organizátora nebo správce.
- **Verze právních dokumentů** ([#2][2], [ADR-0047](../adr/adr-0047.md)), se kterými se člověk registroval, a čas vidí jen on sám, v exportu svých dat (`profile.csv`). API je jinde nevrací, ani v administraci. Samotné dokumenty jsou veřejné ve všech verzích, které už začaly platit; verze s budoucím datem se nevydá nikomu.
- **Lokalitu, dojezd, rok narození, věk a pohlaví nevidí nikdo** kromě vlastníka účtu. Ani přítel, ani organizátor akce, na kterou je člověk přihlášený. Věk a pohlaví se ostatním ukazují jen souhrnně ve složení účastníků akce, v rozpětí a jen tomu, kdo má premium a nevidí jmenný seznam ([#45][45], [#410][410]). Pohlaví ukáže Najdi parťáka, jen když ho tam člověk sám ukazuje; lokalitu jen jako pásmo vzdálenosti ([#302][302]). Od [ADR-0063](../adr/adr-0063.md) stačí zadat město nebo čtvrť, ulici nemusí znát ani aplikace.
- **Přesné datum narození aplikace nezná.** Drží jen rok, věk ve složení účastníků je proto přesný na rok ([#174][174], [ADR-0016](../adr/adr-0016.md)).
- **Které e-maily si vypnul**, vidí a mění jen vlastník v Nastavení ([ADR-0059](../adr/adr-0059.md)). Odkazem z e-mailu je jde vypnout i bez přihlášení ([#452][452], [ADR-0061](../adr/adr-0061.md)): stránka proto neříká, čí účet odhlašuje, a kdo dostane přeposlaný e-mail, může tím dané téma jen vypnout.
- **E-mailovou adresu nevidí nikdo**, ani organizátor u svého účastníka.
- **Historie akcí**, kde člověk byl a co pořádal, je až pro přátele. To je hlavní věc, kterou přátelství přináší. Jméno organizátora je i tak veřejné přes detail akce ([#8][8]).
- **„Jen když povolil“**: historii řídí přepínač „Přátelé vidí moji historii akcí“ (výchozí zapnuto), nadcházející akce přepínač „Přátelé vidí moje budoucí akce“ (výchozí vypnuto). Když je přepínač vypnutý, část na profilu vůbec není, ani hláška, že ji dotyčný skryl. Kdo má jen čekající žádost o přátelství, je pro tuto tabulku **přihlášený**, ne přítel.
- **Koho zablokoval** vidí blokující v Nastavení a superadmin v detailu uživatele, vedle blokací od správce. Zablokovaný se to nedozví ([#65][65], [ADR-0031](../adr/adr-0031.md)): profil, akce a skupiny blokujícího pro něj nejsou, stejně jako u čehokoli, co neexistuje.
- **Premium** ([#297][297], [ADR-0032](../adr/adr-0032.md)) vidí vlastník na stránce Premium: jestli ho má, do kdy a jestli se obnoví, a své zaplacené, zamítnuté i vrácené platby. Celou historii s kartou, číslem platby a potvrzením v PDF má na stránce Historie plateb ([ADR-0058](../adr/adr-0058.md)); cizí platba pro něj neexistuje (404). Ostatní přihlášení vidí jen **odznak premium** ([#303][303], [ADR-0041](../adr/adr-0041.md)): zlatý prstenec kolem avataru na profilu, v seznamu účastníků akce, ve vyhledávání přátel, v seznamu přátel a žádostí o přátelství, u členů skupiny, v Najdi parťáka a na vlastním avataru v hlavičce, medaili u jména organizátora v detailu akce a na kartách akcí ([#409][409], [ADR-0053](../adr/adr-0053.md)). Říká jen, že premium má teď; do kdy, jestli se obnoví a co platil, z něj nepozná nikdo. Návštěvník bez přihlášení ho nevidí, zablokovaný profil neuvidí vůbec. Zlatou obálku profilu vidí každý, kdo vidí profil, dokud ji má člověk předplacenou; po konci premia vidí ostatní běžnou obálku a jen vlastník ví, že zlatá čeká na obnovení. Kdy uživatel naposledy zavřel nabídku premia (odložení na týden), ví jen aplikace kvůli zobrazení; nikomu se neukazuje. Superadmin uvidí stav premium v detailu uživatele, až ho administrace dostane; jestli uvidí i platby, rozhodne zadavatel. Z karty, ze které se premium platí nebo kterou zaplatil jednotlivou platbu, vidí vlastník jen poslední 4 číslice; po smazání účtu se u plateb smažou; ověřovací platba při změně karty (1 Kč, hned vrácená) mezi platbami není. Token karty od platební brány nevidí nikdo, ani vlastník: neopouští backend.
- **Jazyk aplikace** je uložený u účtu, aby platil na všech zařízeních. Vidí ho jen vlastník; pro ostatní ani pro správce nemá význam. Vzhled (světlý, tmavý) se drží jen v zařízení a aplikace ho nezná ([#262][262]).
- **Notifikace chodí i e-mailem**, jen příjemci a jen na jeho ověřenou adresu ([#61][61], [#58][58]). E-mail podle pravidla výše (s výjimkou placené pozvánky, [#300][300]) říká jen, co se stalo, a odkazem vede do aplikace: nenese jméno původce, název akce ani skupiny, ani zprávu organizátora, správce nebo účastníka, který zrušil účast. Detail se ukáže až po přihlášení. Upozornění o vlastním předplatném ([#309][309], [ADR-0042](../adr/adr-0042.md): zaplaceno, obnova, neúspěšná obnova, blížící se konec zrušeného premium, změna karty) dostává jen vlastník. Ve zvonečku vidí, do kdy premium platí; e-mail nese jen důvod a odkaz na stránku Premium, bez data. Částku ani číslice karty nenese žádné z nich.
- **Připomínka před začátkem akce** ([#233][233], [ADR-0021](../adr/adr-0021.md)) chodí 24 a 2 hodiny před začátkem účastníkům se schváleným místem a organizátorům (hlavnímu i spoluorganizátorům). Ve zvonečku nese název akce a začátek, organizátorům navíc obsazenost (obsazeno z kapacity, kolik chybí do minima), kterou vidí už v přehledu účastníků. E-mail podle pravidla výše říká jen „akce se blíží“: bez názvu, času, místa i počtů.
- **Žádost o přátelství** ([#228][228]) přijde příjemci jako upozornění v aplikaci se jménem žadatele (to vidí i na jeho profilu) a e-mailem jen „Máš novou žádost o přátelství“, bez jména, s odkazem na záložku Žádosti. Nejvýš 3 takové za hodinu od téhož člověka, další přijdou tiše. Zrušená žádost upozornění odstraní, odeslaný e-mail ne. Přijetí žádosti dostane žadatel jen jako upozornění v aplikaci, bez e-mailu; zamítnutí nedostane nikdo.
- **Slovní hodnocení** vidí jeho autor a hodnocený. Autor není role vázaná na profil, proto je to poznámka, ne sloupec. Hodnocený ho vidí až po konci lhůty ([ADR-0027](../adr/adr-0027.md)). Hodnocení, jehož autor pro hodnoceného neexistuje, se nepočítá nikde: není v seznamu, v počtu, v průměru ani v rozložení hvězdiček, aby z rozdílu nešlo poznat, že blokace existuje ([ADR-0022](../adr/adr-0022.md)); po zrušení blokace se vrátí. U blokace správcem to platí oběma směry, u blokace uživatelem jen pro hodnocení, které dal blokující blokovanému. Hodnocení od blokovaného blokujícímu se počítá dál, takže si nikdo zablokováním autora nesmaže špatné hodnocení ([ADR-0031](../adr/adr-0031.md)). Hodnocení smazaného účtu, daná i obdržená, se smažou s ním ([ADR-0036](../adr/adr-0036.md)).
- **„Od 3“:** pod třemi odkrytými hodnoceními nevidí ostatní ani průměr, ani počet. Vlastník svá čísla vidí vždy ve vlastním profilu a v přehledu „Moje hodnocení“; svůj veřejný profil vidí stejně jako ostatní.
- **Že můžu organizátora ještě ohodnotit** ([#234][234]) se dozvím jen já sám: v přehledu svých přihlášek a v detailu akce, na které jsem měl schválené místo, dokud běží lhůta a hodnocení jsem neodeslal. Nikdo jiný, ani organizátor, nevidí, kdo ještě hodnotit může a kdo už hodnotil; organizátor se to dozví až po konci lhůty z odkrytých hodnocení. Přehled „Moje hodnocení“ je dostupný jen z vlastního profilu a ukazuje výhradně řádky „Hodnocení, která obdržel“ a „Hodnocení, která sám dal“ z tabulky výše.
- **Kolik účastníků můžu ještě ohodnotit** ([#235][235]) vidí jen hlavní organizátor sám: v přehledu akcí, které pořádá, a v detailu akce, dokud běží lhůta. Spoluorganizátoři ani účastníci to nevidí a účastník se nedozví, jestli už ho organizátor ohodnotil. Rozpracované hodnocení (vybrané, ale neodeslané hvězdičky) zůstává jen na otevřené stránce organizátora a nikam se neukládá. V seznamu k hodnocení nejsou spoluorganizátoři, lidé zablokovaní s organizátorem ani smazané účty.

## Soukromé zprávy

Konverzace dvou přátel ([#387][387], [ADR-0049](../adr/adr-0049.md)). Pro dvojici je nejvýš jedna a přežije konec přátelství, ale vidí ji jen ti dva a jen dokud jsou přátelé.

- **Přítel v konverzaci:** jeden z dvojice, dokud jsou přátelé, účet toho druhého není zablokovaný ani smazaný a mezi nimi není blokace žádným směrem.
- **Bývalý přítel:** jeden z dvojice po odebrání z přátel, po blokaci (uživatelem i správcem, oběma směry) nebo když je účet toho druhého zablokovaný. Kdo jen čeká na přijetí žádosti o přátelství, je **přihlášený**.

| Pole                                                                  | Přítel v konverzaci | Bývalý přítel | Přihlášený | Návštěvník | Superadmin | Zdroj                                       |
| --------------------------------------------------------------------- | ------------------- | ------------- | ---------- | ---------- | ---------- | ------------------------------------------- |
| Text zprávy, kdo ji napsal a kdy                                      | ✅                  | ❌            | ❌         | ❌         | ❌         | [#387][387], [ADR-0049](../adr/adr-0049.md) |
| Přehled konverzací: přezdívka a fotka přítele, ukázka poslední zprávy | jen své             | ❌            | ❌         | ❌         | ❌         | [#387][387], [ADR-0049](../adr/adr-0049.md) |
| Počet nepřečtených zpráv, v konverzaci i celkem                       | jen své             | ❌            | ❌         | ❌         | ❌         | [#387][387], [ADR-0049](../adr/adr-0049.md) |
| Reakce na zprávu a kdo ji dal                                         | ✅                  | ❌            | ❌         | ❌         | ❌         | [#387][387], [ADR-0050](../adr/adr-0050.md) |
| Zpráva, na kterou jiná odpovídá: autor a text                         | ✅                  | ❌            | ❌         | ❌         | ❌         | [#387][387], [ADR-0050](../adr/adr-0050.md) |
| Jestli druhý moji zprávu přečetl                                      | ❌                  | ❌            | ❌         | ❌         | ❌         | [#387][387], [ADR-0049](../adr/adr-0049.md) |

- **Konec přátelství konverzaci jen skryje** oběma: zmizí z přehledu i z počtu nepřečtených a nejde otevřít ani přímým odkazem. Nikdo nedostane upozornění, takže blokaci nejde poznat od odebrání. Když se znovu spřátelí, vidí oba původní zprávy.
- **Konverzace, která mi nepatří, neexistuje:** API ji adresuje id přítele a komukoli mimo dvojici, bývalému příteli i u neexistujícího člověka odpoví stejně (404).
- **Náhled odkazu na akci nebo skupinu** ve zprávě se načítá pod účtem toho, kdo zprávu čte, takže ukáže jen to, co mu dovolují tabulky akcí a skupin. Co vidět nesmí, má místo náhledu větu, že není k dispozici.
- **Na novou zprávu upozorní jen počet nepřečtených** u vstupu do zpráv. Zvoneček ani e-mail se nepošlou, takže zpráva nikdy neopustí aplikaci.
- **Superadmin zprávy nevidí**, ani v administraci, ani v záznamu zásahů. Nevhodné chování se hlásí nahlášením uživatele; nahlášení konkrétní zprávy (pak „jen na report“) je navazující práce.
- **Smazání účtu** smaže jeho konverzace celé, i zprávy druhé strany ([ADR-0036](../adr/adr-0036.md)). Export dat obsahuje jen zprávy, které jsem napsal, a moje reakce, bez jména adresáta.
- Testy proti API ke každému ❌ ve sloupcích uživatelů jsou v `apps/backend/src/visibility-matrix/direct-messages.http.spec.ts`. Sloupec Superadmin tam není: správce se přihlašuje zvlášť ([ADR-0010](../adr/adr-0010.md)), endpointy zpráv berou jen session uživatele a administrace žádný endpoint ke zprávám nemá.

## Najdi parťáka

Karta člověka v balíčku Najdi parťáka ([#302][302], [ADR-0044](../adr/adr-0044.md)). V balíčku je jen ten, kdo funkci sám zapnul, a vidí ho jen hledající, který ji má také zapnutou, sdílí s ním aspoň jednu aktivitu a má ho v okruhu svého dojezdu.

- **Hledající:** přihlášený se zapnutým Najdi parťáka.
- **Ostatní:** kdokoli jiný, i přítel; balíček ani karta pro něj neexistují.

| Pole                                                           | Hledající       | Ostatní | Superadmin | Zablokovaný | Zdroj                                       |
| -------------------------------------------------------------- | --------------- | ------- | ---------- | ----------- | ------------------------------------------- |
| Přezdívka, fotka, obrázek v záhlaví, bio                       | ✅              | ❌      | ❌         | ❌          | [#302][302], [ADR-0044](../adr/adr-0044.md) |
| Společné aktivity a jeho úroveň v nich                         | ✅              | ❌      | ❌         | ❌          | [#302][302], [ADR-0044](../adr/adr-0044.md) |
| Vzdálenost v pásmu: do 5, 5–15, 15–30, přes 30 km              | ✅              | ❌      | ❌         | ❌          | [#302][302], [ADR-0044](../adr/adr-0044.md) |
| Společné aktivní skupiny                                       | ✅              | ❌      | ❌         | ❌          | [#302][302], [ADR-0044](../adr/adr-0044.md) |
| Pohlaví                                                        | když ho ukazuje | ❌      | ❌         | ❌          | [#302][302], [ADR-0044](../adr/adr-0044.md) |
| Moje „Chci hrát spolu“ a „Přeskočit“, kolik mi jich dnes zbývá | jen své         | ❌      | ❌         | ❌          | [#302][302], [ADR-0044](../adr/adr-0044.md) |
| Komu se líbím                                                  | ❌              | ❌      | ❌         | ❌          | [#302][302], [ADR-0044](../adr/adr-0044.md) |

- **Nikdy na kartě:** věk, rok narození, adresa, přesná poloha ani přesná vzdálenost. Pásmo vzdálenosti počítá server z domovských adres obou a posílá jen pásmo. Uvnitř pásma se karty neřadí podle přesných km, takže ani pořadí neprozradí víc.
- **Ani počet akcí:** historii akcí vidí jen přátelé, kterým to dotyčný povolil (tabulka Profil uživatele), a počet by ji prozradil i hledajícímu. Proto na kartě není.
- **Pohlaví** je na kartě jen u toho, kdo zapnul „Zobrazit ostatním, zda jsem muž, nebo žena“. Filtrovat podle pohlaví smí jen ten, kdo své pohlaví ukazuje, a filtr najde jen lidi, kteří ho ukazují také. Jinde v aplikaci pohlaví dál nevidí nikdo.
- **Odpovědi jsou tiché:** nikdo nepozná, že ho někdo přeskočil nebo že se mu líbí. Teprve když oba zvolí „Chci hrát spolu“, stanou se přáteli a oba dostanou upozornění v aplikaci se jménem toho druhého (bez e-mailu). Od té chvíle platí řádky pro přítele v tabulce Profil uživatele.
- **Zablokovaní** jedním či druhým směrem se v balíčku nepotkají. Koho jsem nahlásil, už mi balíček neukáže.

## Skupina

- **Člen:** role `MEMBER`.
- **Admin skupiny:** role `ADMIN` a `OWNER`.
- **Superadmin** a **Zablokovaný** (koho vlastník skupiny zablokoval): viz výše.

| Pole                                                                                                                                                                                                                                  | Návštěvník, přihlášený, žadatel | Člen        | Admin skupiny | Superadmin  | Zablokovaný | Zdroj                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | ----------- | ------------- | ----------- | ----------- | --------------------------------------- |
| Název, popis, aktivita, lokalita, obvyklý termín, počet členů                                                                                                                                                                         | ✅                              | ✅          | ✅            | ✅          | ❌          | [#9][9], [#95][95]                      |
| Že soukromá skupina existuje: název, popis, aktivita, lokalita                                                                                                                                                                        | ✅                              | ✅          | ✅            | ✅          | ❌          | [#93][93], [PO][po]                     |
| Otevřená veřejná skupina: nadcházející veřejné akce                                                                                                                                                                                   | ✅                              | ✅          | ✅            | ✅          | ❌          | [#9][9], [#47][47]                      |
| Skupina na schválení: výpis akcí na stránce skupiny (nadcházející i minulé) jen jako počet, rozmazaně                                                                                                                                 | ✅                              | ✅ (celé)   | ✅ (celé)     | ✅ (celé)   | ❌          | [#223][223], ADR-0028                   |
| Soukromá skupina: akce, členové, dění                                                                                                                                                                                                 | ❌                              | ✅          | ✅            | ✅          | ❌          | [#93][93], [PO][po]                     |
| Akce jen pro skupinu                                                                                                                                                                                                                  | ❌                              | ✅          | ✅            | ✅          | ❌          | [#47][47]                               |
| Otevřená skupina: minulé veřejné akce                                                                                                                                                                                                 | ✅                              | ✅          | ✅            | ✅          | ❌          | [#47][47], [#223][223]                  |
| Minulé akce jen pro skupinu                                                                                                                                                                                                           | ❌ (jen počet, rozmazaně)       | ✅          | ✅            | ✅          | ❌          | [#47][47], [#223][223]                  |
| Že je skupina aktivní (veřejná akce nadcházející nebo do 60 dní zpátky)                                                                                                                                                               | ✅                              | ✅          | ✅            | ✅          | ❌          | [#223][223]                             |
| Způsob přijímání (otevřená, na schválení), dny setkání, poloha místa setkání                                                                                                                                                          | ✅                              | ✅          | ✅            | ✅          | ❌          | [#223][223], ADR-0028                   |
| Příští veřejná akce skupiny na její kartě (název, čas, volná místa; i u skupiny na schválení, protože je veřejná a je v seznamu akcí vidět všem; bez akcí těch, kdo diváka zablokovali), počet odehraných akcí a průměr hráčů na akci | ✅                              | ✅          | ✅            | ✅          | ❌          | [#223][223]                             |
| Seznam členů: jméno, fotka, role (kdo je vlastník a kdo správce), datum vstupu                                                                                                                                                        | ❌                              | ✅          | ✅            | ✅          | ❌          | [#9][9], [#47][47], [#94][94], [PO][po] |
| U každého člena stav přátelství se mnou                                                                                                                                                                                               | ❌                              | jen se mnou | jen se mnou   | jen se mnou | ❌          | [#225][225]                             |
| Počet čekajících žádostí                                                                                                                                                                                                              | ❌                              | ❌          | ✅            | ✅          | ❌          | [#48][48], [PO][po]                     |
| Jména žadatelů a jejich zprávy                                                                                                                                                                                                        | ❌                              | ❌          | ✅            | ✅          | ❌          | [#48][48], [PO][po]                     |
| Zabanovaní členové a důvod                                                                                                                                                                                                            | ❌                              | ❌          | ✅            | ✅          | ❌          | [#181][181], [PO][po]                   |

**Členové vedou na svůj profil** ([#225][225]). U každého člena kromě sebe vidí člen stav přátelství s ním, jen ze své strany („Přítel“, „Žádost odeslána“, „Chce se spřátelit“), a komu nic z toho neplatí, tomu může rovnou poslat žádost o přátelství. Cizí přátelství mezi dvěma jinými členy nevidí nikdo.

**Soukromá skupina je dohledatelná, ale zavřená.** Skupina, kterou nejde najít, nemůže shánět lidi, a to je důvod, proč produkt existuje. Vidět má jít, že existuje a čemu se věnuje; co se v ní děje, ne.

**Akce jen pro skupinu vidí i ten, kdo na ní má místo** ([#47][47]). Kdo má schválenou účast, je náhradník nebo má čekající žádost, vidí akci dál, i když ze skupiny odejde nebo je odebrán. Jinak by se z akce nemohl odhlásit a zmizela by mu z přehledu. Pro všechny ostatní mimo skupinu akce neexistuje: není ve výpisu skupiny a na odkaz vrací „nenalezeno“.

### Pozvánka do skupiny

Osobní pozvánka od admina skupiny ([#296][296], [ADR-0048](../adr/adr-0048.md)).

- **Pozvaný:** účet s adresou, na kterou pozvánka přišla, i když vznikne až po odeslání pozvánky.
- **Ostatní:** všichni ostatní, také držitel přeposlaného odkazu.

| Pole                               | Ostatní | Pozvaný                                   | Admin skupiny                                              | Superadmin | Zdroj       |
| ---------------------------------- | ------- | ----------------------------------------- | ---------------------------------------------------------- | ---------- | ----------- |
| E-mail pozvaného                   | ❌      | ✅ (svůj)                                 | jen adresu, kterou sám zadal; u vybraného z vyhledávání ne | ❌         | [#296][296] |
| Kdo pozval (jméno) a název skupiny | ❌      | ✅ ve zvonečku a za odkazem, ne v e-mailu | ✅                                                         | ❌         | [#296][296] |
| Že pozvánka čeká a do kdy platí    | ❌      | ✅                                        | ❌ (přehled pozvánek je samostatná story)                  | ❌         | [#296][296] |
| Zvací odkaz (token)                | ❌      | ✅ jen v e-mailu                          | ❌                                                         | ❌         | [#296][296] |

**Odmítnutí pozvánky se nikomu neoznamuje.** Pozvaný může pozvánku tiše odmítnout, stejně jako žádost o přátelství.

**Blokace se neprozradí.** Pozvat nejde člověka, se kterým je admin v blokaci, ať zablokoval kdokoli koho. Admin dostane obecné „Tohoto člověka nelze pozvat“ a nedozví se směr ani to, že jde o blokaci.

**Ručně zadaná adresa neprozradí, že má účet.** Na adresu člena nebo blokovaného odpoví server stejně jako na jakoukoli jinou („pozvánka odeslána“) a nepošle nic. Chybu „je členem“ nebo „nelze pozvat“ dostane admin jen u člověka vybraného z vyhledávání, kterého už zná.

## Nahlášení

Uživatel nahlásí akci nebo jiného uživatele a správce nahlášení vyřizuje ve frontě ([#64][64], [#73][73], [#240][240], [ADR-0023](../adr/adr-0023.md)). Nahlášení uživatele je zároveň žádost o blokaci dvojice.

- **Nahlášený:** uživatel, na kterého nahlášení míří, nebo organizátor nahlášené akce (hlavní i spoluorganizátoři).
- **Ostatní:** všichni kromě nahlašujícího a superadmina, včetně účastníků nahlášené akce.
- **Nahlašující:** kdo nahlášení podal.

| Pole                                                       | Ostatní | Nahlášený | Nahlašující      | Superadmin | Zdroj                                       |
| ---------------------------------------------------------- | ------- | --------- | ---------------- | ---------- | ------------------------------------------- |
| Že nahlášení existuje                                      | ❌      | ❌        | ✅               | ✅         | [#64][64], [#240][240]                      |
| Kdo nahlásil                                               | ❌      | ❌        | ✅               | ✅         | [#73][73], [ADR-0023](../adr/adr-0023.md)   |
| Kategorie a text nahlášení                                 | ❌      | ❌        | ✅               | ✅         | [#64][64], [#240][240]                      |
| Stav, odpovědný správce, poznámka k řešení, historie kroků | ❌      | ❌        | ❌               | ✅         | [#73][73], [ADR-0023](../adr/adr-0023.md)   |
| Že bylo nahlášení vyřízeno                                 | ❌      | ❌        | jen bez výsledku | ✅         | [#64][64], [ADR-0023](../adr/adr-0023.md)   |
| Výsledek: zásah (skrytí akce, blokace dvojice) nebo žádný  | ❌      | ❌        | ❌               | ✅         | [#239][239], [ADR-0022](../adr/adr-0022.md) |

- **Nahlášený se o nahlášení nedozví**, ani z odpovědi API, ani z počtu. Dozví se jen o zásahu, a to tak, jak ho popisuje ADR-0022: organizátor skryté akce dostane upozornění s důvodem, blokaci dvojice nepozná nikdo z ní.
- **Nahlašující vidí jen to, co sám poslal**: potvrzení o přijetí a hlášku, že už má na tentýž cíl nahlášení otevřené. Seznam svých nahlášení v aplikaci nemá.
- **Upozornění o vyřízení** dostane nahlašující jednou, do zvonečku i e-mailem. Nenese cíl, kategorii, výsledek ani poznámku správce, aby neprozradilo blokaci dvojice ani to, co správce udělal.
- **Nahlásit jde jen to, co nahlašující vidí.** Akce nebo profil, které pro něj neexistují, vrací při nahlášení 404 jako v detailu.

## Záznam zásahů správců

Každý zásah správce se zapisuje do audit logu: kdo, kdy a co změnil ([#70][70], [ADR-0010](../adr/adr-0010.md)). Zapisuje se skrytí a obnovení akce, blokace dvojice a její zrušení, kroky nahlášení a správa správců (pozvání, nová pozvánka, odebrání a vrácení přístupu, zrušení dvoufázového ověření). Uživatelé ani návštěvníci do něj nevidí.

| Pole                                                      | Kdokoli v aplikaci | Superadmin | Zdroj                                     |
| --------------------------------------------------------- | ------------------ | ---------- | ----------------------------------------- |
| Že zásah proběhl, kdo ho udělal a kdy                     | ❌                 | ✅         | [#70][70], [ADR-0010](../adr/adr-0010.md) |
| Čeho se týká (akce, uživatel, nahlášení, správce) a popis | ❌                 | ✅         | [#70][70], [ADR-0022](../adr/adr-0022.md) |

- **Superadmin vidí celý záznam, i zásahy kolegů.** Role správce je jedna (ADR-0010), proto žádné „jen své“.
- **Popis** je důvod, který správce zadal (skrytí akce, blokace dvojice, poznámka k vyřešení), nebo jméno toho, koho se zásah týká (správce, komu bylo nahlášení předáno). Zůstává i po smazání uživatele ([ADR-0036](../adr/adr-0036.md)).
- **Kdo koho odebral** zůstává v záznamu i po vrácení přístupu, kdy se u správce `deactivatedBy` vyprázdní.

[po]: review-2026-11-05.md
[6]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/6
[7]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/7
[2]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/2
[8]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/8
[9]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/9
[12]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/12
[13]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/13
[16]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/16
[18]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/18
[19]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/19
[23]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/23
[24]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/24
[31]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/31
[32]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/32
[34]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/34
[35]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/35
[37]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/37
[38]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/38
[41]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/41
[42]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/42
[36]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/36
[43]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/43
[44]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/44
[234]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/234
[235]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/235
[236]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/236
[45]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/45
[47]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/47
[48]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/48
[52]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/52
[53]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/53
[56]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/56
[57]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/57
[58]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/58
[61]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/61
[64]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/64
[65]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/65
[67]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/67
[70]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/70
[71]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/71
[72]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/72
[73]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/73
[90]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/90
[93]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/93
[94]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/94
[95]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/95
[152]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/152
[153]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/153
[181]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/181
[225]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/225
[306]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/306
[228]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/228
[226]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/226
[227]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/227
[239]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/239
[231]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/231
[232]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/232
[223]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/223
[269]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/269
[261]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/261
[240]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/240
[174]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/174
[233]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/233
[212]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/212
[262]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/262
[218]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/218
[215]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/215
[297]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/297
[300]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/300
[296]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/296
[301]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/301
[303]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/303
[319]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/319
[305]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/305
[318]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/318
[320]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/320
[307]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/307
[298]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/298
[299]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/299
[334]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/334
[302]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/302
[309]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/309
[329]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/329
[367]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/367
[387]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/387
[409]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/409
[410]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/410
[439]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/439
[472]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/472
[412]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/412
[452]: https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/452
