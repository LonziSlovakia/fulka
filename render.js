/* Verejný web FULky: vykreslí sezónu z dát v databáze podľa návrhu „Shard“.
   Stav stránky (vybraná sezóna, rozbalený zápas, otvorené menu) je v `state`; pri každej zmene
   sa celé #app vykreslí nanovo. Výpočty (tabuľka, body, playoff) robí logic.js. */
(() => {
  "use strict";
  const L = window.Logic;
  const U = window.Upece;
  const app = document.getElementById("app");
  const state = { data: null, season: new URLSearchParams(location.search).get("sezona"), open: undefined, menu: false, photos: true, layout: "wide", allPlayers: false, upAll: false };

  /* ---------- Drobnosti ---------- */
  const STAGE = { SF1: "Semifinále 1", SF2: "Semifinále 2", B3: "O 3. miesto", F: "Finále" };
  const TAG = { done: "Koniec", next: "Najbližší", tbd: "Bez termínu", moved: "Presunutý", plan: "Naplánovaný" };
  const NOTEAM = { id: "", name: "?", pre: "", c: "#2A2A2A", d: "#111111", ink: "#FFFFFF", svg: "assets/logos/ful.svg", gif: "assets/logos/ful.svg" };
  const ZIG = '<svg aria-hidden="true" width="132" height="18" viewBox="0 0 132 18"><polyline points="0,15 11,3 22,15 33,3 44,15 55,3 66,15 77,3 88,15 99,3 110,15 121,3 132,15" fill="none" stroke="#FFFFFF" stroke-width="3"></polyline></svg>';
  const ZIG_SM = '<svg aria-hidden="true" width="88" height="14" viewBox="0 0 88 14"><polyline points="0,12 8,2 16,12 24,2 32,12 40,2 48,12 56,2 64,12 72,2 80,12 88,2" fill="none" stroke="#FFFFFF" stroke-width="2.5"></polyline></svg>';
  const chev = (size = 12) => `<svg class="chev" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"></path></svg>`;
  const { ghost, ld } = window.Photos; // silueta a načítavanie fotiek (photos.js)
  const rail = (color) => `<svg aria-hidden="true" viewBox="0 0 20 120" preserveAspectRatio="none"><polyline points="10,0 3,10 17,20 3,30 17,40 3,50 17,60 3,70 17,80 3,90 17,100 3,110 10,120" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke"></polyline></svg>`;

  const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (ch) => ESC[ch]);
  const col = (c, fallback) => (/^#[0-9a-f]{3,8}$/i.test(c || "") ? c : fallback);
  const vars = (t) => `--c:${t.c};--d:${t.d};--ink:${t.ink}`;
  const plural = (n, one, few, many) => (n === 1 ? one : n >= 2 && n <= 4 ? few : many);
  const today = () => L.localParts(Date.now()).date;

  /* ---------- Dáta pre vykreslenie ---------- */
  function teamsOf(d) {
    const T = {};
    d.teams.forEach((t) => {
      T[t.id] = {
        id: t.id, name: t.name, pre: t.venue, abbr: t.abbr,
        c: col(t.color, "#888888"), d: col(t.color_dark, "#333333"), ink: col(t.ink, "#FFFFFF"),
        svg: t.logo || NOTEAM.svg, gif: t.logo_anim || t.logo || NOTEAM.svg,
      };
    });
    return T;
  }
  const playersOf = (d) => Object.fromEntries(d.players.map((p) => [p.id, p]));

  // všetko, čo treba o jednej sezóne: zápasy s doplneným playoff, góly, tabuľka, hráči
  function seasonView(d, s, P) {
    const inSeason = new Set(d.season_teams.filter((x) => x.season_id === s.id).map((x) => x.team_id));
    const teamIds = d.teams.map((t) => t.id).filter((id) => inSeason.has(id));
    const raw = d.matches.filter((m) => m.season_id === s.id);
    const ids = new Set(raw.map((m) => m.id));
    const gm = L.goalsByMatch(d.goals.filter((g) => ids.has(g.match_id)));
    const settings = L.settingsOf(d.settings);
    const table = L.standings(teamIds, raw, gm, settings);
    const matches = L.resolveMatches(s, raw, gm, table);
    const rounds = L.rounds(matches);
    return {
      s, teamIds, matches, gm, settings, table, rounds,
      po: L.playoff(s, raw, gm, table),
      top: L.scorers(matches, gm, P, table, 10, settings),
      all: L.scorers(matches, gm, P, table, Infinity, settings, d.roster.filter((r) => r.season_id === s.id)), // „Všetci hráči“ aj bez bodu
      roster: d.roster.filter((r) => r.season_id === s.id),
      doneRounds: rounds.filter((r) => r.matches.every((m) => m.status === "done")).length,
      champ: L.champion(matches, gm),
      places: L.places(matches, gm),
    };
  }

  // zápas → tímy, skóre, víťaz
  function sides(m, c) {
    const H = c.T[m.home_id] || NOTEAM;
    const A = c.T[m.away_id] || NOTEAM;
    const goals = c.v.gm[m.id] || [];
    const sc = L.score(goals);
    const done = L.isPlayed(m);
    const w = L.winner(m, goals);
    return { H, A, hs: sc.h, as: sc.a, done, hw: !!w && w === m.home_id, aw: !!w && w === m.away_id, draw: done && !w };
  }
  const label = (m) => (m.stage === "R" ? `Kolo ${m.round}` : STAGE[m.stage]);
  const week = (m) => (m.window_from ? `Týždeň ${L.weekLabel(m.window_from, m.window_to)}` : "");
  const dayLabel = (m) => (m.starts_at ? L.shortDate(L.matchDate(m)) : week(m));
  const photo = (p, key) => (state.photos && p && p[key] ? window.DB.photoUrl(p[key]) : "");

  /* Fotky, rozloženie a Z UPeCe: podľa nastavení z adminu, ale adresa ich vie dočasne prepnúť
     na porovnanie (?fotky=ano|nie, ?rozlozenie=uzke|siroke, ?upece=ano|nie), nič sa tým neukladá. */
  const URLP = new URLSearchParams(location.search);
  function viewOptions(settings) {
    const f = URLP.get("fotky");
    const lay = URLP.get("rozlozenie");
    state.photos = f === "ano" ? true : f === "nie" ? false : settings.photos !== false;
    state.layout = lay === "uzke" ? "narrow" : lay === "siroke" ? "wide" : settings.layout === "narrow" ? "narrow" : "wide";
    const up = URLP.get("upece");
    state.upece = up === "ano" ? true : up === "nie" ? false : settings.upece !== false;
    document.documentElement.dataset.layout = state.layout;
  }

  // rozbalený zápas: kým ho nikto nezavrel, v prebiehajúcej sezóne je otvorený posledný výsledok
  function openId(c) {
    if (state.open !== undefined) return state.open;
    if (c.cur.state !== "live") return null;
    const played = c.v.matches.filter(L.isPlayed).sort(L.byTime);
    return played.length ? played[played.length - 1].id : null;
  }

  const secHead = (title, hint, extra) =>
    `<div class="sec-head"><h2>${title}</h2>${ZIG}${hint ? `<span class="sec-hint">${hint}</span>` : ""}${extra || ""}</div>`;

  /* ---------- Spoločné kúsky ---------- */
  function goalsList(m, c) {
    const gs = c.v.gm[m.id] || [];
    if (!gs.length) return `<div class="goals none">${L.isPlayed(m) ? "Zápas skončil bez gólov." : "Góly ešte nie sú zapísané."}</div>`;
    const rows = L.goalTimeline(gs, c.P).map((g) => {
      const t = c.T[g.side === "h" ? m.home_id : m.away_id] || NOTEAM;
      return `<div class="goal" style="${vars(t)}"><span class="sc">${g.score}</span><img src="${esc(t.svg)}" alt="${esc(t.name)}">`
        + `<span class="who"><b>${esc(g.scorer)}</b>${g.assist ? ` <span>(${esc(g.assist)})</span>` : ""}</span></div>`;
    });
    return `<div class="goals">${rows.join("")}</div>`;
  }

  function avatar(p, t, small) {
    const src = photo(p, "photo_face");
    // iniciály sú tam vždy; fotka ich prekryje, až keď sa načíta
    const inner = `${src ? `<img class="${ld(src)}" src="${esc(src)}" alt="" loading="lazy">` : ""}<span>${esc(L.initials(p ? p.name : "?"))}</span>`;
    return `<span class="av${small ? " sm" : ""}" style="${vars(t || NOTEAM)}">${inner}</span>`;
  }

  /* ---------- Hlavička a výber sezóny ---------- */
  const STATE = {
    live: { status: "Prebieha", chipBg: "#FFFFFF", chipFg: "#050505", chipBd: "#FFFFFF", line: "solid", dot: "#3DDC84", dotBd: "#3DDC84" },
    done: { status: "Skončená", chipBg: "transparent", chipFg: "#BDBDBD", chipBd: "#5A5A5A", line: "solid", dot: "#9A9A9A", dotBd: "#9A9A9A" },
    soon: { status: "Pripravujeme", chipBg: "transparent", chipFg: "#FFFFFF", chipBd: "#FFFFFF", line: "dashed", dot: "transparent", dotBd: "#FFFFFF" },
  };
  const NAV = {
    live: [["#vysledky", "Výsledky"], ["#rozpis", "Rozpis"], ["#tabulka", "Tabuľka"], ["#hraci", "Hráči"], ["#playoff", "Playoff"], ["#timy", "Tímy"]],
    done: [["#sampion", "Šampión"], ["#poradie", "Poradie"], ["#tabulka", "Tabuľka"], ["#playoff", "Playoff"], ["#vysledky", "Výsledky"], ["#hraci", "Hráči"], ["#timy", "Tímy"]],
    soon: [],
  };

  // veniec z hry (/hra/): hráč má celú kolekciu kariet → okolo loga v hlavičke (iba v jeho prehliadači);
  // (natrvalo – w: 1 v localStorage fulka-hra-v1 sa už nezmaže, ani keď pribudnú nové karty)
  function hasWreath() {
    try { return (JSON.parse(window.localStorage.getItem("fulka-hra-v1")) || {}).w === 1; } catch (e) { return false; }
  }

  function header(c) {
    const s = c.cur;
    const st = STATE[s.state];
    const nav = NAV[s.state].map(([href, txt]) => `<a href="${href}">${txt}</a>`).join("");
    return `<header class="top"><div class="wrap top-in">
      <a class="brand${hasWreath() ? " wreath" : ""}" href="#top" data-act="home" ><img src="assets/logos/ful-mark-160.webp" alt="" width="52" height="52">
        <span class="brand-name"><b>FULka</b><small>Florbalová Upece Liga</small></span></a>
      <button type="button" class="season-btn" data-act="menu" aria-expanded="${state.menu}" aria-label="Vybrať sezónu, teraz ${esc(s.name)}">
        <span class="dot" aria-hidden="true" style="background:${st.dot};border:1px ${st.line} ${st.dotBd}"></span>${esc(s.name)}${chev(14)}</button>
      <nav class="nav" aria-label="Hlavná navigácia"><a class="nav-hra" href="hra/">Hráč dňa</a>${nav}
        <button type="button" class="nav-season" data-act="menu" aria-expanded="${state.menu}">Sezóny</button></nav>
    </div></header>`;
  }

  function seasonBlurb(s, sv, T) {
    if (s.state === "done") {
      const ch = sv.champ && T[sv.champ];
      return ch ? `Skončená · šampión ${ch.pre} ${ch.name}`.replace("  ", " ") : "Skončená";
    }
    if (s.state === "soon") return "Pripravujeme · draft a termíny čoskoro";
    const n = sv.doneRounds;
    const total = sv.rounds.length;
    if (!n) return "Prebieha · prvé kolo čoskoro";
    return `Prebieha · odohrané ${n} ${plural(n, "kolo", "kolá", "kôl")} ${[4, 6, 7].includes(total) ? "zo" : "z"} ${total}`;
  }

  function seasonMenu(c) {
    const cards = c.seasons.map((s) => {
      const sv = s.id === c.cur.id ? c.v : seasonView(c.d, s, c.P);
      const st = STATE[s.state];
      const ch = s.state === "done" && sv.champ ? c.T[sv.champ] : null;
      const shard = s.state === "live" ? "linear-gradient(160deg, #FFFFFF, #6A6A6A)"
        : s.state === "done" ? `linear-gradient(160deg, ${ch ? ch.c : "#5A5A5A"}, ${ch ? ch.d : "#1E1E1E"})`
          : "repeating-linear-gradient(115deg, #2E2E2E 0 6px, #141414 6px 12px)";
      return `<button type="button" class="season-card" data-act="season" data-id="${esc(s.id)}" aria-pressed="${s.id === c.cur.id}">
        <span class="shard" aria-hidden="true" style="background:${shard}"></span>
        ${ch ? `<img class="logo" src="${esc(ch.svg)}" alt="">` : ""}
        <span class="chip" style="background:${st.chipBg};color:${st.chipFg};border:1px ${st.line} ${st.chipBd}"><i aria-hidden="true" style="background:${st.dot}"></i>${st.status}</span>
        <span class="name">${esc(s.name)}</span>
        <span class="blurb">${esc(seasonBlurb(s, sv, c.T))}</span></button>`;
    });
    return `<section class="seasons" aria-label="Výber sezóny"><div class="wrap seasons-in">
      <div class="sec-head" style="margin:0"><h2 class="small">Sezóny</h2>${ZIG_SM}<span class="sec-hint">Vyber sezónu — skončené ostávajú v archíve</span></div>
      <div class="seasons-grid">${cards.join("")}</div></div></section>`;
  }

  /* ---------- Banner: najbližšie zápasy ---------- */
  const BANNER_SIZE = {
    2: { minCol: "420px", logo: "clamp(84px, 10cqi, 150px)", name: "clamp(20px, 2.6cqi, 34px)", time: "clamp(40px, 5cqi, 68px)" },
    3: { minCol: "340px", logo: "clamp(72px, 7.5cqi, 112px)", name: "clamp(18px, 2cqi, 26px)", time: "clamp(34px, 3.6cqi, 50px)" },
    4: { minCol: "270px", logo: "clamp(64px, 6cqi, 92px)", name: "clamp(16px, 1.7cqi, 22px)", time: "clamp(30px, 3cqi, 42px)" },
  };

  function bannerKicker(ups) {
    const rs = Array.from(new Set(ups.filter((m) => m.stage === "R").map((m) => m.round)));
    const parts = rs.length ? [rs.length === 1 ? `Kolo ${rs[0]}` : `Kolá ${rs.join(", ")}`] : [];
    ups.filter((m) => m.stage !== "R").forEach((m) => parts.push(STAGE[m.stage]));
    return `${ups.length === 1 ? "Najbližší zápas" : "Najbližšie zápasy"} · ${parts.join(" · ")}`;
  }

  // spoločný deň (alebo týždeň) hore nad kartami, ak ho majú všetky zápasy rovnaký
  function bannerDay(ups, c) {
    const key = (m) => (m.starts_at ? L.matchDate(m) : `${m.window_from}|${m.window_to}`);
    if (!ups.every((m) => key(m) === key(ups[0]))) return null;
    const f = ups[0];
    if (f.starts_at) return { dn: L.dayName(L.matchDate(f)), big: L.dShort(L.matchDate(f)), note: c.v.settings.bannerNote ?? "po sv. omši", week: false };
    return { dn: "Týždeň", big: L.weekLabel(f.window_from, f.window_to), note: "termín sa doplní", week: true };
  }

  function matchNotes(m, withTbd) {
    return [
      m.moved && m.orig_starts_at ? `Presunutý · pôvodne ${L.slot(m.orig_starts_at)}` : "",
      m.note || "",
      withTbd && !m.starts_at ? "termín sa doplní" : "",
    ].filter(Boolean).map(esc).join(" · ");
  }

  function banner(c) {
    const ups = L.nextMatches(c.v.matches, c.v.settings.bannerCount);
    if (!ups.length) return "";
    const day = bannerDay(ups, c);
    const kicker = esc(bannerKicker(ups));
    return ups.length === 1 ? heroSingle(ups[0], c, day, kicker) : heroMulti(ups, c, day, kicker);
  }

  function heroSingle(m, c, day, kicker) {
    const { H, A } = sides(m, c);
    const team = (t) => `<div class="side" style="gap:10px"><img src="${esc(t.svg)}" alt="${esc(t.name)}" style="width:clamp(110px, 22cqi, 260px);height:clamp(110px, 22cqi, 260px);filter:drop-shadow(0 14px 22px rgba(0,0,0,0.45))">
      <span class="tname" style="padding:4px 14px;--ts:clamp(24px, 4.4cqi, 56px)">${esc(t.name)}</span></div>`;
    const notes = matchNotes(m, false);
    return `<section class="hero" aria-label="Najbližší zápas">
      <div class="fill" aria-hidden="true" style="background:linear-gradient(150deg, ${H.c} 0%, ${H.d} 70%)"></div>
      <div class="fill" aria-hidden="true" style="background:linear-gradient(150deg, ${A.c} 0%, ${A.d} 80%);clip-path:polygon(58% 0, 100% 0, 100% 100%, 42% 100%, 51% 63%, 45.5% 59%, 55% 28%, 49.5% 24%)"></div>
      <div class="fill stripes" aria-hidden="true"></div>
      <div class="fill" aria-hidden="true" style="background:linear-gradient(180deg, rgba(5,5,5,0) 50%, rgba(5,5,5,0.85) 100%)"></div>
      <div class="wrap hero-in" style="padding-top:40px;padding-bottom:64px">
        <span class="kicker dark">${kicker}</span>
        <div class="vs3" style="gap:clamp(8px, 2cqi, 32px)">${team(H)}
          <div class="hero-c">
            <span class="fc upper" style="font-weight:800;font-size:clamp(16px, 2cqi, 24px);letter-spacing:0.2em">${esc(day.dn)}</span>
            <span class="fc" style="font-weight:900;font-size:${day.week ? "clamp(32px, 5cqi, 64px)" : "clamp(44px, 9cqi, 120px)"};line-height:0.82;transform:skewX(-8deg)">${esc(day.big)}</span>
            ${m.starts_at ? `<span class="fc" style="font-weight:900;font-size:clamp(28px, 4.4cqi, 56px);line-height:1">${L.matchTime(m)}</span>` : ""}
            <span class="note" style="color:#EDEDED">${esc(day.note)}</span>
          </div>${team(A)}</div>
        ${notes ? `<span class="mnote">${notes}</span>` : ""}
      </div><div class="teeth" aria-hidden="true"></div></section>`;
  }

  function heroMulti(ups, c, day, kicker) {
    const sz = BANNER_SIZE[Math.min(4, ups.length)];
    const team = (t) => `<div class="side"><img src="${esc(t.svg)}" alt="${esc(t.name)}" style="width:${sz.logo};height:${sz.logo}"><span class="tname" style="--ts:${sz.name}">${esc(t.name)}</span></div>`;
    const cards = ups.map((m, i) => {
      const { H, A } = sides(m, c);
      const notes = matchNotes(m, !day);
      return `<article class="mcard${i === 0 ? " first" : ""}" style="--c:${H.c};--d:${H.d};--ac:${A.c};--ad:${A.d}">
        <div class="fill grad" aria-hidden="true"></div><div class="fill grad away" aria-hidden="true"></div>
        <div class="fill stripes" aria-hidden="true"></div><div class="fill fade" aria-hidden="true"></div>
        <div class="mcard-in"><span class="kicker dark sm">${esc(day ? `${i + 1}. zápas` : dayLabel(m))}</span>
          <div class="vs3" style="margin-top:auto">${team(H)}
            <div class="mid"><span class="time" style="font-size:${sz.time}">${m.starts_at ? L.matchTime(m) : "vs"}</span><span class="sub">${esc(label(m))}</span></div>
          ${team(A)}</div>
          ${notes ? `<span class="mnote">${notes}</span>` : ""}</div></article>`;
    });
    const head = day ? `<div class="hero-day"><span class="dn">${esc(day.dn)}</span><span class="big"${day.week ? ' style="font-size:clamp(36px, 5cqi, 72px)"' : ""}>${esc(day.big)}</span><span class="note">${esc(day.note)}</span></div>` : "";
    return `<section class="hero" aria-label="Najbližšie zápasy">
      <div class="fill" aria-hidden="true" style="background:linear-gradient(160deg, #161616 0%, #050505 60%)"></div>
      <div class="fill stripes-light" aria-hidden="true"></div>
      <div class="wrap hero-in"><span class="kicker">${kicker}</span>${head}
        <div class="cards" style="grid-template-columns:repeat(auto-fit, minmax(min(100%, ${sz.minCol}), 1fr))">${cards.join("")}</div>
      </div><div class="teeth" aria-hidden="true"></div></section>`;
  }

  /* ---------- Výsledky ---------- */
  function resultCard(m, c, open) {
    const x = sides(m, c);
    const isOpen = open === m.id;
    const W = x.hw ? x.H : x.A;
    const shard = x.draw ? "" : `<span class="shard" aria-hidden="true" style="${vars(W)};clip-path:${x.hw ? "polygon(0 0, 50% 0, 30% 100%, 0 100%)" : "polygon(70% 0, 100% 0, 100% 100%, 50% 100%)"}"></span>`;
    const team = (t, win) => {
      const lost = !win && !x.draw;
      return `<span class="res-side"><img src="${esc(win ? t.gif : t.svg)}" alt="${esc(t.name)}"${lost ? ' class="lose"' : ""}><span${lost ? ' class="lose-ink"' : ""}>${esc(t.name)}</span></span>`;
    };
    const num = (n, win) => `<span style="color:${win || x.draw ? "#FFFFFF" : "#7A7A7A"}">${n}</span>`;
    return `<article class="res${isOpen ? " open" : ""}">
      <button type="button" class="res-btn" data-act="open" data-id="${esc(m.id)}" aria-expanded="${isOpen}">${shard}
        <span class="res-row">${team(x.H, x.hw)}<span class="res-score">${num(x.hs, x.hw)}<span class="colon">:</span>${num(x.as, x.aw)}</span>${team(x.A, x.aw)}</span>
        <span class="res-foot"><span>${esc(label(m))} · ${esc(dayLabel(m))}</span><span class="tg">${isOpen ? "Skryť góly" : "Góly"}${chev()}</span></span>
      </button>${isOpen ? goalsList(m, c) : ""}</article>`;
  }

  function results(c, open) {
    const played = c.v.matches.filter(L.isPlayed).sort(L.byTime).reverse();
    const body = played.length ? `<div class="results">${played.map((m) => resultCard(m, c, open)).join("")}</div>`
      : '<p class="empty">Zatiaľ sa nehralo. Výsledky sa tu ukážu hneď po prvom zápase.</p>';
    return `<section id="vysledky" class="sec" style="padding-top:56px">${secHead("Výsledky", played.length ? "Klikni na zápas a uvidíš, kto dal góly" : "")}${body}</section>`;
  }

  /* ---------- Rozpis ---------- */
  function scheduleRow(m, c, nextId) {
    const x = sides(m, c);
    const st = L.matchState(m, nextId);
    const weekOk = !m.starts_at && !!m.window_to && m.window_to >= today();
    const when = m.starts_at ? L.slot(m.starts_at) : weekOk ? week(m) : "Termín sa hľadá";
    const warn = st === "moved" || (!m.starts_at && !weekOk);
    const lines = [];
    if (m.orig_starts_at && (m.moved || !m.starts_at)) lines.push(`<small>pôvodne <s>${esc(L.slot(m.orig_starts_at))}</s></small>`);
    if (weekOk) lines.push("<small>termín sa doplní</small>");
    if (m.note) lines.push(`<small class="note">${esc(m.note)}</small>`);
    const team = (t, win, home) => {
      const lost = x.done && !win && !x.draw;
      const img = `<img src="${esc(win ? t.gif : t.svg)}" alt="">`;
      const name = `<span>${esc(t.name)}</span>`;
      return `<div class="row-team${home ? " h" : ""}"${lost ? ' style="opacity:0.4"' : ""}>${home ? name + img : img + name}</div>`;
    };
    const mid = x.done ? `${x.hs}:${x.as}` : !m.starts_at && !weekOk ? "?" : "vs";
    return `<div class="row"><span class="rail" aria-hidden="true" style="--hc:${x.H.c};--ac:${x.A.c}"></span><div class="row-in">
      <div class="row-teams">${team(x.H, x.hw, true)}<span class="row-mid${x.done ? " done" : ""}">${mid}</span>${team(x.A, x.aw, false)}</div>
      <div class="row-when"><span class="t${warn ? " warn" : ""}">${esc(when)}</span>${lines.join("")}<span class="tag ${st}">${TAG[st]}</span></div>
    </div></div>`;
  }

  function schedule(c) {
    if (!c.v.rounds.length) return "";
    const next = L.nextMatches(c.v.matches, 1)[0];
    const nextK = next && next.stage === "R" ? next.round : null;
    const rows = c.v.rounds.map((r) => {
      const past = r.matches.every((m) => m.status === "done");
      return `<div class="round${past ? " past" : ""}">
        <div class="round-date"><span class="d">${r.date ? L.dShort(r.date) : "?"}</span><span class="w">${r.date ? (r.exact ? L.dayName(r.date) : "týždeň") : ""}</span>${rail(past ? "#2E2E2E" : "#FFFFFF")}</div>
        <div class="round-body"><div class="round-title"><b>Kolo ${r.round}</b>${r.round === nextK ? '<span class="badge">Najbližšie</span>' : ""}</div>
          ${r.matches.map((m) => scheduleRow(m, c, next && next.id)).join("")}</div></div>`;
    });
    const legend = '<span class="legend"><span><i aria-hidden="true" style="background:#FFB020"></i>presunutý</span><span><i aria-hidden="true" style="border:1px dashed #FFFFFF"></i>bez termínu</span></span>';
    return `<section id="rozpis" class="sec">${secHead("Rozpis", "", legend)}<div class="rounds">${rows.join("")}</div></section>`;
  }

  /* ---------- Tabuľka ---------- */
  function tableRows(c) {
    const head = '<div class="tbl-row tbl-head"><span></span><span style="padding-left:16px;text-align:left">Tím</span><span>Z</span><span>V</span><span>R</span><span>P</span><span>Skóre</span><span>+/-</span><span class="b">Body</span></div>';
    const rows = c.v.table.map((s) => {
      const t = c.T[s.id] || NOTEAM;
      return `<div class="tbl-row tbl-body" style="${vars(t)}"><span class="pos">${s.pos}</span>
        <span class="tbl-team"><img src="${esc(t.svg)}" alt=""><span><b>${esc(t.name)}</b><small>${esc(t.pre)}</small></span></span>
        <span>${s.z}</span><span>${s.v}</span><span>${s.r}</span><span>${s.p}</span>
        <span class="soft">${s.gf}:${s.ga}</span><span class="soft">${s.diff > 0 ? "+" : ""}${s.diff}</span><span class="pts">${s.b}</span></div>`;
    });
    return `<div class="tbl-scroll"><div class="tbl">${head}${rows.join("")}</div></div>`;
  }

  function table(c, title, hint, foot) {
    if (!c.v.table.length) return "";
    return `<section id="tabulka" class="sec" style="padding-top:${foot ? 56 : 64}px">${secHead(title, hint)}${tableRows(c)}${foot ? `<p class="foot-note">${foot}</p>` : ""}</section>`;
  }

  function liveTableNote(c) {
    const s = c.v.settings;
    const four = c.v.teamIds.length === 4 ? " · do playoff idú všetky štyri tímy, poradie určí dvojice semifinále" : "";
    const order = L.validOrder(s.tableOrder, L.TABLE_CRITERIA, L.DEFAULTS.tableOrder).map((k) => L.TABLE_CRITERIA[k].toLowerCase());
    const tie = order.length ? ` · pri rovnosti bodov: ${order.join(" → ")}` : "";
    return `Výhra ${s.pointsWin} b · remíza ${s.pointsDraw} b${tie}${four}.`;
  }

  /* ---------- Hráči ---------- */
  function podiumCard(x, c) {
    const t = c.T[x.team_id] || NOTEAM;
    const p = c.P[x.player_id];
    const head = photo(p, "photo_head");
    const pic = head ? `<img class="photo ${ld(head)}" src="${esc(head)}" alt="${esc(x.name)}">${ghost("right:5%;width:48%", true)}`
      : `${ghost("right:5%;width:48%")}${state.photos ? '<span class="soon">Fotka čoskoro</span>' : ""}`;
    return `<article class="pod"><div class="shard grad-160" aria-hidden="true" style="${vars(t)}"></div><div class="shard stripes" aria-hidden="true"></div>${pic}
      <span class="outline-num" style="font-size:64px">${x.pos}</span>
      <span class="pod-info"><span class="pod-team"><img src="${esc(t.svg)}" alt="">${esc(t.name)}</span>
        <span class="pod-name">${esc(x.name)}</span>
        <span class="pod-stat">${x.g} G · ${x.a} A · ${x.z} ${plural(x.z, "zápas", "zápasy", "zápasov")}</span>
        <span class="pod-pts">${x.b}<small>B</small></span></span></article>`;
  }

  function playerRows(list, c, withZ) {
    return list.map((x) => {
      const t = c.T[x.team_id] || NOTEAM;
      return `<div class="ptbl-row"><span class="n">${x.pos}</span>
        <span class="pl">${avatar(c.P[x.player_id], t)}<b>${esc(x.name)}</b><img src="${esc(t.svg)}" alt="${esc(t.name)}"></span>
        ${withZ ? `<span class="soft">${x.z}</span>` : ""}<span>${x.g}</span><span>${x.a}</span><span class="pts">${x.b}</span></div>`;
    }).join("");
  }

  // riadok na konci tabuľky: ＋ rozbalí všetkých hráčov sezóny (aj bez bodu), − ich znova skryje
  function moreRow(c) {
    const extra = c.v.all.length - c.v.top.length;
    if (extra <= 0) return "";
    const open = state.allPlayers;
    return `<button type="button" class="ptbl-more" data-act="allPlayers" aria-expanded="${open}"><span class="pm" aria-hidden="true">${open ? "−" : "+"}</span>
      ${open ? "Skryť, ukázať iba top 10" : `Všetci hráči sezóny <span class="cnt">(${c.v.all.length})</span>`}</button>`;
  }
  const shownPlayers = (c) => (state.allPlayers ? c.v.all : c.v.top);
  // hráči od priečky from + tlačidlo; rozbalený zoznam má „−“ aj na mieste, kde bolo „＋“ (za top 10), aj na konci
  function playerList(c, from, withZ) {
    const more = moreRow(c);
    if (!state.allPlayers || !more) return playerRows(shownPlayers(c).slice(from), c, withZ) + more;
    const cut = Math.max(from, c.v.top.length);
    return playerRows(c.v.all.slice(from, cut), c, withZ) + more + playerRows(c.v.all.slice(cut), c, withZ) + more;
  }

  function players(c) {
    const top = c.v.top;
    const hint = "Gól = 1 bod · asistencia = 1 bod";
    if (!top.length) return `<section id="hraci" class="sec">${secHead("Kanadské bodovanie", hint)}<p class="empty">Zatiaľ nepadol žiadny gól. Body sa začnú rátať po prvom zápase.</p></section>`;
    const rest = shownPlayers(c).slice(3);
    const tbl = rest.length || moreRow(c) ? `<div class="ptbl"><div class="ptbl-row ptbl-head"><span>#</span><span>Hráč</span><span>Z</span><span>G</span><span>A</span><span>B</span></div>${playerList(c, 3, true)}</div>` : "";
    return `<section id="hraci" class="sec">${secHead("Kanadské bodovanie", hint)}<div class="podium">${top.slice(0, 3).map((x) => podiumCard(x, c)).join("")}</div>${tbl}</section>`;
  }

  /* ---------- Playoff (prebiehajúca sezóna: pavúk) ---------- */
  const whenOr = (m) => (m.starts_at ? L.slot(m.starts_at) : "termín sa doplní");

  function seedRow(m, home, c) {
    const id = home ? m.home_id : m.away_id;
    const seed = home ? m.seedH : m.seedA;
    if (m.fixed && id) {
      const t = c.T[id] || NOTEAM;
      const done = L.isPlayed(m);
      const w = done ? L.winner(m, c.v.gm[m.id]) : null;
      const sc = L.score(c.v.gm[m.id]);
      return `<div class="seed${w && w !== id ? " lost" : ""}" style="${vars(t)}"><span class="n">${seed || ""}</span><img src="${esc(w === id ? t.gif : t.svg)}" alt="">
        <span class="nm">${esc(t.name)}</span>${done ? `<span class="sc">${home ? sc.h : sc.a}</span>` : ""}</div>`;
    }
    if (!seed) return '<div class="seed tbd"><span class="n">?</span><span class="nm">Tím doplní admin</span></div>';
    const now = c.v.table[seed - 1];
    const played = c.v.matches.some((x) => x.stage === "R" && x.status === "done");
    return `<div class="seed tbd"><span class="n">${seed}</span><span class="nm">${seed}. tabuľky${played && now ? `<small>teraz ${esc((c.T[now.id] || NOTEAM).name)}</small>` : ""}</span></div>`;
  }

  function finalSides(m, c, ph1, ph2) {
    if (!m.fixed) return `<span><span class="ph" aria-hidden="true"></span>${ph1}</span><span><span class="ph" aria-hidden="true"></span>${ph2}</span>`;
    const done = L.isPlayed(m);
    const w = done ? L.winner(m, c.v.gm[m.id]) : null;
    const sc = L.score(c.v.gm[m.id]);
    return [[m.home_id, sc.h], [m.away_id, sc.a]].map(([id, n]) => {
      const t = c.T[id] || NOTEAM;
      return `<span${w && w !== id ? ' class="lost"' : ""}><img src="${esc(w === id ? t.gif : t.svg)}" alt=""><span class="nm">${esc(t.name)}</span>${done ? `<span class="sc">${n}</span>` : ""}</span>`;
    }).join("");
  }

  function playoffLive(c) {
    const po = c.v.po;
    if (!po.SF1 && !po.SF2 && !po.F) return "";
    const lastRound = c.v.rounds.length ? c.v.rounds[c.v.rounds.length - 1].round : 0;
    const hint = c.v.s.seed_mode === "manual" ? "Dvojice semifinále určil admin" : `1. – 4. a 2. – 3. podľa tabuľky po ${lastRound}. kole`;
    const semi = (m) => (!m ? "" : `<div class="box"><div class="box-head"><span>${STAGE[m.stage]}</span><span>${esc(whenOr(m))}</span></div>${seedRow(m, true, c)}${seedRow(m, false, c)}</div>`);
    const fin = po.F ? `<div class="final"><div class="fin-head"><b>Finále</b><span>${esc(whenOr(po.F))}</span></div>
      <div class="fin-sides">${finalSides(po.F, c, "Víťaz semifinále 1", "Víťaz semifinále 2")}</div></div>` : "";
    const b3 = po.B3 ? `<div class="box bronze"><div class="fin-head"><b>O 3. miesto</b><span>${esc(whenOr(po.B3))}</span></div>
      <div class="fin-sides">${po.B3.fixed ? finalSides(po.B3, c) : "Porazení zo semifinále"}</div></div>` : "";
    return `<section id="playoff" class="sec">${secHead("Playoff", hint)}<div class="bracket">
      <div class="semis"><div class="join" aria-hidden="true"></div>${semi(po.SF1)}${semi(po.SF2)}</div>
      <div class="finals"><i aria-hidden="true"></i><div class="finals-in">${fin}${b3}</div></div></div></section>`;
  }

  /* ---------- Tímy ---------- */
  function teamCard(id, c) {
    const t = c.T[id] || NOTEAM;
    const rs = c.v.roster.filter((r) => r.team_id === id)
      .map((r) => ({ r, p: c.P[r.player_id] })).filter((x) => x.p)
      .sort((a, b) => (b.r.captain - a.r.captain) || a.p.name.localeCompare(b.p.name, "sk"));
    const capt = rs.find((x) => x.r.captain);
    const full = capt ? photo(capt.p, "photo") : "";
    const pic = full ? `<img class="capt ${ld(full)}" src="${esc(full)}" alt="${esc(`${capt.p.name}, kapitán tímu ${t.name}`)}" loading="lazy">${ghost("right:8%;width:52%", true)}`
      : ghost("right:8%;width:52%");
    const list = rs.map((x) => `<li>${avatar(x.p, t, true)}<span>${esc(x.p.name)}</span>${x.r.captain ? '<span class="cap" aria-label="kapitán">C</span>' : ""}</li>`).join("");
    return `<article class="team" style="${vars(t)}"><div class="team-top"><div class="fill shard" aria-hidden="true"></div><div class="fill stripes" aria-hidden="true"></div>
      <img class="logo" src="${esc(t.svg)}" alt="">${pic}<div class="shade" aria-hidden="true"></div>
      <span class="team-title">${t.pre ? `<small>${esc(t.pre)}</small>` : ""}<b>${esc(t.name)}</b></span></div>
      <div class="team-body"><span class="team-meta"><span>Kapitán: <strong>${capt ? esc(capt.p.name) : "—"}</strong></span><span>${rs.length} ${plural(rs.length, "hráč", "hráči", "hráčov")}</span></span>
        <ul class="roster">${list}</ul></div></article>`;
  }

  function teams(c, hint = "Súpisky po drafte · C = kapitán · fotky pribúdajú postupne") {
    if (!c.v.teamIds.length) return "";
    return `<section id="timy" class="sec">${secHead("Tímy", hint)}<div class="teams">${c.v.teamIds.map((id) => teamCard(id, c)).join("")}</div></section>`;
  }

  /* ---------- Prebiehajúca sezóna ---------- */
  function liveBody(c, open) {
    return banner(c) + `<div class="wrap main">${results(c, open)}${schedule(c)}${table(c, "Tabuľka", "", liveTableNote(c))}${players(c)}${playoffLive(c)}${teams(c)}</div>`;
  }

  /* ---------- Skončená sezóna (archív) ---------- */
  const byStage = (c, st) => c.v.matches.find((m) => m.stage === st);

  function champion(c) {
    const f = byStage(c, "F");
    if (!c.v.champ || !f) return "";
    const ch = c.T[c.v.champ] || NOTEAM;
    const ru = c.T[L.loser(f, c.v.gm[f.id])] || NOTEAM;
    const sc = L.score(c.v.gm[f.id]);
    const rows = [[f.home_id, sc.h], [f.away_id, sc.a]].map(([id, n]) => {
      const t = c.T[id] || NOTEAM;
      const win = id === c.v.champ;
      return `<div class="row2${win ? "" : " lost"}"><img src="${esc(win ? t.gif : t.svg)}" alt=""><span class="nm">${esc(t.name)}</span><span class="sc">${n}</span></div>`;
    }).join("");
    return `<section id="sampion" class="hero" aria-label="Šampión sezóny">
      <div class="fill" aria-hidden="true" style="background:linear-gradient(150deg, ${ch.c} 0%, ${ch.d} 78%);clip-path:polygon(0 0, 64% 0, 52% 46%, 57% 50%, 46% 100%, 0 100%)"></div>
      <div class="fill" aria-hidden="true" style="background:linear-gradient(150deg, ${ru.c} 0%, ${ru.d} 90%);clip-path:polygon(64% 0, 100% 0, 100% 100%, 46% 100%, 57% 50%, 52% 46%);opacity:0.35"></div>
      <div class="fill stripes" aria-hidden="true"></div>
      <div class="fill" aria-hidden="true" style="background:linear-gradient(180deg, rgba(5,5,5,0) 55%, rgba(5,5,5,0.85) 100%)"></div>
      <div class="wrap champ-in"><img class="champ-logo" src="${esc(ch.gif)}" alt="${esc(ch.name)}">
        <div class="champ-txt"><span class="kicker dark" style="padding:6px 16px">Šampión · ${esc(c.cur.name)}</span>
          <span class="champ-name">${esc(ch.name)}</span><span class="champ-sub">${ch.pre ? `${esc(ch.pre)} · ` : ""}víťaz finále</span></div>
        <div class="champ-final"><div class="box-head"><span>Finále</span><span>${esc(dayLabel(f))}</span></div>${rows}</div>
      </div><div class="teeth" aria-hidden="true"></div></section>`;
  }

  function placesSec(c) {
    if (!c.v.places.length) return "";
    const f = byStage(c, "F");
    const sc = f ? L.score(c.v.gm[f.id]) : { h: 0, a: 0 };
    const NOTE = { 1: `Víťaz finále · ${sc.h}:${sc.a}`, 2: "Finalista", 3: "Vyhral zápas o 3. miesto", 4: "4. miesto" };
    const cards = c.v.places.map((p) => {
      const t = c.T[p.id] || NOTEAM;
      return `<article class="place${p.pos === 1 ? " first" : ""}"><div class="shard grad-160" aria-hidden="true" style="${vars(t)}"></div>
        <img class="logo" src="${esc(p.pos === 1 ? t.gif : t.svg)}" alt=""><span class="outline-num" style="font-size:70px">${p.pos}.</span>
        <span class="place-txt"><b>${esc(t.name)}</b><small>${NOTE[p.pos]}</small></span></article>`;
    });
    return `<section id="poradie" class="sec" style="padding-top:48px">${secHead("Konečné poradie")}<div class="places">${cards.join("")}</div></section>`;
  }

  function playoffPast(c, open) {
    const cards = ["SF1", "SF2", "B3", "F"].map((st) => byStage(c, st)).filter((m) => m && m.fixed).map((m) => {
      const isOpen = open === m.id;
      const done = L.isPlayed(m);
      const w = done ? L.winner(m, c.v.gm[m.id]) : null;
      const sc = L.score(c.v.gm[m.id]);
      const side = (id, n) => {
        const t = c.T[id] || NOTEAM;
        return `<span class="po-side${w && w !== id ? " lost" : ""}" style="${vars(t)}"><i aria-hidden="true"></i><img src="${esc(w === id ? t.gif : t.svg)}" alt="">
          <span class="nm">${esc(t.name)}</span><span class="sc">${done ? n : ""}</span></span>`;
      };
      const W = m.stage === "F" && w ? c.T[w] || NOTEAM : null; // finále vo farbách víťaza
      return `<div class="po${m.stage === "F" ? " f" : ""}${W ? " won" : ""}${isOpen ? " open" : ""}"${W ? ` style="${vars(W)}"` : ""}>
        <button type="button" class="po-btn" data-act="open" data-id="${esc(m.id)}" aria-expanded="${isOpen}">
          <span class="po-head"><b>${STAGE[m.stage]}</b><span>${esc(dayLabel(m))}</span></span>${side(m.home_id, sc.h)}${side(m.away_id, sc.a)}
          <span class="po-foot">${isOpen ? "Skryť góly" : "Kto dal góly"}${chev()}</span></button>${isOpen ? goalsList(m, c) : ""}</div>`;
    });
    if (!cards.length) return "";
    return `<section id="playoff" class="sec" style="padding-top:64px">${secHead("Playoff")}<div class="po-grid">${cards.join("")}</div></section>`;
  }

  function archiveRow(m, c, open) {
    const x = sides(m, c);
    const isOpen = open === m.id;
    const team = (t, win, home) => {
      const lost = x.done && !win && !x.draw;
      const img = `<img src="${esc(t.svg)}" alt="">`;
      const name = `<span>${esc(t.name)}</span>`;
      return `<span class="row-team${home ? " h" : ""}"${lost ? ' style="opacity:0.4"' : ""}>${home ? name + img : img + name}</span>`;
    };
    const mid = x.done ? `${x.hs}:${x.as}` : "vs";
    const aria = `${x.H.name} ${mid} ${x.A.name} — ${isOpen ? "skryť góly" : "ukázať góly"}`;
    return `<div class="arow${isOpen ? " open" : ""}"><button type="button" class="arow-btn" data-act="open" data-id="${esc(m.id)}" aria-expanded="${isOpen}" aria-label="${esc(aria)}">
      <span class="rail" aria-hidden="true" style="--hc:${x.H.c};--ac:${x.A.c}"></span>
      <span class="arow-in">${team(x.H, x.hw, true)}<span class="row-mid done">${mid}</span>${team(x.A, x.aw, false)}<span class="tg">${chev()}</span></span>
    </button>${isOpen ? goalsList(m, c) : ""}</div>`;
  }

  function allResults(c, open) {
    if (!c.v.rounds.length) return "";
    const rows = c.v.rounds.map((r) => `<div class="round past">
      <div class="round-date"><span class="d" style="color:#9A9A9A">${r.date ? L.dShort(r.date) : "?"}</span><span class="w" style="color:#6A6A6A">${r.date && r.exact ? L.dayName(r.date) : ""}</span>${rail("#3A3A3A")}</div>
      <div class="round-body" style="padding-bottom:24px"><div class="round-title"><b>Kolo ${r.round}</b></div>${r.matches.map((m) => archiveRow(m, c, open)).join("")}</div></div>`);
    return `<section id="vysledky" class="sec" style="padding-top:64px">${secHead("Všetky výsledky", "Klikni na zápas a uvidíš, kto dal góly")}<div class="rounds">${rows.join("")}</div></section>`;
  }

  function topPlayers(c) {
    if (!c.v.top.length) return "";
    return `<section id="hraci" class="sec" style="padding-top:48px">${secHead("Najlepší hráči", "Kanadské bodovanie celej sezóny vrátane playoff")}
      <div class="ptbl nz"><div class="ptbl-row ptbl-head"><span>#</span><span>Hráč</span><span>G</span><span>A</span><span>B</span></div>${playerList(c, 0, false)}</div></section>`;
  }

  function pastBody(c, open) {
    const back = c.live ? '<button type="button" class="btn-white" data-act="home">Prebiehajúca sezóna</button>' : "";
    const bar = `<div class="archive-bar"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h18v13H3zM8 7V4h8v3M3 12h18"></path></svg>
      <span>Archív — toto je skončená sezóna. Výsledky sa už nemenia.</span>${back}</div>`;
    const lastRound = c.v.rounds.length ? c.v.rounds[c.v.rounds.length - 1].round : 0;
    return champion(c) + `<div class="wrap main">${bar}${placesSec(c)}${table(c, "Základná časť", lastRound ? `Tabuľka po ${lastRound}. kole` : "")}${playoffPast(c, open)}${allResults(c, open)}${topPlayers(c)}${teams(c, "Súpisky sezóny · C = kapitán")}</div>`;
  }

  /* ---------- Pripravovaná sezóna ---------- */
  function futureBody(c) {
    const all = L.seasonSteps(c.cur);
    const next = L.nextStep(all, today());
    const steps = all.map((s, i) =>
      `<div class="step${s.date ? (s.key === next ? " set next" : s.date < today() ? " set past" : " set") : ""}"><span class="outline-num" style="font-size:52px">${i + 1}</span><span><b>${s.label}</b><small>${L.stepDate(s.date)}</small></span></div>`).join("");
    return `<section class="hero" aria-label="Pripravovaná sezóna">
      <div class="fill" aria-hidden="true" style="background:linear-gradient(150deg, #2A2A2A 0%, #0E0E0E 70%);clip-path:polygon(0 0, 46% 0, 34% 48%, 40% 52%, 26% 100%, 0 100%)"></div>
      <div class="fill" aria-hidden="true" style="background:linear-gradient(210deg, #2A2A2A 0%, #0E0E0E 70%);clip-path:polygon(70% 0, 100% 0, 100% 100%, 82% 100%, 90% 54%, 84% 50%)"></div>
      <div class="fill" aria-hidden="true" style="background:repeating-linear-gradient(-62deg, rgba(255,255,255,0.03) 0 2px, rgba(0,0,0,0) 2px 16px)"></div>
      <div class="future-in"><span class="future-logo"><img src="assets/anim/ful-anim.svg" alt="FULka" fetchpriority="high"></span>
        <span class="future-chip">Pripravujeme</span><h1>${esc(c.cur.name)}</h1>
        <p>Sezóna ešte nezačala. Keď bude draft a rozpis, nájdeš tu výsledky, tabuľku aj playoff.</p>
        <div class="steps">${steps}</div>
        ${c.live ? '<button type="button" class="btn-white big" data-act="home">Pozrieť prebiehajúcu sezónu</button>' : ""}
      </div><div class="teeth" aria-hidden="true"></div></section>${futureTeams(c)}`;
  }
  // tímy pripravovanej sezóny (pribúdajú postupne): logo, pod ním miesto menším a názov väčším
  function futureTeams(c) {
    if (!c.v.teamIds.length) return "";
    const cards = c.v.teamIds.map((id) => c.T[id] || NOTEAM).map((t) => `<div class="ft" style="${vars(t)}"><span class="fill grad" aria-hidden="true"></span><span class="fill stripes" aria-hidden="true"></span>
      <img src="${esc(t.svg)}" alt=""><span class="ft-txt">${t.pre ? `<small>${esc(t.pre)}</small>` : ""}<b>${esc(t.name)}</b></span></div>`).join("");
    return `<section id="timy" class="sec wrap ft-sec">${secHead("Tímy", `${c.v.teamIds.length} ${plural(c.v.teamIds.length, "tím", "tímy", "tímov")} v sezóne`)}<div class="ft-list">${cards}</div></section>`;
  }

  /* ---------- Z UPeCe (podpora, program týždňa naživo z upcba.sk, čo UPeCe ponúka) ---------- */
  const arrow = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h17M14 6l6 6-6 6"></path></svg>';
  const upChip = (t) => `<span class="up-chip">${t}</span>`;
  function upSupport(s) {
    return `<div class="up-card up-support"><div class="up-art" aria-hidden="true"><img src="assets/logos/upece-320.webp" alt="" width="138" height="138" loading="lazy"></div>${upChip("S podporou")}
      <div class="up-pad"><span class="up-pre">FULka vzniká s podporou</span><h2 class="up-h">Univerzitného pastoračného centra</h2>
        <span class="up-pre">sv. Jozefa Freinademetza v Bratislave</span>${s.upeceHours ? `<b class="up-hours">${esc(s.upeceHours)}</b>` : ""}
        <a class="btn-white up-btn" href="${U.SITE}/" target="_blank" rel="noopener">Zisti viac ${arrow}</a></div></div>`;
  }
  function upRow(r) {
    const meta = [r.time, r.place].filter(Boolean).join(" · ");
    return `<li class="up-row ${r.kind}"><span class="up-day"><small>${esc(r.dn)}</small><b>${r.dd}</b></span>
      <span class="up-ev">${meta ? `<small>${esc(meta)}</small>` : ""}<b>${esc(r.title)}</b>${r.sub ? `<span>${esc(r.sub)}</span>` : ""}</span></li>`;
  }
  // program sa ráta iba pri nových dátach alebo novom dni, nie pri každom prekreslení (menu, rozbalenie hráčov…);
  // top = najviac 10 riadkov, all = všetko na U.DAYS dní (tlačidlo pod programom)
  let upMemo = null;
  function upProgram(raw, today) {
    if (!upMemo || upMemo.raw !== raw || upMemo.today !== today) {
      upMemo = { raw, today, top: U.program(raw.week, today, 10, raw.cal), all: U.program(raw.week, today, Infinity, raw.cal) };
    }
    return upMemo;
  }
  // ＋ rozbalí celý program, − zbalí späť na 10 riadkov (ako „Všetci hráči sezóny“)
  function upMore(p) {
    if (p.all.length <= p.top.length) return "";
    const open = state.upAll;
    return `<button type="button" class="ptbl-more up-more" data-act="upAll" aria-expanded="${open}"><span class="pm" aria-hidden="true">${open ? "−" : "+"}</span>
      ${open ? "Skryť, ukázať iba 10" : `Celý program na ${U.DAYS} dní <span class="cnt">(${p.all.length})</span>`}</button>`;
  }
  function upCalendar() {
    const raw = state.up;
    const p = raw ? upProgram(raw, L.localParts(Date.now()).date) : null;
    const rows = p ? (state.upAll ? p.all : p.top) : [];
    const news = raw ? U.news(raw.news, 2) : [];
    const ul = (r) => (r.length ? `<ul class="up-rows">${r.map(upRow).join("")}</ul>` : "");
    const cut = p ? p.top.length : 0; // rozbalený program má „−“ aj na mieste, kde bolo „＋“
    const list = !rows.length ? "" : state.upAll && upMore(p) ? ul(rows.slice(0, cut)) + upMore(p) + ul(rows.slice(cut)) + upMore(p) : ul(rows) + upMore(p);
    return upCard(list, raw, news);
  }
  function upCard(list, raw, news) {
    list = list || `<p class="up-empty">${raw ? "Program na najbližšie dni ešte nie je zverejnený." : state.upFail ? "Program sa teraz nepodarilo načítať." : "Načítavam program…"}</p>`;
    const items = news.map((n) => `<a class="up-news-it" href="${esc(n.link)}" target="_blank" rel="noopener"><small>${esc(n.date)}</small><b>${esc(n.title)}</b><span>${esc(n.sub)}</span></a>`).join("");
    return `<div class="up-card up-cal">${upChip("Kalendár UPeCe")}<h2 class="up-h">Čo sa najbližšie deje v UPeCe</h2>${list}
      <a class="up-link" href="${U.CALENDAR}" target="_blank" rel="noopener">Celý kalendár ${arrow}</a>
      ${items ? `<div class="up-news"><span class="up-lbl">Novinky z UPeCe</span>${items}</div>` : ""}</div>`;
  }
  // všetky tímy z databázy (aj nový tím, ktorý ešte nie je v sezóne), s menom miesta v UPeCe; poradie ako v DB (podľa mena)
  function upTeams(c) {
    const list = c.d.teams.map((t) => c.T[t.id]).filter(Boolean);
    if (!list.length) return "";
    return `<div class="up-teams"><span>Tímy FULky nesú mená miest v UPeCe:</span><span class="up-tlist">${list.map((t) =>
      `<span class="up-team"><img src="${esc(t.svg)}" alt="">${esc(t.pre || t.name)}</span>`).join("")}</span></div>`;
  }
  function upOffer(c, s) {
    const offer = Array.isArray(s.upeceOffer) ? s.upeceOffer.filter((o) => o && o.t) : [];
    return `<div class="up-card up-offer"><div class="up-art2" aria-hidden="true"></div>${upChip("Čo ponúka UPeCe")}<h2 class="up-h">Viac než florbal</h2>
      <ul class="up-list">${offer.map((o) => `<li><b>${esc(o.t)}</b>${o.d ? `<span>${esc(o.d)}</span>` : ""}</li>`).join("")}</ul>
      ${upTeams(c)}<a class="up-link" href="${U.OFFER}" target="_blank" rel="noopener">Všetko, čo ponúkame ${arrow}</a></div>`;
  }
  function upeceSec(c) {
    if (!state.upece) return "";
    const s = c.v.settings;
    return `<aside class="up" aria-label="Z UPeCe"><div class="wrap"><span class="up-kick">Z UPeCe</span>
      <div class="up-grid">${upSupport(s)}${upCalendar()}${upOffer(c, s)}</div></div></aside>`;
  }

  /* ---------- Päta ---------- */
  function footer(c) {
    return `<footer class="foot"><div class="wrap foot-in">
      <a href="#top" data-act="home" aria-label="Späť hore" style="line-height:0"><img src="assets/logos/ful-mark-160.webp" alt="" width="36" height="36" loading="lazy"></a>
      <span class="t">FULka · Florbalová Upece Liga · ${esc(c.cur.name)}</span>
      <span class="credits"><a class="credit upece" href="https://www.upcba.sk/" target="_blank" rel="noopener"><img src="assets/logos/upece.png" alt="UPeCe Bratislava" width="30" height="28" loading="lazy">
        <span><b>UPeCe Bratislava</b>Vybudované s pomocou Univerzitného pastoračného centra sv. Jozefa Freinademetza v Bratislave</span></a>
      <a class="credit" href="https://supabase.com/" target="_blank" rel="noopener"><img src="assets/logos/supabase.svg" alt="Supabase" width="30" height="31" loading="lazy">
        <span><b>Supabase</b>Dáta, fotky a prihlásenie bežia na Supabase</span></a></span>
      <a class="dev" href="api/"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5"></path></svg>Dáta pre vývojárov</a>
      <a class="admin" href="?edit"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="1"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg>Admin</a>
    </div></footer>`;
  }

  /* ---------- Vykreslenie ---------- */
  function context() {
    const d = state.data;
    const T = teamsOf(d);
    const P = playersOf(d);
    const seasons = d.seasons;
    const live = seasons.find((s) => s.state === "live") || null;
    const cur = seasons.find((s) => s.id === state.season) || live || seasons[0];
    return { d, T, P, seasons, live, cur, v: seasonView(d, cur, P) };
  }

  /* ---------- Hráč dňa: nízky pásik pod hlavičkou → hra/ ----------
     Zmizne po N otvoreniach webu za deň (admin → Nastavenia, settings.peekViews; 0 = nezmizne nikdy);
     počítadlo v localStorage fulka-hra-pasik = { d: deň, n: počet otvorení }.
     Hráč, karta a modlitba sa rátajú rovnako ako v hre (hra/cards.js) → vždy to isté, čo hra ukáže. */
  const PEEK_KEY = "fulka-hra-pasik";
  const PEEK_RARITY = { common: "#9a9a9a", rare: "#00a8b5", epic: "#B36BFF", legendary: "#F0C146" };
  let peekCount = null; // koľkýkrát dnes je web otvorený – zráta sa raz pri prvom vykreslení (jedno otvorenie stránky = +1)
  function peekAllowed(settings) {
    if (peekCount === null) {
      const date = today();
      try {
        const v = JSON.parse(localStorage.getItem(PEEK_KEY)) || {};
        peekCount = v.d === date ? (v.n || 0) + 1 : 1;
        localStorage.setItem(PEEK_KEY, JSON.stringify({ d: date, n: peekCount }));
      } catch (e) { peekCount = 1; }
    }
    return L.peekVisible(settings.peekViews, peekCount);
  }
  function peekOf(d) {
    const C = window.Cards;
    const date = today();
    const p = C && C.playerOfDay(d.players, date);
    if (!p) return null;
    return { p, card: C.latestCard(C.buildCards(d), p.id), prayer: C.PRAYER_NAMES[C.prayerOfDay(C.PRAYER_NAMES.length, date)] };
  }
  function peek(c) {
    if (!window.Cards || !peekAllowed(c.v.settings)) return "";
    if (state.peekFor !== c.d) { state.peekFor = c.d; state.peek = peekOf(c.d); }
    const k = state.peek;
    if (!k) return "";
    const t = (k.card && c.T[k.card.team_id]) || NOTEAM;
    const pic = photo(k.p, "photo");
    const rar = k.card ? k.card.rarity : "common";
    return `<a class="peek" href="hra/#dnes" style="${vars(t)};--r:${PEEK_RARITY[rar]}">
      <div class="wrap peek-in"><span class="peek-shard" aria-hidden="true"></span>
        <span class="peek-card${rar === "legendary" ? " gl" : ""}" aria-hidden="true"><span class="peek-face">${pic ? `<img class="ph ${ld(pic)}" src="${esc(pic)}" alt="">${ghost("left:10%;width:80%", true)}` : `<img class="lg" src="${esc(t.svg)}" alt="">`}</span></span>
        <span class="peek-who"><small>Hráč dňa</small><b>${esc(k.p.name)}</b></span>
        <span class="peek-pr"><small>Dnešná modlitba</small><b>${esc(k.prayer)}</b></span>
        <span class="peek-go"><span>Pomodli sa</span><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square"><path d="M5 12h14M13 6l6 6-6 6"></path></svg></span>
      </div></a>`;
  }

  /* ---------- SEO (neviditeľné): hlavný nadpis, kanonická adresa, štruktúrované dáta ---------- */
  // h1 pre čítačky a vyhľadávače; pripravovaná sezóna má viditeľný h1 v banneri
  const pageTitle = (c) => (c.cur.state === "soon" ? "" : `<h1 class="sr">FULka – ${esc(c.cur.name)}</h1>`);
  // kanonická adresa = adresa sezóny bez ladiacich parametrov (?edit, ?fotky…); JSON-LD = liga + zápasy sezóny (schema.org)
  function seo(c) {
    const sez = new URL(seasonUrl(c.cur.id), location.href).searchParams.get(SEASON_KEY); // iba ?sezona=…, nič iné z adresy
    const canon = L.SEO.site + (sez ? `?${SEASON_KEY}=${encodeURIComponent(sez)}` : "");
    let link = document.querySelector('link[rel="canonical"]');
    if (!link) { link = document.createElement("link"); link.rel = "canonical"; document.head.appendChild(link); }
    link.href = canon;
    let ld = document.getElementById("ld");
    if (!ld) { ld = document.createElement("script"); ld.type = "application/ld+json"; ld.id = "ld"; document.head.appendChild(ld); }
    ld.textContent = JSON.stringify(L.jsonLd(c.cur, c.v.matches, c.v.gm, c.T, canon, c.v.settings.matchMinutes)).replace(/</g, "\\u003c");
  }

  function render() {
    if (!state.data) return;
    if (!state.data.seasons.length) { app.innerHTML = '<p class="msg">Zatiaľ tu nie je žiadna sezóna.</p>'; return; }
    const c = context();
    viewOptions(c.v.settings);
    const open = openId(c);
    const body = c.cur.state === "live" ? liveBody(c, open) : c.cur.state === "done" ? pastBody(c, open) : futureBody(c);
    const focus = document.activeElement && document.activeElement.closest && document.activeElement.closest("[data-act]");
    const key = focus ? `[data-act="${focus.dataset.act}"]${focus.dataset.id ? `[data-id="${CSS.escape(focus.dataset.id)}"]` : ""}` : null;
    app.innerHTML = header(c) + (state.menu ? seasonMenu(c) : "") + peek(c) + `<main>${pageTitle(c)}${body}</main>` + upeceSec(c) + footer(c);
    seo(c);
    document.title = `FULka – ${c.cur.name}`;
    if (key) { const el = app.querySelector(key); if (el) el.focus({ preventScroll: true }); }
  }

  /* Sezóna v adrese: ?sezona=z26 (iná ako predvolená), aby obnovenie stránky a poslaný odkaz ostali pri nej;
     predvolená (prebiehajúca, inak najnovšia) má adresu bez parametra. Späť v prehliadači vráti predošlú sezónu. */
  const SEASON_KEY = "sezona";
  function seasonUrl(id) {
    const d = state.data;
    const live = d && (d.seasons.find((s) => s.state === "live") || d.seasons[0]);
    const u = new URL(location.href);
    if (!id || (live && id === live.id)) u.searchParams.delete(SEASON_KEY);
    else u.searchParams.set(SEASON_KEY, id);
    u.hash = "";
    return u.pathname + u.search;
  }
  window.addEventListener("popstate", () => {
    state.season = new URLSearchParams(location.search).get(SEASON_KEY);
    state.menu = false;
    state.open = undefined;
    state.allPlayers = false;
    render();
  });

  function pickSeason(id) {
    const url = seasonUrl(id);
    if (url !== location.pathname + location.search) history.pushState(null, "", url);
    state.season = id;
    state.menu = false;
    state.open = undefined;
    state.allPlayers = false; // iná sezóna → znova iba top 10
    render();
    window.scrollTo(0, 0);
  }

  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-act]");
    if (!el || !app.contains(el)) return;
    const act = el.dataset.act;
    if (act === "menu") { state.menu = !state.menu; render(); }
    else if (act === "season") pickSeason(el.dataset.id);
    else if (act === "home") { e.preventDefault(); pickSeason(null); }
    else if (act === "allPlayers") {
      state.allPlayers = !state.allPlayers;
      render();
      // po zbalení dlhého zoznamu ostať pri tlačidle, nie niekde pod tabuľkou
      const btn = app.querySelector('[data-act="allPlayers"]');
      if (!state.allPlayers && btn && btn.getBoundingClientRect().top < 0) btn.scrollIntoView({ block: "center" });
    }
    else if (act === "upAll") {
      state.upAll = !state.upAll;
      render();
      const btn = app.querySelector('[data-act="upAll"]');
      if (!state.upAll && btn && btn.getBoundingClientRect().top < 0) btn.scrollIntoView({ block: "center" });
    }
    else if (act === "open") {
      const c = context();
      state.open = openId(c) === el.dataset.id ? null : el.dataset.id;
      render();
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && state.menu) { state.menu = false; render(); }
  });

  /* ---------- Štart ---------- */
  // s ?edit v adrese stránku prevezme admin (admin.js), verejný web sa nevykresľuje
  const EDIT = new URLSearchParams(location.search).has("edit");
  function setData(d) {
    state.data = d;
    if (!EDIT) render();
    else if (window.Admin) window.Admin.setData(d);
  }
  const DB = window.DB;
  if (DB.cached) {
    setData(DB.cached);
    DB.fresh.then((d) => { if (JSON.stringify(d) !== JSON.stringify(state.data)) setData(d); }, () => {});
  } else {
    DB.fresh.then(setData, () => { app.innerHTML = '<p class="msg">FULku sa nepodarilo načítať. Skontroluj internet a obnov stránku.</p>'; });
  }

  /* ---------- Tlačidlo „hore“ ---------- */
  // plávajúce vpravo dole, ukáže sa až po odscrollovaní; mimo .page, aby fixed nebral kontajner ako rámec
  function toTopButton() {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "to-top";
    btn.setAttribute("aria-label", "Späť hore");
    btn.innerHTML = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"></path></svg>';
    btn.addEventListener("click", () => {
      const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: 0, behavior: smooth ? "smooth" : "auto" });
    });
    document.body.appendChild(btn);
    return btn;
  }
  function watchScroll(btn) {
    const update = () => btn.classList.toggle("show", window.scrollY > 400);
    window.addEventListener("scroll", update, { passive: true });
    requestAnimationFrame(update);
  }
  if (!EDIT) watchScroll(toTopButton());

  // program a novinky UPeCe: hneď z cache; čerstvé z upcba.sk iba keď je cache staršia ako 15 min (ak nejdú, ostane cache).
  // Kontroluje sa aj pri návrate na kartu prehliadača a každú minútu, kým je stránka otvorená – mobil inak otvorenú kartu ukáže
  // z pamäte bez načítania a novinky by ostali staré aj celé dni (Lonzi 3. 12.). Po chybe ďalší pokus najskôr o 15 min.
  let upTried = 0;
  function upRefresh() {
    const now = Date.now();
    if (document.hidden || U.fresh(state.up, now) || U.fresh({ at: upTried }, now)) return;
    upTried = now;
    U.load().then((v) => { state.up = v; state.upFail = false; render(); }, () => { state.upFail = true; render(); });
  }
  if (!EDIT) {
    state.up = U.readCache();
    if (U.fresh(state.up, Date.now())) render(); // stránka mohla byť vykreslená z cache ligy ešte bez programu
    upRefresh();
    document.addEventListener("visibilitychange", upRefresh);
    window.addEventListener("pageshow", upRefresh); // aj stránka vrátená tlačidlom Späť
    setInterval(upRefresh, 60e3);
  }

  // admin (editor) sa načíta iba s ?edit v adrese; dostane rovnakú verziu (?v=…) ako render.js v index.html, aby prehliadač nebral starú kópiu
  const VER = (document.currentScript && new URL(document.currentScript.src).search) || "";
  if (EDIT) {
    ["admin.css", "board.css"].forEach((href) => {
      const css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = href + VER;
      document.head.appendChild(css);
    });
    // poradie je dôležité: tabuľa (board*.js) musí byť načítaná skôr ako admin.js
    ["board.js", "board-view.js", "board-admin.js", "admin.js"].forEach((src) => {
      const s = document.createElement("script");
      s.src = src + VER;
      s.async = false;
      document.body.appendChild(s);
    });
  }

  window.App = { state, render, setData, context };
})();
