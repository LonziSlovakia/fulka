# FULka web – pravidlá a živý stav projektu

Všeobecné pravidlá o Lonzim sú v `~/.claude/CLAUDE.md`. Tu je iba to, čo platí pre FULka.
**Tento súbor udržiavaj živý:** po každej zmene, ktorá mení správanie alebo dohodu, ho uprav v tom istom commite.
Neplatné veci zmaž, históriu nedumpuj. (Pôvodné zadanie `HANDOFF.md` je zmazané 20. 11. 2026 – všetko podstatné je tu a v kóde.)
Stav k 4. 12. 2026.

## Pravidlá projektu

- Statická stránka: HTML/CSS/JS, **bez buildu, frameworku a servera**, bez `supabase-js` (iba `fetch`). **Iba relatívne cesty** (web beží na `ful.upcba.sk/`, lokálne v `/fulka/`).
- Kód v malých samostatných funkciách. Výpočty patria do `logic.js` (čisté funkcie + testy), vykresľovanie do `render.js` / `admin.js`.
- Fotky a dáta patria do Supabase (bucket a tabuľky `fulka`), nie do repozitára.
- SQL skripty (`supabase/N-nazov.sql`) iba pripravíš; Lonzi ich spustí v Supabase → SQL Editor. Povedz mu aj, ako to overiť.
- **Keď sa zmení JS alebo CSS: `bash tools/verzia.sh`** (dá `?v=<čas>` do `index.html`, `tabula.html`, `hra/index.html` a `api/index.html`, aj pre `hra/cards.js`; admin a tabuľu `render.js` načíta s rovnakou verziou).
  Dôvod: Cloudflare na `ful.upcba.sk` necháva prehliadač pamätať si JS/CSS 4 hodiny (HTML iba 10 min) – bez novej verzie Lonzi vidí starý admin.
- Pred commitom: `node --test tests/*.test.js`; vizuálne zmeny over cez `tools/shot.js` (desktop 1440 aj mobil 390).
- **Commit + push na `main` hneď po otestovaní je OK** (Lonzi to tak chce) a potom over nasadenie (nižšie).
- Keď sa zmení niečo v spoločnej Supabase (`lonzi-weby`), uprav aj `~/projects/laura/mapalasky/supabase/PREHLAD-PRE-DALSIE-WEBY.md`.
- Publishable key a URL v `config.js` sú verejné a do kódu patria; tajné kľúče nikdy.

## Čo beží

- Web: **https://ful.upcba.sk/** (vlastná doména od 20. 11. 2026, súbor `CNAME`; stará https://lonzislovakia.github.io/fulka/ presmeruje) · admin: `…/?edit` (prihlásenie e-mail + heslo; admini sú dvaja, oba účty sú Lonziho: hlavný a sekundárny „Jozef“, pridaný ručne cez Add user + `public.admins`; registrácia je vypnutá).
- Repozitár `LonziSlovakia/fulka` (verejný), u Lonziho `~/projects/fulka`, vetva `main` = to, čo je na webe.
- Dáta, fotky, prihlásenie: Supabase projekt `lonzi-weby` (spoločný s `laura`), tabuľky `fulka_*`, bucket `fulka`.
  Zápis povoľuje RLS cez `public.is_admin('fulka')`. Budík proti uspaniu databázy beží v repozitári `laura`.
- Spustené SQL: `supabase/1-fulka.sql` (tabuľky, pravidlá, štartovacie dáta), `supabase/2-loga-webp.sql` (logá víťazov vo WebP),
  `supabase/3-zalohy.sql` (ručné zálohy + poistka; spustené a Lonzim otestované 3. 11. 2026), `supabase/4-terminy-sezony.sql` (termíny sezóny; spustené 19. 11. 2026),
  `supabase/5-roly-vlastnik.sql` (roly, zálohy iba vlastník; spustené a Lonzim overené 26. 11. 2026 – vlastník = jeho hlavný účet).
  Tím Kuchynka Ants si Lonzi vytvoril sám v admine (SQL na to **nechcel**); logá sú v `assets/logos/ants.webp` a `assets/anim/ants.webp`.
- Zdrojové grafiky mimo repozitára (fotky kapitánov, plagáty, logá vo všetkých veľkostiach, videá, AI návrhy, demo Ants) sú u Lonziho vo Windows v `C:\Users\lonzi\Downloads\UPeCe\FULka`
  (WSL `/mnt/c/Users/lonzi/Downloads/UPeCe/FULka`, upratané 29. 11. 2026 z `Downloads\liga`; nič na ne neodkazuje, web ich nepotrebuje).
- Sezóny: Zimná 2026 `z26` (pilotná, skončená), Letná 2027 `l27` (pripravujeme). Tímy Veľká sála Giants, Libresso Brewers, Recepcia Rangers, Kaplnka Saints.

## Súbory

| Súbor | Čo robí |
|---|---|
| `index.html` | kostra; načíta (s `defer`) `config.js`, `db.js`, `photos.js`, `logic.js`, `hra/cards.js` (pásik Hráč dňa), `upece.js`, `render.js`; v hlavičke canonical + Open Graph (`assets/og.png`), v `#app` skrytý (`.sr`) statický popis ligy pre vyhľadávače (render ho prepíše) |
| `config.js` | URL + publishable key (verejné) |
| `db.js` | fetch klient: načítanie všetkých 8 tabuliek (sezóny `select=*`, aby fungovalo pred aj po pridaní stĺpcov) + cache v `localStorage` (`fulka-data-v1`), prihlásenie s obnovou tokenu (`fulka-session-v1`), `upsert(kind, rows, key)`, `remove(kind, where, maybe)` (where aj `{ seq: { gt: 3 } }`), `upload`, `photoUrl`, zálohy `backups/backupData/backup/restore/restoreFile` |
| `photos.js` | fotky počas načítania (web aj hra): `Photos.ld(src)` = trieda `ld` (+ `ok`, keď už bola načítaná), `Photos.ghost(style, skeleton)` = silueta; zachytí load/error na celom dokumente; vzhľad `img.ld`, `.skel` v `styles.css` |
| `logic.js` | čisté výpočty (testované): skóre, tabuľka, bodovanie, playoff, dátumy v čase Bratislavy, draft zápasu ↔ riadok DB (`draftOf`/`rowOf`), `DEFAULTS` nastavení |
| `upece.js` | sekcia „Z UPeCe“: načítanie a čítanie týždenných oznamov, noviniek z upcba.sk a kalendára `data/upece-kalendar.json` (čisté funkcie + `load()` s cache `fulka-upece-v1`) |
| `data/upece-kalendar.json` | kalendár upcba.sk pre web – **robí ho GitHub Action** (`.github/workflows/kalendar.yml` + `tools/kalendar.js`), ručne nemeniť |
| `render.js` | verejný web; s `?edit` sa nevykresľuje a načíta `admin.js` + `admin.css` |
| `admin.js` / `admin.css` | admin podľa `design/Admin.dc.html`; triedy admina majú predponu `a-` (napr. `.a-mid`), aby sa nebili so `styles.css` |
| `board.js` | výsledková tabuľa, čisté funkcie (testované): stav → nový stav (čas z časovej značky, tresty, góly, koniec) + uloženie do `localStorage` (`fulka-board-v1`) |
| `board-view.js` / `board.css` | vykreslenie tabule (plátno 16:9 v jednotkách kontajnera, premenná `--f` = veľkosť); používa ho `tabula.html` aj náhľad v admine |
| `board-admin.js` | admin → záložka „Tabuľa“ (ovládanie); načíta ho `render.js` s `?edit` pred `admin.js` |
| `tabula.html` | druhá obrazovka (bez prihlásenia a bez databázy, číta iba `localStorage`; `F` / dvojklik = celá obrazovka) |
| `styles.css` | vzhľad webu, tokeny ako CSS premenné, tímové farby cez `--c --d --ink`, layout cez container queries |
| `hra/` | **Hra** `ful.upcba.sk/hra/` (v menu webu „Hráč dňa“): `index.html`, `cards.js` (čisté funkcie kariet, testované), `hra.js` (vykreslenie, balík, modlitby), `hra.css` |
| `api/` | **Verejné API** `ful.upcba.sk/api/` (3. 12. 2026): `index.html`, `api.js` (návod, filtre, pri každej tabuľke stĺpce naživo + „Vyskúšať“), `api.css`, `tables.js` (popis tabuliek a stĺpcov + čisté funkcie, testované), `openapi.json` (robí ho `node tools/openapi.js`, ručne nemeniť) |
| `tests/*.test.js` | `node --test tests/*.test.js` (119 testov: `logic` 55, `upece` 14, `board` 25, `hra` 19, `api` 4, `sitemap` 2; `node --test tests/` na Node 22 nejde) |
| `tools/` | lokálne testovanie v prehliadači (nižšie) |
| `design/` | pôvodné návrhy webu a admina (predloha) |
| `assets/logos` | SVG logá tímov, FUL, `upece.png`, `supabase.svg`, `ufl.svg` + `ufl-lesk.svg` (logo UFL obkreslené pre tajnú kartu, lesk = maska lesklých častí), `verbisti.svg` (zlaté logo verbistov pre tajnú kartu), `veniec.svg` (veniec za celú kolekciu) · `assets/anim` animované logá (WebP, bezstratovo z GIF) · `assets/gif` pôvodné GIF (zdroj pre `tools/webp-smooth.py`) |
| `demo/` | dočasné ukážky (teraz žiadne), na webe iba cez priamu adresu; zmazať celé naraz |

## Nastavenia (`fulka_settings.data`, admin → Nastavenia)

`bannerCount` 1–4 · `pointsWin/Draw/Loss` 3/1/0 · `defaultTime` "21:15" (po sv. omši) · `photos` true/false ·
`layout` "wide"/"narrow" (Lonzi má úzke) · `tableOrder` (predvolene `h2hPoints, h2hDiff, diff, gf`) ·
`scorerOrder` (predvolene `goals`) · `scorerTies` "shared"/"alpha"/"team" (predvolene shared) ·
`upece` true/false (sekcia Z UPeCe) · `upeceHours` text pod názvom UPeCe · `upeceOffer` zoznam `{t, d}` pre „Viac než florbal“ ·
`gameOdds` "short"/"full"/"none" (hra: šance pri balíku, admin → Hra) ·
`peekViews` 0–99 (pásik Hráč dňa zmizne po N otvoreniach webu za deň; **0 = nezmizne nikdy, predvolené**; admin → Nastavenia) ·
`matchMinutes` 1–240, predvolené 8 (dĺžka zápasu iba pre Google = `endDate` v JSON-LD; admin → Nastavenia → „Dĺžka zápasu (pre Google)“, na webe sa nezobrazuje).

Prepnutie iba na pozretie, bez ukladania: `?fotky=ano|nie`, `?rozlozenie=uzke|siroke`, `?upece=ano|nie`; v hre `hra/?sance=kratko|popis|nie`.

## Rozhodnutia (dohodnuté s Lonzim)

- **Farby tímov ostávajú podľa návrhu**, nie odtiene z plagátov (raz som ich zle zmenil, Lonzi chcel pôvodné – „tie farby na webe by som nič nemenil“).
- **Písmo Saira** (OFL) je od 4. 12. 2026 **na našom webe** v `assets/saira/` (`@font-face` na začiatku `styles.css`, licencie `OFL-*.txt`), nie z Google Fonts – Google CSS blokovalo prvé vykreslenie (~0,8 s na mobile). Saira je premenlivá (1 súbor na 400–800), Extra Condensed súbor na hrúbku; latin + latin-ext (bez vietnamčiny). Preload iba `saira-latin` a `saira-ec-900-latin`.
  Platené PP Monument Extended Lonzi zrušil (20. 11. 2026) – kód je z webu preč; súbory v `assets/fonts/` sú iba lokálne a v gitignore, nikdy ich necommitovať.
- Banner: najbližšie neodohrané zápasy (počet `bannerCount`); zápas ostáva, kým ho admin neoznačí ako odohraný (bez časovej tolerancie).
  Bez presného termínu ukáže týždeň (`window_from–to`) a „termín sa doplní“. Playoff na banneri až keď sú tímy isté (`fixed`); sezóna bez zápasov
  základnej časti nemá „dohranú“ základnú časť (inak by sa SF nasadilo abecedne). Strelec ≠ asistent v tom istom góle (kontrola pri uložení).
- Tabuľka: body → kritériá z `tableOrder` (nastaviteľné poradie, lebo pilotná sezóna). Vzájomné zápasy sa rátajú iba medzi tímami,
  ktoré sú dovtedy úplne rovnaké. Úplná zhoda → poradie tímov (abecedne). Pod tabuľkou je poznámka vygenerovaná z poradia kritérií.
- Kanadské bodovanie: základná časť **aj playoff**; tím hráča = strana gólu (nie súpiska). Rovnaké čísla → **rovnaká priečka** (1, 2, 2, 4…),
  voliteľne abecedne alebo podľa tímu + abecedy; zobrazuje sa do 10. priečky (pri zhode aj viac riadkov). Na mobile sa skryje ikonka tímu, aby sa mená neorezávali.
  Posledný riadok tabuľky „＋ Všetci hráči sezóny (N)“ rozbalí všetkých zo súpisky sezóny aj s 0 bodmi (`L.scorers(…, Infinity, settings, roster)`),
  „−“ zbalí späť na top 10 (aj v archíve; pri zmene sezóny sa zbalí, nepamätá sa). Rozbalený zoznam má „−“ **dvakrát**: na mieste, kde bolo „＋“ (za top 10), aj na konci (`playerList`; Lonzi 29. 11., UX). To isté program UPeCe.
- Playoff: „podľa tabuľky“ (SF1 = 1.–4., SF2 = 2.–3., isté až po celej základnej časti) alebo „ručne“ (tímy SF v zápase). B3/F sa dopĺňajú z výsledkov SF.
- Presun zápasu: pôvodný termín = ten, **z ktorého sa presúva**; pri ďalšom presune voľba posledný/prvý; dá sa aj skryť.
  Lonzi je s tým spokojný („presne tak, ako to chcem mať“) – nemeniť.
- Rozloženie „úzke“: obsah max. 1000 px, kompaktné tabuľky, rozpis vycentrovaný, tímy 2×2. Mená a logá tímov v rozpise väčšie v oboch režimoch.
- **Načítavanie fotiek (Lonzi 29. 11., „vo vlaku“):** veľká fotka (kapitán v Tímoch, stupeň víťazov, pásik Hráč dňa, karta v hre) je neviditeľná, kým sa nenačíta, a dovtedy na jej mieste pulzuje silueta (`skel`, iba opacity);
  avatar v zoznamoch ukazuje najprv iniciály (statické, bez pulzovania) a fotka ich prekryje po načítaní. Pri chybe ostane silueta/iniciály. Už načítané fotky sa pri prekreslení ukážu hneď (bez bliknutia). Admin nemení. Ladenie `?debug=skeleton` je zmazané (29. 11., Lonzi: „nádhera“).
- Fotky: bucket `hraci/<player_id>/full|head|face.webp?v=<čas>`. Hromadné nahratie v Tímy podľa mien súborov `<player_id>_full|_head|_face`.
  Jedna fotka → výrez hlavy a avatar sa vyrobia samé. Fotky kapitánov sú nahraté. Ukazujú sa pri kapitánoch v Tímoch a v bodovaní.
- Nové tímy: logo do bucketu `timy/<id>/logo.*` (bucket berie iba PNG/JPG/WebP, nie SVG).
- Admin: zápas, sezóna a nastavenia sa ukladajú tlačidlom; súpiska hneď. Po uložení sa všetko znova načíta z DB. Mazanie (zápas, hráč, tím zo sezóny)
  potvrdí vlastný dialóg s rozmazaným pozadím. Poradie v Nastaveniach: banner → náhľad banneru → fotky → rozloženie → Z UPeCe → pásik Hráč dňa → dĺžka zápasu → kritériá → Uložiť dole.
- Časy v admine: rýchle voľby 19:00 / 20:15 / 21:00 / 21:15 a ±15 min.
- **Skončená sezóna** má na konci aj sekciu **Tímy** (súpisky s kapitánmi a fotkami ako prebiehajúca, `teams(c, hint)`), v menu „Tímy“ (Lonzi 25. 11.).
- **Sezóna v adrese:** `?sezona=z26` pri inej než predvolenej sezóne (predvolená = prebiehajúca, inak najnovšia → adresa bez parametra). Obnovenie a poslaný odkaz
  ostanú pri sezóne, Späť/Dopredu v prehliadači prepína sezóny (`history.pushState` + `popstate` v `render.js`). Vybraté pred `#kotvou` aj uloženým výberom (odkaz sa dá poslať).
- Admin → Tímy: v riadku sezón je navyše čip **„Všetky tímy (N)“** (`S.teamScope`; Lonzi ho chcel tam, nie v zozname). „Všetky tímy“ = všetky z DB aj s menami sezón; tím mimo upravovanej sezóny
  sa dá upraviť („Upraviť tím“) a tlačidlom „Pridať do sezóny …“ pridať (súpiska patrí k sezóne). Vyžiadal Lonzi 20. 11. 2026 – tím odobratý zo všetkých sezón sa inak nedal upraviť.
- Tlačidlo „hore“: plávajúce vpravo dole (biely štvorec so šípkou, zrezaný roh), ukáže sa po odscrollovaní o 400 px, iba na verejnom webe (nie v `?edit`).
  Je mimo `.page`, lebo `container-type` by inak bral `position: fixed` voči kontajneru.
- **Sekcia „Z UPeCe“** (nad pätou, podľa návrhu z Claude Design, ktorý Lonzi poslal iba ako screenshot): tri stĺpce podpora → kalendár → ponuka, na úzkej obrazovke pod sebou. Pri dvoch stĺpcoch je ponuka pod podporou (kalendár `grid-row: span 2`, nie medzera pod podporou; Lonzi 3. 12.).
  - Podpora: logo `assets/logos/upece-512.png` (z upcba.sk, čierne na bielom → na webe `invert` + `mix-blend-mode: screen`), „Zisti viac“ → upcba.sk.
  - Kalendár naživo z WordPress REST API upcba.sk (CORS povolený): posledné 2 príspevky kategórie **Oznamy (174)**, z tabuľky
    `td.day/.liturgy/.mass/.events` sa skladá program na **najbližších 20 dní** od dnes (`U.DAYS`): 10 riadkov a pod nimi „＋ Celý program na 20 dní (N)“ rozbalí všetky, „−“ zbalí (ako Všetci hráči; `state.upAll`; Lonzi 29. 11.), nadpis „Čo sa najbližšie deje v UPeCe“.
    Oznam na ďalší týždeň býva až ku koncu týždňa, preto sa **dni bez oznamu doplnia z kalendára upcba.sk** (26. 11. 2026, nižšie).
  - **Kalendár upcba.sk** (plugin All-in-One Event Calendar): iCal z odkazu „Odoberať → Pridať do iného kalendára“ nemá CORS (prehliadač ho čítať nesmie) a nie je vo WordPress REST API.
    Preto ho **GitHub Action `.github/workflows/kalendar.yml`** každé 3 hodiny (aj ručne: Actions → „Kalendár UPeCe“ → Run workflow) stiahne obyčajným `curl` (Cloudflare ho pustí),
    `tools/kalendar.js` ho prerobí na `data/upece-kalendar.json` (udalosti s pravidlami opakovania, nie rozpísané dni; vynechá skončené pred viac než týždňom a začínajúce neskôr ako o 25 dní (`AHEAD_DAYS` = 20 dní webu + 5 rezerva) → súbor sa mení so zmenou kalendára a keď udalosť vojde do okna)
    a ak sa zmenil, commitne ho (autor `github-actions[bot]`); push z Action spustí nasadenie webu sám (overené 27.–28. 11., riadok `gh api … pages/builds` zmazaný 29. 11.).
    iCal má ~11 kB a upcba.sk export ignoruje parametre od–do (filtruje sa iba kategória) → sťahuje sa celý, nevadí.
    Pozor: Action commituje do `main` → pred prácou `git pull`.
    Web (`upece.js` `calendarDays`, `occurrences`) rozpíše opakovania (týždenne, každý 2. týždeň, denne, mesačne, ročne; vynechané dni `x`, dni navyše `a` = RDATE) na 20 dní.
    **Presunutý výskyt série** (rovnaké UID + RECURRENCE-ID) rieši `tools/kalendar.js` (`applyChanges`): pôvodný deň pridá do `x` série, nový termín je samostatná udalosť (chýbajúci názov/miesto zo série);
    zrušené (`STATUS:CANCELLED`, výskyt aj celá udalosť) sa do JSON nedostanú. Cieľ (Lonzi 26. 11.): na webe iba skutočné omše podľa kalendára.
    Spojenie s oznamami (`program`): deň z oznamu má prednosť (liturgia, miesta, časy); z kalendára sa k nemu pridajú iba jednorazové akcie, a keď už v oznamu sú
    (aj ako skratka „OĽV“ = začiatočné písmená), zvýraznia sa a doplní sa čas, miesto a celý názov. Dni bez oznamu sú celé z kalendára: omše jedného dňa v jednom riadku,
    jednorazové akcie (bez opakovania) zvýraznené. Bez JSON (chyba) je program iba z oznamov. GitHub vypne plánované Actions po 60 dňoch bez commitu v repozitári → potom zapnúť v Actions.
    **Stav 26. 11.:** s predvoleným User-Agentom `curl` vracal Cloudflare na upcba.sk serverom GitHubu 403; kolega z web tímu upcba.sk ponúkol výnimku podľa hlavičky/User-Agenta,
    Action sa predstaví User-Agentom **`Fulka/0.1`** (dohodnutý s kolegom z web tímu, podľa neho je výnimka vo WAF; verejný, je v repozitári) → `schedule` je zapnutý.
    Plánované spúšťanie beží od resetu 26. 11. (disable/enable), ale **nepravidelne: ~2–3× denne namiesto 8×**, s oneskorením 15 min až hodiny (GitHub `schedule` je „best effort“, pri záťaži odkladá a vynecháva). Lonzimu to stačí. Overiť: `gh run list --workflow=kalendar.yml --event schedule`.
    Voliteľne tajná hlavička `X-FULka-Token` z GitHub Secret `UPECE_KALENDAR_TOKEN` (posiela sa iba keď je nastavený) – keby web tím chcel výnimku, ktorá sa nedá napodobniť.
    Keď príde HTTP 200, ale nie iCal (stalo sa raz 14. 12., ďalší beh prešiel), log vypíše hlavičky a začiatok odpovede; JSON ostane starý. Pri chybe log vypíše `cf-ray` a `cf-mitigated` (podľa nich web tím nájde požiadavku v Cloudflare → Security → Events). Nič iné neobchádzať.
    Alternatíva bez Action: **CORS hlavička** `Access-Control-Allow-Origin: https://ful.upcba.sk` na odkaz exportu → web by čítal kalendár priamo (parser presunúť z `tools/kalendar.js` do `upece.js`).
    Ručne z Lonziho počítača: **`bash tools/kalendar.sh`** (rovnaký User-Agent; stiahne, prerobí, ak sa zmenil → commit + push).
  - **Výnimočná akcia** (zvýraznená tyrkysovou) = má v tom týždni vlastný oznam s dátumom (`notice-title` „Názov D. M.“). Oznam s dátumom a časom,
    ktorý nie je v tabuľke, sa doplní ako riadok. „… do D. M.“ je uzávierka, nie akcia.
  - **Cache programu** `fulka-upece-v1` (`at` = čas stiahnutia): mladšia ako 15 min (`U.fresh`) → web nič nesťahuje (žiadny spam na upcba.sk pri obnovovaní), inak 3 požiadavky (oznamy, novinky, `upece-kalendar.json`).
    Program (top 10 aj celý) sa ráta iba pri nových dátach alebo novom dni (`upProgram` v `render.js`), nie pri každom `render()`.
  - **Obnova (3. 12.):** program a novinky sa znova stiahnu aj pri návrate na kartu prehliadača (`visibilitychange`, `pageshow`) a každú minútu sa kontroluje vek cache (`upRefresh` v `render.js`) – mobil otvorenú kartu ukazoval z pamäte a novinky ostávali staré celé dni. Po chybe ďalší pokus najskôr o 15 min.
  - Novinky: 2 posledné príspevky z **Aktuality (165)** bez Oznamov. Odkazy iba na `https://www.upcba.sk/…`, texty sa escapujú.
  - „Celý kalendár“ → upcba.sk/kalendar/ (curl dostane 403 od Cloudflare, prehliadač je OK) · „Všetko, čo ponúkame“ → upcba.sk/o-upece/.
  - Ponuka: zoznam z nastavení (`upeceOffer`) + **všetky tímy z databázy** (aj tie, ktoré ešte nie sú v žiadnej sezóne), s menom miesta (`venue`), poradie podľa mena.
  - Ak sa zmení šablóna oznamov na upcba.sk, program sa ukáže prázdny („ešte nie je zverejnený“) – oprava v `upece.js` + test.
- **Výsledková tabuľa** (admin → Tabuľa, súbory `board*.js`, `tabula.html`; vyžiadal Lonzi 17. 11. 2026, nasadené 17. 11. 2026):
  - Tok: vybrať neodohraný zápas (iba s oboma známymi tímami) → počet častí (1 / 2 polčasy / 3 tretiny / 4 štvrtiny) × minúty → jedna alebo dve obrazovky → ovládanie.
    Čas sa **odpočítava** (`3:42`, pod ním „2. tretina“; pri jednej časti bez názvu). Tresty (max. 2 aktívne na tím, minúty + sekundy, hráč zo súpisky) bežia iba kým beží čas a prechádzajú aj do ďalšej časti.
    Ovládanie: štart/pauza (aj medzerník), korekcia ±10 s / ±1 min, ďalšia časť, ＋ Gól → zoznam hráčov tímu (jedno kliknutie = zapísané; asistenciu možno doplniť v zozname gólov), zrušenie gólu/trestu.
  - Ďalšie dohody (17. 11.): **kontrast pre slabé projektory** – text na tímovej farbe je čierny/biely podľa kontrastu (`B.contrastInk`, nie `ink` z DB), čas biely na čiernej, tresty na čiernom štítku, panel drží farbu tímu bez tmavého prechodu pod skóre.
    **Výmena strán** (`flip`: mení iba stranu na obrazovke aj v ovládaní, góly ostávajú domáci/hostia). **Späť o časť** (vráti čas, kde sa skončilo), **Čas časti od začiatku** a **Vynulovať zápas** (s potvrdením; tímy, strany a veľkosť ostanú).
    **Posun času** ±10 s / ±1 min je predvolene iba hra, checkbox „Posunúť aj tresty“ posúva aj aktívne tresty.
    V zozname zápasov sú aj finále a zápas o 3. miesto bez určených tímov – tímy sa vyberú v nastavení tabule. Uložiť ich do DB nejde (dopĺňajú sa z výsledkov SF), preto „Ukončiť zápas“ ohlási chybu, kým SF nie sú v DB; tabuľa ostane, po zapísaní SF sa dá uložiť znova.
  - **Animácia gólu** (`board.js` `goalFx`, `board.css` `.sb-goal`): po góle (3,6 s) logo strany, ktorá dala gól, trikrát pulzuje so žiarou, hrá animované logo (`logo_anim` tímu = `assets/anim/*.webp`, v stave tabule `anim`), skóre „vyskočí“ a panel zasvieti. Trieda je `sb-goal`, nie `goal` (kolízia so `styles.css`). Zrušenie gólu animáciu vypne.
  - **Prenos na druhú obrazovku**: cez `localStorage` + udalosť `storage` → funguje iba v tom istom prehliadači na tom istom PC (Win + P a presunúť okno). Admin ukazuje „druhá obrazovka pripojená“ (ping každé 2 s). Na iné zariadenie by treba Supabase realtime – zatiaľ nerobené.
  - **Góly sa do databázy posielajú až na konci** (tlačidlo „Ukončiť zápas“ → potvrdenie → `writeMatch` v `admin.js`, rovnaký zápis ako „Uložiť zmeny“ zápasu). Dôvod: v DB nie je „rozohraný zápas“ (polovičný výsledok by sa na webe ukázal ako hotový) a pri výpadku internetu by sa nič nestratilo – stav je v `localStorage`.
    Remíza v playoff sa neuloží (rovnaká kontrola ako v editore). Zápas bez termínu dostane dnešný dátum a čas. Po neúspešnom uložení ostane „Uložiť výsledok na web“ / „Späť do zápasu“.
  - Potvrdenie pri „Ukončiť zápas“ je zámerné (zverejňuje výsledok); pri bežných akciách tabule žiadne potvrdenie nie je.
  - Lonzi **nechce** zvukovú sirénu ani realtime na iné zariadenia. Nie je (nápady): počítanie času nahor, predĺženie, čas gólu v DB.
- **Stránka „Pripravujeme“** (sezóna `soon`, vyžiadal Lonzi 19. 11. 2026): tri termíny Prihlasovanie / Draft tímov / Prvý zápas = stĺpce `signup_date`, `draft_date`, `start_date`
  (typ `date`, prázdne = „čoskoro“, vyplnený = „Po 1. 2. 2027“ v tyrkysovej UPeCe `--teal`; **najbližší termín od dnes pulzuje** (`L.nextStep`, v ten deň ešte pulzuje, potom ďalší), prešlé stlmené). V admine Sezóny → sezóna → „Termíny na webe“ (iba pri stave Pripravujeme; × vymaže).
  Pod banerom sekcia „Tímy“ (nadpis so zigzagom) s kartami vybratých tímov: logo na tímovej farbe, pod ním miesto menším, názov väčším; vedľa seba, na mobile pod sebou.
  Pripravovaná sezóna smie mať **0 tímov** (`L.seasonTeamsError`; prebieha/skončená aspoň 2) a nová sezóna začína bez tímov – pribúdajú postupne.
  Animované logo FULky (iba tu) je **vektor `assets/anim/ful-anim.svg`** (SVG + CSS animácia, 16 kB, od 26. 11. 2026): rovnaký priebeh ako pôvodný GIF – palica sa nakreslí zhora k päte,
  čepeľ doľava (svietiaci bod na čele), loptička sa rozsvieti so žiarou, slučka 4,8 s (úvod 0,44 s, na konci 2,5 s stojí). Animujú sa iba transform a opacity (maska s posúvanými obdĺžnikmi).
  Vyrába ho `python3 tools/ful-anim.py` z `assets/logos/ful_bez_pozadia.svg` (ručne nemeniť). Predtým `assets/anim/ful.webp` z GIFu (31 snímok + prelínanie) – Lonzi: „trhavé“, nové sa mu páči.
  `ful.webp` už web nepoužíva (ostal v repozitári); `tools/webp-smooth.py` a `tools/webp-timing.py` slúžia na WebP logá tímov.
- **Finále v archíve** (karta v Playoff): po odohraní vo farbe víťaza – prechod z `--c` do dopočítaného tmavšieho odtieňa (`color-mix`, nie `color_dark`), text `ink`,
  porazený riadok tmavý a stlmený ako v ostatných kartách (Lonzimu sa nepáčila biela karta). Neodohrané finále = tmavá karta s bielym rámom.
- **Odobratie tímu zo sezóny** zmaže iba riadok `fulka_season_teams` – tím, hráči aj súpiska (`fulka_roster`) ostanú v DB a po opätovnom pridaní sa súpiska vráti.
  Tím sa dá pridať do akejkoľvek sezóny. Varovanie pri odobratí ostáva (Lonzi: „je pekné“).
- **Logá tímov** (štýl): hranaté plochy, čierna linka, krémový obrys `#FCF6E8`, animácia = pauza → efekt → pauza (napr. oči Giants, odlesk + zvonček Rangers).
- **Hra `/hra/`** (vyžiadal Lonzi 21. 11. 2026, „hlavná vec je modlitba“): od 21. 11. 2026 **spustená**: v menu webu prvý odkaz „Hráč dňa“ (aj na mobile hneď viditeľný), indexovaná. Dáta ligy iba číta (db.js, zdieľa cache `fulka-data-v1`), nič nezapisuje do DB.
  - **Hráč dňa** (hore, hlavná vec): všetci hráči z DB v pevnom zamiešanom poradí (`C.playerOfDay`, podľa dátumu v Bratislave) → každý raz za N dní, pre všetkých rovnaký. Jeho karta + „Dnes sa modlíme za …“ +
    **jedna modlitba dňa, bez prepínania** (`C.prayerOfDay`: každý deň náhodná z piatich okrem včerajšej, pre všetkých rovnaká – ráta sa deň po dni od 1. 11. 2026): Otče náš, Zdravas’ Mária (s apostrofom), Sláva Otcu, Pod tvoju ochranu, Verím v Boha
    (názvy v `cards.js` `PRAYER_NAMES` – potrebuje ich aj hlavný web; texty v `hra.js` `PRAYERS` v rovnakom poradí, Lonzi ich skontroloval; „Pod tvoju ochranu“ je jeho krátke znenie „…neodvracaj zrak od našich prosieb…“; Verím = „zostúpil k zosnulým“, Otče náš bez doxológie).
    Rámik modlitby má výšku podľa dnešnej modlitby (ukazuje sa iba jedna; predtým fixná na najdlhšiu – Lonzi chcel späť dynamickú).
    Podklad vo farbe tímu (`.day-shard`) je viazaný na šírku karty (`--cw`), nie na šírku okna → text je vždy na čiernom aj na veľkom monitore. Tlačidlo „hore“ ako na hlavnom webe.
    **Modlitba nič nedáva a nič sa nepočíta ani neukladá** (Lonzi: „to je na zodpovednosti toho človeka… iba spásu na konci vekov“) – nepridávať odmeny ani počítadlá.
  - **Karty**: hráč × sezóna a tím × sezóna; tím mimo všetkých sezón (napr. Ants) má kartu bez sezóny („Nový tím“). Vzácnosť hráča = priečka v kanadskom bodovaní sezóny
    (1–5 legendary, 6–10 epic, 11–20 rare, inak common; **0 bodov = vždy common**). Tím: **iba legendary** trblietavá s animovaným logom (`logo_anim`; statické epic karty tímov Lonzi zrušil 21. 11.), tím bez animovaného loga kartu nemá.
    Farba karty = farba tímu; fotka (`photo`, vystrihnutá postava) iba keď ju hráč má (kapitáni), inak veľké logo tímu. Rub: modrá + zlatá z loga FULky.
    Farby tried: common sivá, rare tyrkys UPeCe `--teal`, epic fialová `#B36BFF`, legendary zlatá FULky `#F0C146`.
  - **Balík raz denne** (deň v Bratislave): 5 kariet, šance 56/28/12/4 % (`C.ODDS`), aspoň 1 rare+, v balíku bez opakovania, odkrýva sa od najbežnejšej. Uloží sa **hneď pri otvorení** (obnovenie stránky balík neotvorí znova).
    **Šance pri balíku:** admin → záložka **Hra** (`settings.gameOdds`): triedy so šancami (predvolené) / aj s popismi / skryté. Adresa `?sance=kratko|popis|nie` iba na pozretie.
    Náklon myšou: karta sa nakláňa už v páse 25 % (`TILT_REACH`) okolo nej, náklon tam slabne k nule (myš sa sleduje cez `document`, nie iba na karte; Lonzi 26. 11.).
    Otvorenie: ťuk → roztrhnutie → karty rubom (žiara podľa vzácnosti) → ťuk = otočenie (2 polovičky cez WAAPI, nie backface-visibility – spoľahlivé na Safari) → zhrnutie. „Odkryť všetky“ preskočí.
  - **localStorage iba `fulka-hra-v1`** = `{ d: deň posledného balíka, c: { idKarty: počet }, l: [ID posledného balíka] }` (Lonzi chcel ukladať čo najmenej). ID karty = FNV-1a hash textu
    `p:<sezóna>:<hráč>` / `t:…` (epic tím) / `T:…` (legendary tím) v sústave 36 → stále rovnaké, aj keď pribudnú hráči. Kolekcia ~0,5 kB. Zmazanie dát prehliadača = kolekcia preč (iné zariadenie = iná kolekcia).
  - **Výkon (slabšie mobily, 21. 11. 2026):** animovať iba `transform` a `opacity` (lesk, trblietky, lúče, žiara = rozmazaný kruh s meniacou sa priehľadnosťou).
    Nepoužívať animovaný `filter`, `background-position`, `mix-blend-mode`, `@property` ani `backdrop-filter` – na slabšom mobile to sekalo.
    Karty mimo obrazovky stoja (`.vis` cez IntersectionObserver). Meranie: `THROTTLE=4 node tools/shot.js … @tools/hra-fps.js` (pred: kolekcia 26 / detail 19 / balík 35 FPS, po: 58 / 59 / 60).
  - **Tajné karty (mythical, 21. 11. 2026):** `C.MYTHICALS` = FULka (`M:fulka`), UFLka (`M:ufl`, predchodca FULky) a VERBISTI (`M:svd`, pridaná 21. 11.), každá má šancu `C.MYTH_ODDS` 0,5 % v každom z prvých 4 slotov balíka.
    Na stránke sa nikde nespomínajú (nie sú v `buildCards`, šanciach, lištách, počtoch ani medzi chýbajúcimi); keď padnú, sú v kolekcii hore ako prvé (počty nemenia).
    Kto číta kód, ich nájde – Lonzimu to nevadí. Vzhľad: logo s leskom (beží sám, pri náklone prstom bez gyroskopu ide za prstom cez `--hx`), cez masku lesklých častí (`--mask`):
    FULka = `ful_bez_pozadia.svg` (zlaté časti), UFL = `ufl-lesk.svg` (oranžový okraj, písmená, dráha, loptička; užší a slabší lesk, lebo sú to veľké plochy),
    VERBISTI = `verbisti.svg` (zlaté logo verbistov nakreslené ručne ako maska podľa predlohy 300×300, je zároveň maskou lesku) na verbistickej modrej `#1F5AA6`.
    `ufl.svg` je obkreslené z obrázka (532 px) nástrojom `tools/ufl-trace.py` na vetve `demo-ants` (zdroj `design/ufl/ufl-src.png`): štít a loptička sú nakreslené čisto
    (krivky dorovnané podľa nameraných okrajov), písmená, dráha, krídla a znak UPeCe obkreslené potrace.
    Názvy kariet „FULka“, „UFLka“ (malé „ka“, `text-transform: none`) a „VERBISTI“. Ladiace režimy `?debug=mythical` a `?debug=colors` sú zmazané (21. 11., Lonzi: „sme komplet dotestovaní“); hra je finálna.
  - **Veniec „Elite Ball Knowledge“ (21. 11. 2026):** keď hráč má všetky karty z `buildCards` (tajné sa nerátajú, `C.complete`), po odkrytí balíka s poslednou chýbajúcou
    kartou príde oslava (veniec + „Elite Ball Knowledge“, potom zhrnutie) a v `fulka-hra-v1` sa uloží `w: 1` – **natrvalo** (nové karty novej sezóny ho nezoberú).
    Veniec (`assets/logos/veniec.svg`, zlatý vavrín) je potom okolo loga FULky v hlavičke webu aj hry **stále** (`.brand.wreath` v `styles.css`, `hasWreath()` v `render.js` číta iba `fulka-hra-v1`).
    Ladenie `?debug=veniec` je zmazané (26. 11., Lonzi: odladené).
    Ants má na webe animáciu 14 (2,25 s), od 4. 12. zmenšenú (`assets/anim/ants.webp`).
  - **Tajná pomoc pri zbieraní (26. 11.):** šance tried (56/28/12/4 %) ostávajú presne, ale keď už padne trieda, s šancou `C.MISSING_BOOST` 50 % príde karta z nej, ktorú hráč ešte nemá
    (`openPack(…, have)`). Lonzi chcel „tajne zvýšiť legendary“ (10 legendary, 5 epic) bez zmeny šancí – toto je ten tajný prepočet a zobrazené šance stále platia.
    Simulácia 44 kariet (10 L / 5 E / 10 R / 19 C), dni do celej kolekcie: dnes 143 (90 % hráčov do 222) → s pomocou 66; legendary ×2 by dalo 76.
  - **Výmena 5 rovnakých kariet za balík (26. 11.):** keď má hráč nejakú kartu aspoň 6× (`C.TRADE` + 1), pri balíku (a v zhrnutí balíka) je ponuka „Vymeniť 5 za balík“ → 5 kusov preč, 1 ostane,
    otvorí sa normálny balík („Balík za výmenu“). Denný balík tým neprepadne (`addPack(…, bonus)` nemení `d`). Pri viacerých kartách sa ponúkne tá s najviac kusmi (pri zhode najbežnejšia).
    Simulácia: s výmenou je celá kolekcia priemerne za ~29 dní (s pomocou ~26) a výmen je ~40–110 → výmena je silná, keby bolo treba, prísnejšie = viac kariet za balík alebo 1 výmena denne.
    Kde: **tlačidlo iba v detaile karty v kolekcii** (Lonzi 26. 11.); karta s ≥ 6 kusmi má v kolekcii zlatý štítok počtu; v zhrnutí balíka je iba text vedľa „Do kolekcie“
    („Máš 6× … – v kolekcii (detail karty) môžeš 5 vymeniť za nový balík“), žiadne tlačidlo; pri dennom balíku nič.
    **Upozornenie (3. 12.):** keď má hráč nejakú kartu ≥ 6×: „!“ (`.bang`) pri „Kolekcia“ v menu hry, zlatý pruh nad mriežkou kolekcie (`tradeNote`, ťuk = detail karty s výmenou) a karta má pulzujúci zlatý rám (`.cl-card.trade`).
    Ladenie `?debug=vymena` je zmazané (3. 12., Lonzi: „vyzerá to veľmi pekne“).
  - **Simulácia šancí:** `node tools/hra-sim.js [dni=20] [hráči=100000] [vymena=1|0]` (rovnaký `openPack` ako hra). 3. 12.: za 20 dní priemerne 4 legendary (3,7 rôznych), epic/rare/common takmer vždy celé, 30 % hráčov bez tajnej karty.
    Lonziho stav po 13 dňoch (celé E/R/C, 1 legendary, 0 tajných) má ~8 % hráčov → smola, nie chyba; nič sa nemenilo.
  - Na mobile bez modrého prebliku pri ťuknutí (`-webkit-tap-highlight-color: transparent` na `.hra` a `.layer`).
  - **Gyroskop (3. 12. 2026, predtým 26. 11. iba lesk – Lonzimu sa to nepáčilo):** na dotykovom zariadení sa podľa náklonu telefónu (`deviceorientation`) **nakláňa karta, do protismeru v oboch osiach** (telefón doprava → karta doľava, nadvihnutý vrch telefónu → vrch karty dole; Lonzi vybral 3. 12. z 4 variantov na mobile, demo zmazané),
    plný náklon karty 15° / 12° (`GYRO_RY/RX`, väčší než myšou 11° / 9°; Lonzi 10. 12. chcel trochu viac), **lesk beží sám** ako na počítači (trieda `gyro` + `--rx/--ry`, nie `tilting`, ktorá lesk viaže na `--hx`). Prst nakláňa iba bez gyroskopu (a ťahá aj lesk). Na počítači myš **iba nakláňa kartu, lesk beží sám** podľa času (trieda `mouse`, Lonzi 18. 12.; predtým ho myš ťahala cez `--hx`).
    „Rovno“ = ako telefón držíš (základ sa pomaly prispôsobí, ~2 s). **Výpočet cez kvaternióny** (`C.orientQuat`, `C.gyroTilt` v `cards.js`, testy; 15. 12.): uhly beta/gamma sa neodčítavajú priamo, lebo pri zvislom telefóne (v ľahu) gamma skáče
    (gimbal lock) → karty skákali a pohyb hore-dole ich točil do boku. Základ ide za telefónom časovo (`GYRO_TAU` 0,8 s, nezávisí od frekvencie senzora) a najviac `GYRO_LEASH` 24° od neho (ľahnutie si = bez skoku), po pauze > 1 s začne rovno. Iba viditeľné karty (hráč dňa, `.vis` v kolekcii, karta vo vrstve).
    iPhone pýta povolenie „pohyb a orientácia“ pri prvom ťuknutí na stránke (Safari to inak nedovolí). Simulácia: `TOUCH=1 node tools/shot.js …` + `dispatchEvent(new DeviceOrientationEvent(…))`.
  - **Šírka stránky sa nesmie meniť:** `.fc-in` má `overflow: hidden` (odlesk `::before` inak počas animácie vytŕčal z kariet → stránka bola na chvíľu širšia, na mobile sa oddialila),
    `.page.hra` `overflow-x: clip`, `html` `scrollbar-gutter: stable` (otvorenie vrstvy neposunie stránku). Kontrola: max `scrollWidth` pri kolekcii = šírka okna.
  - **Vrstvy (balík, detail, zhrnutie, veniec) sa zmestia na výšku okna** – veľkosti cez `dvh` (Lonzi má Windows so zväčšením 150 % → okno ~1333×655). Test: `H=655 node tools/shot.js … 1333` (pevná výška, bez roztiahnutia).
  - Zmazaný hráč z DB z hry zmizne aj z kolekcie (ID v localStorage, ku ktorému karta už nie je, sa ignoruje).
- **Verejné API `/api/` (Lonzi 3. 12. 2026: „povoľujeme ostatným čítať“):** dáta ligy už čítať smie každý (RLS + CORS Supabase), zálohy a roly nie (overené curl z cudzieho webu → 401).
  Stránka iba popisuje a skúša to, čo už je verejné – nič v DB sa nemenilo. Stĺpce sa na stránke čítajú naživo (`select=*&limit=50`), takže nová štruktúra sa ukáže sama;
  popis stĺpcov a príklady sú v `api/tables.js` (pri novom stĺpci/tabuľke doplniť tam a spustiť `node tools/openapi.js` → `api/openapi.json`). Vlastné, nie Swagger UI (bez cudzej knižnice, dizajn webu); Swagger Editor je iba odkaz.
  Supabase vlastný OpenAPI (`/rest/v1/`) chce tajný kľúč (a ukázal by aj tabuľky `laura`) – nepoužívať. Odkaz „Dáta pre vývojárov“ je v päte webu vedľa Admin (Lonzi 3. 12.).
- **Demo priečinok `demo/`**: dočasné ukážky patria sem (na webe iba cez priamu adresu, `noindex`, `robots.txt` ho zakazuje), po výbere sa celý zmaže (`git rm -r demo`). **Teraz prázdny** – demá loga Ants zmazané 4. 12. 2026 po výbere.
  Zdroje a nástroje loga Ants (kresba `zdroj.html`, vektory z predlohy, `logo-render.js`, `trace-logo.py`, návrhy 1–14) sú **iba lokálne na vetve `demo-ants`** (nepushovať).
  **Kuchynka Ants (oficiálne, 4. 12.):** logo `assets/logos/ants.webp` (WebP 384 px q85, 16 kB) a animované `assets/anim/ants.webp` (= návrh 14, WebP 512 px q75, 187 kB) – rovnaké súbory Lonzi nahral do bucketu (`timy/ant/logo.webp`, `anim.webp`), DB ukazuje na bucket. Pod 512 px je animované na mobile nekvalitné.
  Farby tímu Ants: `#EE6A12` / tmavá `#6E2A05` / text `#111111`.
- Potvrdzovacie okno (`ask()` v `admin.js`) je **iba pri mazaní, pri zálohách a pri ukončení zápasu na tabuli**. Potvrdenie pred každou bežnou úpravou Lonzi **nechce**
  (raz som ho pridal, vrátil som to) – nepridávať.
- Góly sa ukladajú bez mazania vopred: upsert podľa `match_id,seq`, potom zmazať iba `seq > počet` (predtým sa najprv všetko zmazalo → pri výpadku by góly zmizli).
- **Roly (26. 11. 2026, `supabase/5-roly-vlastnik.sql`):** návštevník → admin (`public.admins` / `is_admin('fulka')`, spoločné s laura, nemeniť) → **vlastník** = admin s riadkom
  `fulka_roles (user_id, role = 'owner')`. Zálohy (zoznam, vytvorenie, mazanie, návrat, „Vrátiť späť“) smie iba vlastník – kontroluje to databáza (`fulka_is_owner()` vo funkciách a pravidlách),
  admin len skryje záložku (`DB.myRoles()` → `S.roles`, `canBackup()`; kým skript nebežal, rpc chýba → `null` → zálohy vidí každý admin ako predtým).
  Rolu vidno v hlavičke admina: odznak **„Vlastník“ / „Admin“** (`roleBadge`, po prejdení myšou e-mail + čo rola smie; Lonzi 3. 12.). Test: po `mock-db.js` krok `Admin.state.roles=[]; Admin.render()`.
  Vlastník je Lonziho hlavný účet, druhý jeho účet je iba admin (Lonzi chcel, aby zálohy robil iba hlavný). E-maily nikdy do repozitára – vlastníka pridáva Lonzi v SQL Editore.
  Ďalšie roly do budúcna: pridať názov do `check` v skripte a v pravidlách použiť `fulka_has_role('…')`. Pozor: opätovné spustenie `3-zalohy.sql` vráti zálohy všetkým adminom → potom znova `5-…`.
  Test v admine: `tools/mock-db.js` má `DB.myRoles` (`window.__roles = []` = admin bez záloh, inak `["owner"]`).
- **Zálohy** (`supabase/3-zalohy.sql`, admin → Zálohy): **iba ručné** tlačidlom „Uložiť zálohu“ (Lonzi si zálohuje po kolách; automatické
  zálohy nechce – „spam“). Snímka všetkých 8 tabuliek v `fulka_backups` (~25 kB), vidí/vytvára/maže ich iba admin (zmazať sa dá v admine).
  Fotky sa nezálohujú (Lonzi: netreba).
  Návrat: okno 1 = diff po tabuľkách (`L.compareData`) → „Pokračovať“ → okno 2 „Naozaj?“ + napísať **OBNOVIŤ** → až potom `fulka_restore`
  (v jednej transakcii, `fulka_apply`). Stav pred návratom = **jediná poistka** (`kind = 'undo'`, prepíše sa pri ďalšom návrate, nedá sa zmazať),
  tlačidlo „Vrátiť späť“ (`fulka_undo`) vymení aktuálny stav s poistkou. Stiahnutie do počítača (JSON `format: fulka-zaloha-1`) a návrat zo súboru.
- **Pásik „Hráč dňa“ na hlavnej stránke (26. 11.):** nízky pásik na celú šírku hneď pod hlavičkou (`peek()` v `render.js`, štýl `.peek` v `styles.css`): malá karta (farba rámika = vzácnosť,
  fotka alebo logo tímu, podklad vo farbe tímu končí za kartou), „Hráč dňa“ + meno, „Dnešná modlitba“ + názov, „Pomodli sa →“; celý je odkaz na `hra/#dnes`. Na mobile: karta | meno a pod ním modlitba | šípka.
  Zmizne po **`peekViews`** otvoreniach webu za deň (admin → Nastavenia, za „Z UPeCe“; **0 = nikdy, predvolené** – Lonzi 26. 11.; počítadlo localStorage `fulka-hra-pasik` = `{ d, n }`, `L.peekVisible`). Hráč, karta a modlitba sa rátajú z `hra/cards.js` (načíta ho `index.html`) → rovnaké ako v hre.
- Menu: všetky odkazy sivé, biele iba pri prejdení myšou – aj „Hráč dňa“ (predtým bol stále biely; Lonzi 26. 11. chcel ako ostatné).
- **SEO a Lighthouse (4. 12. 2026, podľa Lonziho reportov mobil 0,77 / desktop 0,97):**
  - Malé verzie obrázkov: logo v hlavičke/päte/admine `assets/logos/ful-mark-160.webp` (5 kB namiesto 49 kB PNG), ikonka `ful-mark-64.png`, UPeCe v Z UPeCe `upece-320.webp`. Veľké `ful-mark-white.png` ostáva pre tabuľu (projektor), `apple-touch-icon` a JSON-LD. Obrázky v päte majú `width/height` a `loading="lazy"`.
  - Sémantika: celý obsah sezóny je v jednom `<main>` (v `render()`; časti vnútri sú `div.wrap.main`), Z UPeCe je `<aside>`, nadpisy `.up-h` sú `h2` (vyzerajú rovnako). Prebiehajúca a skončená sezóna majú skrytý `<h1 class="sr">FULka – názov</h1>` (`pageTitle`), pripravovaná má viditeľný h1. Odkazy `.brand` a `.peek` nemajú `aria-label` (názov = viditeľný text). Hra a API majú tiež `<main>`.
  - **Kontrast nápisu „Z UPeCe“ (`.up-kick`) Lonzi nechce meniť** (Lighthouse ho hlási, nevadí). Varovanie „deprecations“ je zo skriptu Cloudflare (`/cdn-cgi/challenge-platform`), nie naše. Minifikáciu nerobíme (bez buildu). Cache 4 h nastavuje Cloudflare, nie my.
  - `render.js` `seo(c)`: kanonická adresa = `https://ful.upcba.sk/` + `?sezona=…` (iba pri inej než predvolenej sezóne; ladiace parametre ako `?fotky` sa zahodia) a JSON-LD `<script id="ld">` z `L.jsonLd` (`logic.js`, testované): SportsOrganization FULka + SportsEvent pre zápasy sezóny s termínom a oboma tímami (výsledok v popise, presunutý = EventRescheduled). Miesto je iba „UPeCe Bratislava, Bratislava“ (presnú adresu nemáme).
    Od 15. 12. aj odporúčané polia, ktoré Search Console hlásil (7. 12.): `endDate` = začiatok + `matchMinutes`, `performer` = oba tímy, `image` = `assets/og.png`, `offers` cena 0 EUR + `isAccessibleForFree` (vstup pre divákov je zadarmo – Lonzi 15. 12.).
    Search Console „Alternatívna stránka so správnou kanonickou značkou“ = úmyselné (napr. stará adresa github.io), „Objavené – nie je v indexe“ = Google ešte neprehľadal, iba počkať.
  - Open Graph / Twitter karta: `assets/og.png` (1200×630) robí `tools/og.html` (príkaz v komentári súboru). Hra a API majú vlastné canonical + OG, tabuľa `noindex`.
    Vzhľad: logo FULky v modrom štvorci ako na stránke Pripravujeme (Lonzi vybral 4. 12. zo 4 variantov).
  - **`sitemap.xml`** (hlavná adresa, `?sezona=` ostatných sezón, `hra/`, `api/`) robí `node tools/sitemap.js sitemap.xml` zo sezón v DB (rovnaké pravidlo ako canonical; test `tests/sitemap.test.js`). Spúšťa ho aj Action `kalendar.yml` (krok „Sitemap zo sezón“, `continue-on-error`) a commitne pri zmene → nová sezóna sa do sitemap dostane sama.
  - **`robots.txt`** je náš (povolené všetko okrem `/tools/`, `/design/`, `/demo/`, odkaz na sitemap); Cloudflare pred neho pridáva svoje „content signals“.
  - Google Search Console: vlastnosť „Predpona webovej adresy“ `https://ful.upcba.sk/`, overenie súborom **`googlea92d06140e77a10a.html`** v koreni repozitára (4. 12.; **nemazať**, Google ho kontroluje opakovane, inak overenie prepadne). Overené 4. 12., sitemap odoslaná → „Úspech“, 4 stránky. Analytics nie je (Lonzi 4. 12.: stačí Search Console; Analytics = skript + lišta cookies kvôli GDPR). Logo Ants: pôvodne 512 px PNG 50 kB + animované 218 kB → zmenšené (pozri Demo priečinok / Kuchynka Ants). Nástroje: `bash tools/webp-shrink.sh <vstup> <výstup> <px> <kvalita>` (statické aj animované so zmenou rozmeru), `bash tools/webp-anim-q.sh <vstup> <výstup> <kvalita>` (animované bez zmeny rozmeru, prekóduje iba zmenené výrezy snímok; pri 512 px ubudne iba 12–19 %, lebo originál už ukladá iba zmenené časti). Lighthouse pri Ants hlási „väčšie, než treba“ (22 px v Z UPeCe) – nevadí, 384 px treba pre banner (do 260 px).
  - Výsledky Lighthouse 4. 12. (anonymné okno): mobil 0,77 → **0,85** (FCP 2,8 → 1,8 s, LCP 4,1 → 3,7 s), desktop 0,97 → 0,98, prístupnosť 0,92 → 0,95. Zvyšok na mobile = obsah kreslí JS (LCP obrázok sa objaví až po skripte, `fetchpriority="high"` na logu Pripravujeme).
- Päta: odkaz na UPeCe Bratislava (upcba.sk, biele logo) a Supabase (supabase.com, „Dáta, fotky a prihlásenie bežia na Supabase“); vpravo „Dáta pre vývojárov“ (`/api/`) a Admin.

## Ako testovať (bez zápisu do databázy)

```bash
node --test tests/*.test.js                 # logika
bash tools/setup.sh                         # knižnice pre headless Chromium + server http://127.0.0.1:8770/fulka/
node tools/shot.js "http://127.0.0.1:8770/fulka/" 390 /tmp/m.png            # screenshot mobil + chyby z konzoly
node tools/shot.js "http://127.0.0.1:8770/fulka/?edit" 1440 /tmp/a.png @tools/fake-login.js RELOAD @tools/mock-db.js "<JS kroky>"
```
- `shot.js <url> <šírka> <out.png> [kroky]` – krok `RELOAD`, `@súbor.js` alebo JS kód; `CLIP=x,y,w,h` oreže obrázok.
- Admin: `fake-login.js` podvrhne prihlásenie, `mock-db.js` presmeruje zápisy do pamäte (`__mem()`, `__writes`, zálohy `__backups()` s 2 ukážkovými).
  Potvrdzovacie okno je `.a-modal`: potvrdiť `[data-m=ok]`, zrušiť `[data-m=no]`, slovo do `[data-m=word]`.
- Tabuľa: `tools/board-demo.html` (http://127.0.0.1:8770/fulka/tools/board-demo.html) otvorí admin s podvrhnutým prihlásením a zápismi iba do pamäte – dá sa skúšať bez zásahu do Supabase.
  Tímy mimo sezóny: `tools/team-scope.js` (krok pre `shot.js` po `fake-login.js RELOAD mock-db.js`; s `#pridat` v URL aj pridá tím do sezóny).
  Screenshoty/testy: `tools/board-demo.js` (ukážkový stav → `tabula.html`), `board-flow.js`, `board-flow2.js`, `board-end.js`, `board-sync.js` (kroky pre `shot.js` po `fake-login.js RELOAD mock-db.js`).
- Pripravujeme: `tools/future-demo.html` (http://127.0.0.1:8770/fulka/tools/future-demo.html, `?timy=1` = iba 1 tím) ukáže pripravovanú sezónu s 2 ukážkovými termínmi bez zápisu;
  krok `tools/future-demo.js` pre `shot.js`, admin tok termínov `tools/season-dates.js` (po `fake-login.js RELOAD mock-db.js`).
- Chromium je Playwright headless shell; chýbajúce knižnice sú v `tools/.cache/libroot` (bez sudo, gitignore).
- Nástroje WebP (`img2webp`, `anim_dump`, `webpmux`…) sú v `tools/.cache/webproot` (gitignore): `apt-get -o Acquire::ForceIPv4=true download webp libwebp7 libwebpmux3 libwebpdemux2 libsharpyuv0 libjpeg8 libjpeg-turbo8 libtiff6 libgif7 libpng16-16t64`
  do `tools/.cache/webp-debs` a `dpkg -x` každého do `webproot` (aj `potrace libpotrace0` pre `trace-logo.py` na vetve `demo-ants`); spúšťať s `LD_LIBRARY_PATH=tools/.cache/webproot/usr/lib/x86_64-linux-gnu`. Zmazanie = celý `tools/.cache`.
- `shot.js` s `THROTTLE=4` spomalí procesor 4× (ako slabší mobil), `H=655` = pevná výška okna (celoobrazovkové vrstvy), `TOUCH=1` = dotyková obrazovka; `tools/hra-fps.js` zmeria FPS hry (`window.HRA_FPS='kolekcia|detail|balik'`).
- Hra: `tools/hra-pack.js` (krok pre `shot.js`: otvorí balík, `window.HRA_STOP='pack|back|front|sum'`, `window.HRA_LUCK=0.99` = samé legendary),
  `tools/hra-all.js` (+ `RELOAD`: naplní kolekciu všetkými kartami na pozretie). Bez prihlásenia, nič nezapisuje do DB.
- **Pokrytie kódu (29. 11.):** testy `node --test --experimental-test-coverage tests/*.test.js` (nepokryté sú iba časti pre prehliadač: localStorage, fetch, window);
  v prehliadači `bash tools/coverage-run.sh` (≈18 behov: web, archív, admin cez `tools/admin-explore.js` = klikanie po všetkých záložkách s mock-db, tabuľa, hra) → `tools/coverage.js` vypíše nespustené funkcie
  (`shot.js` s `COVERAGE=x.json`). Nespustená ≠ mŕtva (živá sezóna, nahrávanie fotiek, chyby siete). Kontrola 29. 11.: mŕtvy bol iba `DB.saveCache` a CSS `.skew`, `.sr`, `.a-bk-kind` – zmazané.
- Port 8765 používa iný projekt – nezabíjať.

## Nasadenie

- GitHub Pages: repozitár → Settings → Pages → „Deploy from a branch: `main` / root“. `.nojekyll` = nič negenerovať, iba skopírovať.
- `git push` na `main` → workflow „pages build and deployment“ (záložka Actions) nahrá web za 1–2 min.
- Overenie: `gh api repos/LonziSlovakia/fulka/pages/builds/latest --jq .status` → `built`, potom
  `curl -s "https://ful.upcba.sk/<súbor>?x=$(date +%s)"`. `CNAME` nemazať (inak doména prestane fungovať).
- Pri výpadku GitHubu (githubstatus.com) iba počkať, build nespúšťať znova.

## Bezpečnosť (kontrola 18. 10. 2026)

Anonym nevie zapisovať do tabuliek ani do bucketu, registrácia je vypnutá, podvrhnutý token je odmietnutý, v histórii nie sú tajné kľúče,
texty z DB sa escapujú. Nízke riziká: hádanie hesla, prihlásenie uložené v `localStorage`, spoločná DB s `laura`,
ochrana admina pred vložením do cudzej stránky (clickjacking) – zatiaľ nerobené.

## Otvorené / nápady

- **„Fotka“ stránky (prerender) – technicky sa dá, odložené (Lonzi 4. 12. 2026).** Dôvod: mobil v Lighthouse kolíše 0,76–0,93 podľa rýchlosti siete (pri normálnej sieti 0,93, LCP 1,9 s); fotka by dala ~0,97 a stabilitu na pomalej sieti. Spraviť, keď Search Console → Základné štatistiky webu ukáže, že skutoční ľudia majú mobil pomalý.
  Návrh: krok v Action `kalendar.yml` otvorí web v headless Chrome (lokálny server z checkoutu), uloží HTML `#app` (hlavička, Hráč dňa, banner, obsah; bez Z UPeCe) do `index.html` medzi značky `<!--snap-->…<!--/snap-->` a commitne iba pri zmene (≥ 1× denne kvôli Hráčovi dňa).
  JS sa nemení: vždy stiahne čerstvé dáta a fotku prekreslí (rovnaké dáta = rovnaký obsah, nič nebliká). Pri `?sezona=`/`?edit` fotku skryť malým skriptom v `<head>`. Doladiť `photos.js` (fotky načítané pred skriptom označiť `ok`, inak bliknú) a skontrolovať CLS (posun obsahu).
- Budík proti uspaniu (`keepalive.yml` v repozitári `laura`) pinguje iba raz za 3 dni, kým docs Supabase uvádzajú „niekoľko požiadaviek denne“. Lonzi ho zatiaľ nechce meniť, lebo to funguje.
  Ak príde varovný e-mail od Supabase alebo sa projekt uspí: zmeniť cron na každých 6 hodín (`17 */6 * * *`, 4× denne).
- Clickjacking ochrana v `admin.js` (ak Lonzi bude chcieť).
- Text pri Supabase v päte prípadne zmeniť na „Vybudované s pomocou Supabase“ (ak Lonzi bude chcieť).
