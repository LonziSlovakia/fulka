# Ultra review 20. 11. 2026 – nálezy (lokálne, necommitované)

Cloudové review na vetve `refactor` (PR #2 A dáta a logika, #3 B verejný web, #4 C admin).
Do PR sa komentáre **neuložili** (GitHub odmietol: pripojený účet nemôže komentovať), preto sú tu.
Stav: nič z toho ešte nie je opravené. Opravy pôjdu na `refactor`, do `main` až po schválení Lonzim.

## PR #2 – dáta a logika

| # | Súbor | Závažnosť | Nález | Oprava |
|---|---|---|---|---|
| A1 | `upece.js:16-19` | stredná | `decode` volá `String.fromCodePoint` aj pre číselnú entitu nad 0x10FFFF (napr. `&#99999999;`) → RangeError, spadne celý `render()`, cache `fulka-upece-v1` to zopakuje pri každej návšteve | dekódovať iba 0–0x10FFFF, inak nechať pôvodný text (+ test) |
| A2 | `logic.js:227-235`, `rowOf` 367-370 | stredná (**najdôležitejšie**) | tímy automaticky nasadeného SF/B3/F sa neukladajú, `playoff()` ich počíta z aktuálnej tabuľky → zmena `tableOrder`/`pointsWin` (globálne pre všetky sezóny), oprava výsledku základnej časti alebo nový zápas spätne zmení, kto hral odohrané semifinále, finále aj šampióna | odohrané SF zamraziť (uložiť tímy pri uložení SF alebo brať tímy z uloženého riadku, keď je zápas `done`) – rozhodnúť s Lonzim |
| A3 | `db.js:115-117`, `admin.js` `writeMatch` | stredná | počet starých gólov `had` sa berie z dát v admine, nie z DB → pri starých dátach (2 zariadenia) ostanú v DB góly navyše, alebo `remove` nič nezmaže a ohlási falošné „Tento účet nemá právo zapisovať“ | mazať `seq > počet` vždy (bez ohľadu na `had`), prázdny výsledok mazania nebrať ako chybu práv |
| A4 | `db.js:36-47` | stredná (o roky) | `load()` číta každú tabuľku jedným GET bez stránkovania; Supabase vráti max. 1000 riadkov → pri > 1000 góloch sa ticho stratia | čítať po stránkach (limit/offset alebo `Range`) kým nepríde kratšia stránka |
| A5 | `db.js:85-95` | drobnosť | dva taby admina dlhšie ako hodinu: obnova tokenu z jedného tabu zneplatní druhý, `forget()` zmaže spoločné prihlásenie | pred obnovou načítať novšiu reláciu z `localStorage` |
| A6 | `supabase/3-zalohy.sql:106-108` | drobnosť | poistka „záloha bez sezón“ nezachytí chýbajúci kľúč `seasons` (NULL) → obnova by vyprázdnila tabuľky (UI to blokuje, iba priame volanie RPC) | `coalesce(jsonb_typeof(...), '') <> 'array'` – nový SQL skript, spustí Lonzi |

## PR #3 – verejný web

| # | Súbor | Závažnosť | Nález | Oprava |
|---|---|---|---|---|
| B1 | `render.js:353` | drobnosť | `pointsWin`/`pointsDraw` z nastavení idú do HTML bez `esc()` | `esc()` alebo previesť na čísla v `settingsOf` |
| B2 | `board-view.js:29`, `board.css:30` | drobnosť | trieda `lose` koliduje so `styles.css` `.lose { opacity: 0.4 }` → porazený tím na projektore príliš tmavý | premenovať na `sb-lose` (ako `sb-goal`) |
| B3 | `board-view.js:58-61` | drobnosť | prekreslenie do 3,6 s po góle reštartuje animáciu gólu, potom ju odreže | zachovať uzly alebo záporný `animation-delay` od času gólu |
| B4 | `board-view.js:53` | výkon | `B.view` 3× za tik (každých 100 ms) | vypočítať raz a zdieľať |
| B5 | `render.js:58` | výkon | súpiska sezóny sa filtruje dvakrát | jedna premenná |

## PR #4 – admin

| # | Súbor | Závažnosť | Nález | Oprava |
|---|---|---|---|---|
| C1 | `board-admin.js:285-289`, `admin.js:178` | stredná (**najdôležitejšie v admine**) | okno „Ukončiť zápas?“ má fokus na „Ukončiť a uložiť“ a medzerník (štart/pauza tabule) ho potvrdí → rozohraný zápas sa uloží ako odohraný s polovičným skóre, späť sa nedá | fokus na „Zrušiť“ (`danger`) a/alebo `ask()` zje medzerník/Enter |
| C2 | `admin.js:114-126` `run()` | stredná | znovunačítanie po zápise je v tom istom `try` ako zápis → keď zápis prejde a načítanie spadne, hlási „skús znova“; opakovaný návrat k zálohe prepíše jedinú poistku, tabuľa ostane „neuložená“ | načítanie v samostatnom `try` („uložené, ale nepodarilo sa obnoviť dáta“), `after` sa spustí |
| C3 | `admin.js:229-232` `writeMatch` | stredná | to isté ako A3: mazanie gólov podľa `had` zo starých dát → góly navyše v DB alebo falošné „nemá právo“ | vždy zmazať `seq > počet` s `maybe=true` |
| C4 | `board-admin.js:252` | drobnosť | „Zrušiť tabuľu“ pri bežiacom čase bez gólu a trestu sa nepýta → stratí sa odohraný čas | „začaté“ aj podľa bežiaceho/ubehnutého času a trestov |
| C5 | `admin.js:426` | drobnosť | formulár nového tímu vo „Všetky tímy“ píše „Tím sa pridá do sezóny …“, hoci sa nepridá | text podľa `S.teamScope` |
| C6 | `admin.css:6-8, 19, 60` | drobnosť | triedy bez predpony `a-` (`.lbl`, `.muted`, `.small`, `.blank`, `.sq`) – môžu sa biť so `styles.css`/`board.css` | predpona `a-` alebo pod `.adm` |
| C7 | `board-admin.js:11-17` | upratanie | kópia `esc`, `STAGE`, `pressed` z `admin.js` (`A.esc` z `boardApi` sa nepoužíva) | použiť `A.esc` a poslať `STAGE`/`pressed` cez API |
| C8 | `admin.js:245` | upratanie | pravidlo „tímy uložené v zápase“ napísané dvakrát (`teamsFor` aj `draftFromBoard`) | jedna funkcia `ownTeams(m, s)` |

## Poradie opráv (návrh)

1. **C1** (medzerník uloží rozohraný zápas) a **A2** (spätná zmena playoff – rozhodnúť s Lonzim ako).
2. **A3 + C3** (góly pri starých dátach), **C2** (`run()`), **A1** (pád webu z upcba.sk).
3. Drobnosti A5, A6 (SQL – spustí Lonzi), B1–B3, C4–C6.
4. Upratanie a výkon: A4 (stránkovanie, kým je čas), B4, B5, C7, C8.
5. **Refaktor celého kódu (D1–D8 nižšie)** – až po opravách 1–4, po malých krokoch.

## Refaktor kódu (Lonzi 29. 11. 2026)

Lonzi chce celý kód zlepšiť: zbaviť sa duplikátov, spraviť ho logickejší, čitateľnejší a modulárny, s popisnými názvami.
**Na webe sa nič viditeľné nemení.** Stav nižšie je z `main` k 29. 11. (`main` je odvtedy ~35 commitov pred `refactor` – pred refaktorom zlúčiť `main` do `refactor`, alebo začať novú vetvu z `main`; čísla riadkov hore sú staré).

| # | Čo | Teraz | Návrh |
|---|---|---|---|
| D1 | `esc()` (ochrana textu pred HTML) | definovaná 5× (`render.js`, `admin.js`, `hra/hra.js`, `board-view.js`, `board-admin.js`) | jeden spoločný súbor pre web, hru, admin aj tabuľu (napr. `photos.js` rozšíriť na `ui.js`: `esc`, `vars`, `ghost`, `ld`); zahŕňa aj C7 |
| D2 | tlačidlo ＋/− rozbaliť | `moreRow` (hráči) a `upMore` (program UPeCe) sú skoro rovnaké, aj delenie zoznamu („−“ na mieste ＋ aj na konci: `playerList`, `upCalendar`) | jedna funkcia (napr. `expandToggle(act, open, texty)` + `withToggle(rows, cut, open)`) |
| D3 | zoznamy | každá sekcia skladá riadky po svojom: `playerRows`, `upRow`, súpiska v `teams`, tabuľka tímov | spoločné stavebné kúsky (riadok avatar + meno + tím, hlavička zoznamu), jednotné triedy |
| D4 | farby natvrdo | ~270 hex farieb v CSS/JS mimo `:root`, `#333333` 23× (hlavne `admin.css`), veľa rôznych odtieňov sivej | premenné v `:root` (pár sivých: rámik, text 2/3, pozadie karty), farby tried kariet a tímov na jednom mieste |
| D5 | veľké súbory | `admin.js` 1544 riadkov, `render.js` 884 | rozdeliť podľa sekcií (admin: zápasy, sezóny, tímy, zálohy, nastavenia; web: hlavička, banner, tabuľka, hráči, playoff, archív, UPeCe, päta) – bez buildu = viac `<script>` alebo jeden spoločný objekt |
| D6 | názvy | jednopísmenové a skratky: `c`, `v`, `S`, `T`, `P`, `t`, `x`, `k`, moduly `L`, `U`, `C`, `B` | popisné (`ctx`, `seasonView`, `teamsById`, `playersById`, `team`, `row`…); skratky modulov aspoň vysvetliť v hlavičke súboru |
| D7 | spoločné časti webu a hry | hlavička s logom (veniec), päta, tlačidlo „hore“ sú v `render.js` aj `hra/hra.js` zvlášť | spoločné funkcie |
| D8 | komentáre a štruktúra | rôzne hustá dokumentácia, niektoré dlhé funkcie (napr. `program` v `upece.js`) | malé funkcie, ktoré sa dajú skladať; krátka hlavička každého súboru (čo robí, odkiaľ sa volá) |

Postup: po malých krokoch, každý krok samostatný commit; pred a po kroku `node --test tests/*.test.js` a screenshoty `tools/shot.js` (desktop 1440 aj mobil 390, web, `?edit`, hra, tabuľa) – musia vyzerať rovnako.
