/* Hra FULky (/hra/): zberateľské karty hráčov a tímov – čisté funkcie (testy: tests/hra.test.js).
   Karta = hráč v jednej sezóne alebo tím v jednej sezóne. Vzácnosť hráča = priečka v kanadskom bodovaní
   tej sezóny, tím má iba trblietavú legendary kartu s animovaným logom.
   V prehliadači sa ukladá iba málo: deň posledného balíka, ID kariet s počtom kusov a ID posledného balíka. */
(() => {
  "use strict";
  const L = typeof module !== "undefined" && module.exports ? require("../logic.js") : window.Logic;

  const RARITY = ["common", "rare", "epic", "legendary"]; // od najbežnejšej
  const RARITY_NAME = { common: "Common", rare: "Rare", epic: "Epic", legendary: "Legendary" };
  const ODDS = { common: 56, rare: 28, epic: 12, legendary: 4 }; // šanca jednej karty v balíku (%)
  const TIERS = [[5, "legendary"], [10, "epic"], [20, "rare"]]; // priečka v bodovaní do … → trieda
  const PACK = 5;
  const MYTH_ODDS = 0.5; // každá tajná karta (%) v každom z prvých 4 slotov balíka; nikde sa neukazuje ani nepočíta
  // tajná pomoc pri zbieraní: keď už padne trieda (šance tried ostávajú presne podľa ODDS), s touto šancou príde karta, ktorú hráč ešte nemá
  // (simulácia 44 kariet: celá kolekcia priemerne za 143 → 66 dní; najviac pomôže pri posledných legendary)
  const MISSING_BOOST = 0.5;
  const TRADE = 5; // výmena: 5 rovnakých kariet za nový balík (dá sa, keď ich má hráč aspoň TRADE + 1 → jedna ostane)
  const PRAYER_NAMES = ["Otče náš", "Zdravas’ Mária", "Sláva Otcu", "Pod tvoju ochranu", "Verím v Boha"]; // poradie = poradie textov v hra.js (aj hlavný web)

  // FNV-1a: z textu krátke číslo; ID karty = to číslo v sústave 36 (napr. "z26:p-urban-jozef" → "1k9x0q")
  function hash(text) {
    let h = 0x811c9dc5;
    for (const ch of text) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
    return h >>> 0;
  }
  const cardId = (key) => hash(key).toString(36);

  // priečka a body → trieda (bez bodu vždy common, aj keď majú všetci „1. miesto“ s nulou)
  const rarityOf = (pos, pts) => (pts > 0 && (TIERS.find(([max]) => pos <= max) || [])[1]) || "common";
  const rank = (r) => (r === "mythical" ? RARITY.length : RARITY.indexOf(r));

  // všetko o jednej sezóne, čo karty potrebujú: tímy, tabuľka, bodovanie, konečné poradie
  function seasonStats(d, s, P) {
    const inSeason = new Set(d.season_teams.filter((x) => x.season_id === s.id).map((x) => x.team_id));
    const teamIds = d.teams.map((t) => t.id).filter((id) => inSeason.has(id));
    const raw = d.matches.filter((m) => m.season_id === s.id);
    const ids = new Set(raw.map((m) => m.id));
    const gm = L.goalsByMatch(d.goals.filter((g) => ids.has(g.match_id)));
    const settings = L.settingsOf(d.settings);
    const table = L.standings(teamIds, raw, gm, settings);
    const matches = L.resolveMatches(s, raw, gm, table);
    const roster = d.roster.filter((r) => r.season_id === s.id);
    return { teamIds, table, roster, list: L.scorers(matches, gm, P, table, Infinity, settings, roster), places: L.places(matches, gm) };
  }

  const card = (key, rest) => Object.assign({ id: cardId(key), key }, rest);
  // tajné karty (mythical): nie sú v buildCards → nemenia počty kariet, triedy ani chýbajúce karty
  // logo FULky, logo UFL (predchodca FULky) a zlaté logo verbistov (SVD); art = ktoré logo, poradie = poradie v kolekcii
  const MYTHICALS = [
    card("M:fulka", { kind: "myth", art: "ful", rarity: "mythical", name: "FULka", season: null, team_id: "" }),
    card("M:ufl", { kind: "myth", art: "ufl", rarity: "mythical", name: "UFLka", season: null, team_id: "" }),
    card("M:svd", { kind: "myth", art: "svd", rarity: "mythical", name: "VERBISTI", season: null, team_id: "" }),
  ];
  const MYTHICAL = MYTHICALS[0];

  function playerCards(s, st) {
    return st.list.map((x) => {
      const r = st.roster.find((y) => y.player_id === x.player_id) || {};
      return card(`p:${s.id}:${x.player_id}`, {
        kind: "player", rarity: rarityOf(x.pos, x.b), season: s, player_id: x.player_id, team_id: x.team_id,
        name: x.name, pos: x.pos, b: x.b, g: x.g, a: x.a, captain: !!r.captain, number: r.number == null ? null : r.number,
      });
    });
  }

  // tím: iba legendary karta s animovaným logom (statické epic karty tímov Lonzi zrušil 21. 11. 2026); bez animovaného loga žiadna
  function teamCards(team, s, st) {
    if (!team.logo_anim) return [];
    const row = st ? st.table.find((t) => t.id === team.id) : null;
    const place = st ? (st.places.find((p) => p.id === team.id) || {}).pos || null : null;
    const base = { kind: "team", season: s, team_id: team.id, name: team.name, pos: row && row.z ? row.pos : null, b: row ? row.b : 0, place };
    const sid = s ? s.id : "-";
    return [card(`T:${sid}:${team.id}`, Object.assign({ rarity: "legendary", anim: true }, base))];
  }

  // všetky karty z dát databázy; tím, ktorý nie je v žiadnej sezóne (napr. nový), má kartu bez sezóny
  function buildCards(d) {
    const P = Object.fromEntries(d.players.map((p) => [p.id, p]));
    const out = [];
    const inAny = new Set();
    d.seasons.forEach((s) => {
      const st = seasonStats(d, s, P);
      out.push(...playerCards(s, st));
      st.teamIds.forEach((id) => {
        inAny.add(id);
        out.push(...teamCards(d.teams.find((t) => t.id === id), s, st));
      });
    });
    d.teams.filter((t) => !inAny.has(t.id)).forEach((t) => out.push(...teamCards(t, null, null)));
    return out;
  }

  // poradie v kolekcii: vzácnosť → novšia sezóna (tím bez sezóny ako najnovší) → tímy pred hráčmi → priečka → meno
  function sortCards(cards) {
    const sortOf = (c) => (c.season ? c.season.sort || 0 : Infinity);
    return cards.slice().sort((x, y) => rank(y.rarity) - rank(x.rarity) || sortOf(y) - sortOf(x)
      || (x.kind === y.kind ? 0 : x.kind === "team" ? -1 : 1) || (x.pos || 99) - (y.pos || 99) || x.name.localeCompare(y.name, "sk"));
  }

  /* ---------- Balík ---------- */
  // trieda podľa šancí; minRank 1 = aspoň rare; prázdne triedy sa preskočia
  function rollRarity(pools, rng, minRank) {
    const opts = RARITY.slice(minRank || 0).filter((r) => pools[r].length);
    if (!opts.length) return null;
    let x = rng() * opts.reduce((sum, r) => sum + ODDS[r], 0);
    for (const r of opts) { x -= ODDS[r]; if (x < 0) return r; }
    return opts[opts.length - 1];
  }

  // 5 kariet (v jednom balíku sa karta neopakuje, kým je z čoho brať); aspoň jedna rare alebo lepšia;
  // zoradené od najbežnejšej, aby najlepšia prišla na koniec; myths = tajné karty (každá má šancu MYTH_ODDS v prvých 4 slotoch);
  // have = { idKarty: počet } hráča → v triede s šancou MISSING_BOOST karta, ktorú ešte nemá
  function openPack(cards, rng, myths, have) {
    const myth = [].concat(myths || []);
    const rnd = rng || Math.random;
    const pools = Object.fromEntries(RARITY.map((r) => [r, cards.filter((c) => c.rarity === r)]));
    const pick = [];
    for (let i = 0; i < PACK; i++) {
      if (myth.length && i < PACK - 1) {
        const x = rnd();
        if (x < (MYTH_ODDS / 100) * myth.length) { pick.push(myth[Math.floor(x / (MYTH_ODDS / 100))]); continue; }
      }
      const guarantee = i === PACK - 1 && pick.every((c) => c.rarity === "common");
      const r = (guarantee && rollRarity(pools, rnd, 1)) || rollRarity(pools, rnd, 0);
      if (!r) break;
      const unused = pools[r].filter((c) => !pick.includes(c));
      const missing = have ? unused.filter((c) => !(have[c.id] > 0)) : [];
      const from = missing.length && rnd() < MISSING_BOOST ? missing : unused.length ? unused : pools[r];
      pick.push(from[Math.floor(rnd() * from.length)]);
    }
    return pick.sort((x, y) => rank(x.rarity) - rank(y.rarity));
  }

  /* ---------- Uložený stav (localStorage) ---------- */
  // { d: "2026-11-21" deň posledného balíka, c: { idKarty: počet }, l: [ID kariet posledného balíka], w: 1 = získaný veniec (natrvalo) }
  function readSave(raw) {
    const ok = raw && typeof raw === "object";
    const c = {};
    if (ok && raw.c && typeof raw.c === "object") Object.keys(raw.c).forEach((k) => { if (raw.c[k] > 0) c[k] = Math.floor(raw.c[k]); });
    return { d: ok && typeof raw.d === "string" ? raw.d : "", c, l: ok && Array.isArray(raw.l) ? raw.l.filter((x) => typeof x === "string") : [], w: ok && raw.w === 1 ? 1 : 0 };
  }
  const canOpen = (save, today) => save.d !== today;
  // bonus = balík za výmenu → deň denného balíka sa nemení (dnešný sa dá otvoriť aj potom)
  function addPack(save, ids, today, bonus) {
    const c = Object.assign({}, save.c);
    ids.forEach((id) => { c[id] = (c[id] || 0) + 1; });
    return { d: bonus ? save.d : today, c, l: ids.slice(), w: save.w ? 1 : 0 };
  }
  // karta na výmenu: hráč ju má aspoň 6× (najviac kusov, pri zhode najbežnejšia); cards = známe karty (zmazané sa nerátajú)
  function tradeCard(cards, save) {
    const ok = cards.filter((c) => (save.c[c.id] || 0) > TRADE);
    return ok.sort((x, y) => save.c[y.id] - save.c[x.id] || rank(x.rarity) - rank(y.rarity))[0] || null;
  }
  // výmena: 5 kusov karty preč (jeden ostane), balík sa potom otvorí cez addPack(…, bonus)
  function spend(save, id) {
    if (!((save.c[id] || 0) > TRADE)) return save;
    return Object.assign({}, save, { c: Object.assign({}, save.c, { [id]: save.c[id] - TRADE }) });
  }
  // celá kolekcia: hráč má všetky karty z dát (tajné sa nerátajú, tie v cards nie sú) → veniec „Elite Ball Knowledge“
  const complete = (cards, save) => cards.length > 0 && cards.every((c) => (save.c[c.id] || 0) > 0);

  /* ---------- Hráč dňa ---------- */
  // dátum "2026-11-21" → poradové číslo dňa
  const dayNumber = (date) => { const [y, m, d] = date.split("-").map(Number); return Math.floor(Date.UTC(y, m - 1, d) / 864e5); };
  const nextDay = (date) => new Date((dayNumber(date) + 1) * 864e5).toISOString().slice(0, 10);

  // hráči v pevnom „zamiešanom“ poradí; každý deň ďalší → každý príde na rad raz za N dní, pre všetkých rovnako
  function playerOfDay(players, date) {
    if (!players.length) return null;
    const order = players.slice().sort((x, y) => hash(`fulka:${x.id}`) - hash(`fulka:${y.id}`) || (x.id < y.id ? -1 : 1));
    return order[dayNumber(date) % order.length];
  }

  // modlitba dňa: každý deň náhodná z n, ale nikdy nie tá istá ako včera; pre všetkých rovnaká (náhoda = hash dátumu).
  // Ráta sa deň po dni od pevného začiatku, aby „včerajšia“ bola vždy tá, ktorá sa naozaj ukázala.
  const PRAYER_START = "2026-11-01";
  function prayerOfDay(n, date) {
    if (n < 2) return 0;
    const start = dayNumber(PRAYER_START);
    const end = dayNumber(date);
    let p = hash(`fulka-modlitba:${PRAYER_START}`) % n;
    for (let d = start + 1; d <= end; d++) {
      const k = hash(`fulka-modlitba:${d}`) % (n - 1); // jedna zo zvyšných n − 1
      p = k >= p ? k + 1 : k;
    }
    return end < start ? hash(`fulka-modlitba:${end}`) % n : p;
  }

  // karta hráča dňa: z najnovšej sezóny, v ktorej hrá (pripravovaná sezóna až keď inej niet – ešte nemá body)
  function latestCard(cards, playerId) {
    const mine = cards.filter((c) => c.kind === "player" && c.player_id === playerId);
    const soon = (c) => (c.season.state === "soon" ? 1 : 0);
    return mine.sort((x, y) => soon(x) - soon(y) || (y.season.sort || 0) - (x.season.sort || 0))[0] || null;
  }

  /* ---------- Náklon telefónu (gyroskop) ---------- */
  // Uhly alpha/beta/gamma sa nedajú odčítať priamo: pri telefóne postavenom zvislo (beta okolo 90°, napr. v ľahu) gamma skáče o desiatky stupňov
  // aj pri malom pohybe hore-dole (tzv. gimbal lock). Preto sa poloha telefónu zapíše ako kvaternión (otočenie v 3D bez skokov)
  // a náklon karty = otočenie od „rovno“ (základ) v osiach telefónu.
  const GYRO_TAU = 0.8; // s; za koľko sa základ prispôsobí novej polohe (~2 s na takmer celú cestu)
  const GYRO_LEASH = 24; // stupne; ďalej od základu karta nejde – základ sa potiahne (ľahnutie si, otočenie telefónu → bez skoku a hneď späť)
  const RAD = Math.PI / 180;
  const qmul = (p, q) => [
    p[0] * q[0] - p[1] * q[1] - p[2] * q[2] - p[3] * q[3],
    p[0] * q[1] + p[1] * q[0] + p[2] * q[3] - p[3] * q[2],
    p[0] * q[2] - p[1] * q[3] + p[2] * q[0] + p[3] * q[1],
    p[0] * q[3] + p[1] * q[2] - p[2] * q[1] + p[3] * q[0],
  ];
  const qconj = (q) => [q[0], -q[1], -q[2], -q[3]];
  const qaxis = (i, deg) => { const q = [Math.cos(deg * RAD / 2), 0, 0, 0]; q[i] = Math.sin(deg * RAD / 2); return q; };

  // deviceorientation (stupne) → kvaternión [w, x, y, z]: otočenie okolo z o alpha, potom x o beta, potom y o gamma (podľa špecifikácie)
  const orientQuat = (alpha, beta, gamma) => qmul(qmul(qaxis(3, alpha || 0), qaxis(1, beta)), qaxis(2, gamma));

  // jeden krok: základ (kvaternión alebo null), nová poloha q, dt = sekundy od minulého merania →
  // { base, x, y }: x = náklon doľava/doprava (okolo dlhej osi telefónu), y = dopredu/dozadu (okolo krátkej osi), v stupňoch
  function gyroTilt(base, q, dt) {
    if (!base || !(dt <= 1)) return { base: q, x: 0, y: 0 }; // prvé meranie alebo dlhá prestávka (iná karta, návrat na stránku) → rovno
    if (base[0] * q[0] + base[1] * q[1] + base[2] * q[2] + base[3] * q[3] < 0) q = q.map((v) => -v); // q a −q je tá istá poloha
    const k = 1 - Math.exp(-dt / GYRO_TAU);
    let b = base.map((v, i) => v + (q[i] - v) * k);
    const n = Math.hypot(...b);
    b = b.map((v) => v / n);
    let d = qmul(qconj(b), q); // otočenie od základu v osiach telefónu
    if (d[0] < 0) d = d.map((v) => -v);
    const s = Math.hypot(d[1], d[2], d[3]);
    let angle = 2 * Math.atan2(s, d[0]) / RAD;
    if (angle > GYRO_LEASH) {
      const f = Math.sin(GYRO_LEASH * RAD / 2) / s;
      d = [Math.cos(GYRO_LEASH * RAD / 2), d[1] * f, d[2] * f, d[3] * f];
      b = qmul(q, qconj(d)); // základ tesne za telefónom
      angle = GYRO_LEASH;
    }
    const m = s > 1e-9 ? angle / Math.hypot(d[1], d[2], d[3]) : 0;
    return { base: b, x: d[2] * m, y: d[1] * m };
  }

  const Cards = {
    RARITY, RARITY_NAME, ODDS, TIERS, PACK, MYTH_ODDS, MISSING_BOOST, TRADE, PRAYER_NAMES, MYTHICAL, MYTHICALS,
    hash, cardId, rarityOf, buildCards, sortCards, rollRarity, openPack,
    readSave, canOpen, addPack, tradeCard, spend, complete, dayNumber, nextDay, playerOfDay, latestCard, prayerOfDay,
    GYRO_TAU, GYRO_LEASH, orientQuat, gyroTilt,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = Cards;
  else window.Cards = Cards;
})();
