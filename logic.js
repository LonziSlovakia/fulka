/* Výpočty ligy: skóre, tabuľka, kanadské bodovanie, playoff, najbližšie zápasy, dátumy.
   Iba čisté funkcie nad riadkami z databázy (nič nečítajú ani nezapisujú), takže sa dajú
   testovať v Node (tests/logic.test.js) a rovnako ich používa web aj admin.
   Nič z toho sa neukladá do databázy – všetko sa vždy prepočíta z gólov a zápasov. */
(() => {
  "use strict";
  const TZ = "Europe/Bratislava";
  const UNKNOWN = "?"; // v admine: strelec vybraný ako „Neznámy hráč“ (v databáze null)
  const STAGES = ["SF1", "SF2", "B3", "F"];
  // defaultTime = predvolený čas zápasu v admine (po sv. omši); photos = ukazovať fotky hráčov;
  // layout = "wide" (ako návrh) alebo "narrow" (užšia stránka, štatistiky bližšie pri menách)
  const DEFAULTS = { bannerCount: 2, pointsWin: 3, pointsDraw: 1, pointsLoss: 0, defaultTime: "21:15", photos: true, layout: "wide",
    tableOrder: ["h2hPoints", "h2hDiff", "diff", "gf"], scorerOrder: ["goals"], scorerTies: "shared",
    // sekcia „Z UPeCe“ dole na stránke: zapnutá, otváracie hodiny a zoznam „Čo ponúka UPeCe“ (t = názov, d = popis)
    upece: true, upeceHours: "Otvorené denne 13:00 – 24:00",
    // hra (/hra/): šance pri balíku – "short" triedy so šancami, "full" aj s popismi, "none" skryté
    gameOdds: "short",
    // pásik „Hráč dňa“ pod hlavičkou: po koľkých otvoreniach webu za deň zmizne (0 = nezmizne nikdy)
    peekViews: 0,
    // dĺžka zápasu v minútach – iba pre Google (koniec zápasu v štruktúrovaných dátach); zvyčajne 8 min (Lonzi 15. 12.)
    matchMinutes: 8,
    upeceOffer: [
      { t: "Sv. omše a spoveď", d: "Denne v kaplnke, spoveď cez online rezerváciu" },
      { t: "Florbal a športy", d: "Utorok a piatok po omši, telocvičňa na Šturáku" },
      { t: "Bedminton", d: "Dve ihriská vo Veľkej sále" },
      { t: "Libresso", d: "Káva, čaj či kofola za symbolický príspevok" },
      { t: "Študovňa a klavíry", d: "Wifi, tri naladené klavíry" },
      { t: "Pingpong, kalčeto, hry", d: "Požičiaš si na recepcii za ISIC" },
    ] };
  // kritériá poradia (body sú vždy prvé); poradie sa nastavuje v admine → Nastavenia
  const TABLE_CRITERIA = {
    h2hPoints: "Vzájomné zápasy – body", h2hDiff: "Vzájomné zápasy – rozdiel skóre", diff: "Rozdiel skóre",
    gf: "Strelené góly", wins: "Počet výhier", ga: "Menej inkasovaných gólov",
  };
  const SCORER_CRITERIA = { goals: "Viac gólov", assists: "Viac asistencií", fewerMatches: "Menej odohraných zápasov", team: "Lepšie umiestnenie tímu" };
  // hráči rovnakí vo všetkých kritériách: shared = rovnaká priečka, alpha = podľa abecedy, team = podľa tímu, potom abecedy
  const SCORER_TIES = { shared: "Na rovnakej priečke", alpha: "Podľa abecedy", team: "Podľa tímu, potom abecedy" };

  /* ---------- Dátumy a časy (vždy v čase Bratislavy) ---------- */
  const DAYS = ["Nedeľa", "Pondelok", "Utorok", "Streda", "Štvrtok", "Piatok", "Sobota"];
  const DAYS_SHORT = ["Ne", "Po", "Ut", "St", "Št", "Pi", "So"];
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });

  // okamih (ISO text alebo ms) → { date: "2026-10-06", time: "20:15" } v Bratislave
  function localParts(when) {
    const p = {};
    fmt.formatToParts(new Date(when)).forEach((x) => { p[x.type] = x.value; });
    return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
  }

  // dátum a čas zadaný v Bratislave → ISO v UTC (na uloženie do starts_at); rieši aj letný čas
  function toUtc(date, time) {
    const [y, m, d] = date.split("-").map(Number);
    const [hh, mm] = (time || "00:00").split(":").map(Number);
    const wanted = Date.UTC(y, m - 1, d, hh, mm);
    let t = wanted;
    for (let i = 0; i < 2; i++) {
      const p = localParts(t);
      const [py, pm, pd] = p.date.split("-").map(Number);
      const [ph, pmin] = p.time.split(":").map(Number);
      t += wanted - Date.UTC(py, pm - 1, pd, ph, pmin);
    }
    return new Date(t).toISOString();
  }

  function dow(date) {
    const [y, m, d] = date.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  }
  const dayName = (date) => DAYS[dow(date)];
  const dShort = (date) => { const [, m, d] = date.split("-").map(Number); return `${d}.${m}.`; };
  const shortDate = (date) => { const [, m, d] = date.split("-").map(Number); return `${DAYS_SHORT[dow(date)]} ${d}. ${m}.`; };
  const slot = (iso) => { if (!iso) return ""; const p = localParts(iso); return `${shortDate(p.date)} · ${p.time}`; };
  const weekLabel = (from, to) => (from && to ? `${dShort(from)} – ${dShort(to)}` : "");
  const matchDate = (m) => (m.starts_at ? localParts(m.starts_at).date : null);
  const matchTime = (m) => (m.starts_at ? localParts(m.starts_at).time : "");

  /* ---------- Góly a skóre ---------- */
  // góly → { match_id: [góly zoradené podľa seq] }
  function goalsByMatch(goals) {
    const out = {};
    goals.forEach((g) => { (out[g.match_id] = out[g.match_id] || []).push(g); });
    Object.keys(out).forEach((id) => out[id].sort((x, y) => x.seq - y.seq));
    return out;
  }

  function score(goals) {
    const list = goals || [];
    return { h: list.filter((g) => g.side === "h").length, a: list.filter((g) => g.side === "a").length };
  }

  // odohraný zápas so známymi tímami (iba také sa počítajú do tabuľky a štatistík)
  const isPlayed = (m) => m.status === "done" && !!m.home_id && !!m.away_id;

  // víťaz / porazený odohraného zápasu (null pri remíze alebo neodohranom)
  function winner(m, goals) {
    if (!isPlayed(m)) return null;
    const s = score(goals);
    return s.h > s.a ? m.home_id : s.a > s.h ? m.away_id : null;
  }
  function loser(m, goals) {
    const w = winner(m, goals);
    return w ? (w === m.home_id ? m.away_id : m.home_id) : null;
  }

  // priebežné skóre po každom góle; meno strelca/asistenta podľa players { id: hráč }
  function goalTimeline(goals, players) {
    let h = 0;
    let a = 0;
    const name = (id) => (id && players[id] ? players[id].name : "");
    return (goals || []).map((g) => {
      if (g.side === "h") h++; else a++;
      return { seq: g.seq, side: g.side, score: `${h}:${a}`, scorer: name(g.scorer_id) || "Neznámy hráč", assist: name(g.assist_id) };
    });
  }

  /* ---------- Tabuľka ---------- */
  /* teamIds = tímy sezóny (ich poradie rozhoduje, keď je všetko ostatné rovnaké).
     Poradie: body → kritériá z nastavení (settings.tableOrder) v poradí, ako sú zoradené.
     Vzájomné zápasy sa vždy počítajú iba medzi tímami, ktoré sú dovtedy úplne rovnaké. */
  function standings(teamIds, matches, gm, settings) {
    const pts = Object.assign({}, DEFAULTS, settings);
    const st = {};
    teamIds.forEach((id) => { st[id] = { id, z: 0, v: 0, r: 0, p: 0, gf: 0, ga: 0 }; });
    const played = matches.filter((m) => m.stage === "R" && isPlayed(m) && st[m.home_id] && st[m.away_id]);
    played.forEach((m) => {
      const s = score(gm[m.id]);
      const h = st[m.home_id];
      const a = st[m.away_id];
      h.z++; a.z++;
      h.gf += s.h; h.ga += s.a; a.gf += s.a; a.ga += s.h;
      if (s.h > s.a) { h.v++; a.p++; } else if (s.h < s.a) { a.v++; h.p++; } else { h.r++; a.r++; }
    });
    const rows = teamIds.map((id, i) => {
      const t = st[id];
      return Object.assign(t, { order: i, diff: t.gf - t.ga, b: t.v * pts.pointsWin + t.r * pts.pointsDraw + t.p * pts.pointsLoss });
    });
    const order = ["points"].concat(validOrder(pts.tableOrder, TABLE_CRITERIA, DEFAULTS.tableOrder));
    return rankBy(rows, order, (crit, group) => teamValues(crit, group, played, gm, pts))
      .map((t, i) => Object.assign(t, { pos: i + 1 }));
  }

  // zoznam kritérií z nastavení: iba známe, bez opakovania (prázdny je v poriadku)
  function validOrder(list, known, fallback) {
    if (!Array.isArray(list)) return fallback.slice();
    return list.filter((k, i) => known[k] && list.indexOf(k) === i);
  }

  // zoradí podľa prvého kritéria, rovnakých delí ďalším kritériom; nakoniec pôvodné poradie
  function rankBy(group, crits, valuesOf) {
    if (group.length < 2 || !crits.length) return group.slice().sort((x, y) => x.order - y.order);
    const v = valuesOf(crits[0], group);
    const sorted = group.slice().sort((x, y) => v[y.id] - v[x.id] || x.order - y.order);
    const parts = [];
    sorted.forEach((t) => { const g = parts[parts.length - 1]; if (g && v[g[0].id] === v[t.id]) g.push(t); else parts.push([t]); });
    return parts.flatMap((g) => rankBy(g, crits.slice(1), valuesOf));
  }

  // hodnota kritéria pre každý tím skupiny (väčšie = lepšie)
  function teamValues(crit, group, played, gm, pts) {
    const out = {};
    if (crit === "h2hPoints" || crit === "h2hDiff") {
      const ids = new Set(group.map((t) => t.id));
      group.forEach((t) => { out[t.id] = 0; });
      played.filter((m) => ids.has(m.home_id) && ids.has(m.away_id)).forEach((m) => {
        const s = score(gm[m.id]);
        if (crit === "h2hDiff") { out[m.home_id] += s.h - s.a; out[m.away_id] += s.a - s.h; return; }
        out[m.home_id] += s.h > s.a ? pts.pointsWin : s.h === s.a ? pts.pointsDraw : pts.pointsLoss;
        out[m.away_id] += s.a > s.h ? pts.pointsWin : s.h === s.a ? pts.pointsDraw : pts.pointsLoss;
      });
      return out;
    }
    const pick = { points: (t) => t.b, diff: (t) => t.diff, gf: (t) => t.gf, wins: (t) => t.v, ga: (t) => -t.ga }[crit];
    group.forEach((t) => { out[t.id] = pick(t); });
    return out;
  }

  /* ---------- Kanadské bodovanie ---------- */
  // tím hráča = strana jeho posledného gólu/asistencie (nie aktuálna súpiska – vyradený hráč si body necháva)
  /* Poradie: body → kritériá z nastavení (settings.scorerOrder) → pri úplnej zhode podľa scorerTies
     (rovnaká priečka / abeceda / tím a abeceda). Vráti hráčov s priečkou do `limit` (pri zhode aj viac).
     roster (nepovinné) = súpiska sezóny: pridá aj hráčov bez bodu (tím zo súpisky) → celý zoznam „Všetci hráči“. */
  function scorers(matches, gm, players, table, limit, settings, roster) {
    const played = {};
    (table || []).forEach((t) => { played[t.id] = t.z; });
    const p = {};
    const add = (id, key, teamId) => {
      if (!id || !players[id]) return;
      if (!p[id]) p[id] = { player_id: id, name: players[id].name, team_id: teamId, g: 0, a: 0 };
      p[id][key]++;
      p[id].team_id = teamId;
    };
    matches.filter(isPlayed).sort(byTime).forEach((m) => { // podľa času, aby „posledný gól“ bol naozaj posledný
      (gm[m.id] || []).forEach((g) => {
        const teamId = g.side === "h" ? m.home_id : m.away_id;
        add(g.scorer_id, "g", teamId);
        add(g.assist_id, "a", teamId);
      });
    });
    (roster || []).forEach((r) => {
      if (!p[r.player_id] && players[r.player_id]) p[r.player_id] = { player_id: r.player_id, name: players[r.player_id].name, team_id: r.team_id, g: 0, a: 0 };
    });
    const opts = Object.assign({}, DEFAULTS, settings);
    const teamPos = {};
    (table || []).forEach((t) => { teamPos[t.id] = t.pos; });
    const VAL = { points: (x) => x.b, goals: (x) => x.g, assists: (x) => x.a, fewerMatches: (x) => -x.z, team: (x) => -(teamPos[x.team_id] || 99) };
    const keys = ["points"].concat(validOrder(opts.scorerOrder, SCORER_CRITERIA, DEFAULTS.scorerOrder)).map((k) => VAL[k]);
    const ties = SCORER_TIES[opts.scorerTies] ? opts.scorerTies : "shared";
    const same = (x, y) => keys.every((f) => f(x) === f(y));
    const byName = (x, y) => x.name.localeCompare(y.name, "sk");
    const list = Object.values(p)
      .map((x) => Object.assign(x, { b: x.g + x.a, z: played[x.team_id] || 0 }))
      .sort((x, y) => {
        for (const f of keys) if (f(y) !== f(x)) return f(y) - f(x);
        return (ties === "team" ? VAL.team(y) - VAL.team(x) : 0) || byName(x, y);
      });
    list.forEach((x, i) => { x.pos = ties === "shared" && i > 0 && same(x, list[i - 1]) ? list[i - 1].pos : i + 1; });
    return list.filter((x) => x.pos <= (limit || 10));
  }

  /* ---------- Playoff ---------- */
  const byStage = (matches, stage) => matches.find((m) => m.stage === stage) || null;
  // celá základná časť odohraná (bez zápasov základnej časti ešte nie – inak by playoff vzal poradie „od oka“)
  const regularDone = (matches) => { const reg = matches.filter((m) => m.stage === "R"); return reg.length > 0 && reg.every((m) => m.status === "done"); };

  /* Doplní tímy do playoff zápasov. Vráti { SF1, SF2, B3, F }, každý = kópia zápasu s home_id/away_id
     a seedH/seedA (1–4 = miesto v tabuľke, kým tímy ešte nie sú isté).
     auto: SF1 = 1. vs 4., SF2 = 2. vs 3. z tabuľky (tímy sú isté, až keď je odohraná celá základná časť);
     manual: tímy SF sú uložené v zápase. B3 = porazení SF, F = víťazi SF. */
  function playoff(season, matches, gm, table) {
    const auto = season.seed_mode !== "manual";
    const fixed = regularDone(matches);
    const at = (pos) => (table[pos - 1] ? table[pos - 1].id : null);
    const out = {};
    [["SF1", 1, 4], ["SF2", 2, 3]].forEach(([stage, sh, sa]) => {
      const m = byStage(matches, stage);
      if (!m) return;
      const teams = auto ? { home_id: at(sh), away_id: at(sa) } : { home_id: m.home_id, away_id: m.away_id };
      out[stage] = Object.assign({}, m, teams, { seedH: auto ? sh : null, seedA: auto ? sa : null, fixed: auto ? fixed : !!(m.home_id && m.away_id) });
    });
    const sf = (stage, fn) => (out[stage] && out[stage].fixed ? fn(out[stage], gm[out[stage].id]) : null);
    [["B3", loser], ["F", winner]].forEach(([stage, fn]) => {
      const m = byStage(matches, stage);
      if (!m) return;
      const home = sf("SF1", fn);
      const away = sf("SF2", fn);
      out[stage] = Object.assign({}, m, { home_id: home, away_id: away, seedH: null, seedA: null, fixed: !!(home && away) });
    });
    return out;
  }

  // zápasy sezóny s doplnenými tímami playoff (základná časť ostáva, ako je)
  function resolveMatches(season, matches, gm, table) {
    const po = playoff(season, matches, gm, table);
    return matches.map((m) => (m.stage !== "R" && po[m.stage] ? po[m.stage] : m));
  }

  // šampión = víťaz odohraného finále (null, kým nie je)
  function champion(resolved, gm) {
    const f = byStage(resolved, "F");
    return f ? winner(f, gm[f.id]) : null;
  }

  // konečné poradie 1–4 z finále a zápasu o 3. miesto (iba známe miesta)
  function places(resolved, gm) {
    const f = byStage(resolved, "F");
    const b3 = byStage(resolved, "B3");
    const list = [
      [1, f && winner(f, gm[f.id])],
      [2, f && loser(f, gm[f.id])],
      [3, b3 && winner(b3, gm[b3.id])],
      [4, b3 && loser(b3, gm[b3.id])],
    ];
    return list.filter((x) => x[1]).map(([pos, id]) => ({ pos, id }));
  }

  /* ---------- Rozpis ---------- */
  // kolá základnej časti: [{ round, matches, date }] – date = deň kola (z presného termínu, inak začiatok týždňa)
  function rounds(matches) {
    const reg = matches.filter((m) => m.stage === "R");
    const ks = Array.from(new Set(reg.map((m) => m.round))).sort((a, b) => a - b);
    return ks.map((k) => {
      const ms = reg.filter((m) => m.round === k).sort(byTime);
      const ref = ms.find((m) => m.starts_at && !m.moved) || ms.find((m) => m.starts_at);
      return { round: k, matches: ms, date: ref ? matchDate(ref) : ms[0].window_from || null, exact: !!ref };
    });
  }

  // zoradenie podľa termínu; bez termínu podľa týždňa, potom podľa id
  function sortKey(m) {
    if (m.starts_at) return new Date(m.starts_at).toISOString();
    return m.window_from ? `${m.window_from}T99` : "9999";
  }
  function byTime(x, y) { return sortKey(x).localeCompare(sortKey(y)) || x.id.localeCompare(y.id); }

  /* ---------- Najbližšie zápasy (banner) ----------
     Neodohrané zápasy s istými tímami (playoff až keď je jasné, kto hrá): s presným termínom vždy (zápas ostane na banneri,
     kým ho admin neoznačí ako odohraný), bez termínu iba ak ich týždeň ešte neskončil.
     Zoradené podľa času, prvých `count`. */
  function nextMatches(resolved, count, now) {
    const today = localParts(now === undefined ? Date.now() : now).date;
    return resolved
      .filter((m) => m.status !== "done" && m.home_id && m.away_id && m.fixed !== false)
      .filter((m) => !!m.starts_at || (!!m.window_to && m.window_to >= today))
      .sort(byTime)
      .slice(0, Math.max(1, Math.min(4, Number(count) || DEFAULTS.bannerCount)));
  }

  // stav zápasu v rozpise: done / next / tbd (bez termínu) / moved / plan
  // najbližší zápas bez presného termínu je „next“ (má aspoň týždeň), presunutý najbližší ostáva „moved“
  function matchState(m, nextId) {
    if (m.status === "done") return "done";
    if (!m.starts_at) return m.id === nextId ? "next" : "tbd";
    if (m.moved) return "moved";
    if (m.id === nextId) return "next";
    return "plan";
  }

  /* ---------- Kontrola zápasu pred uložením (hlášky z návrhu adminu) ----------
     d = { stage, home_id, away_id, tbd, date, status, goals: [{ side, scorer }] },
     scorer = id hráča, UNKNOWN ("?") pre „Neznámy hráč“, prázdne = nevybraný.
     Pri playoff „podľa tabuľky“ sa do d dávajú už doplnené tímy. Vráti text chyby alebo "". */
  function validateMatch(d, seedMode) {
    const needTeams = d.stage === "R" || (seedMode === "manual" && (d.stage === "SF1" || d.stage === "SF2"));
    const both = !!d.home_id && !!d.away_id;
    if (needTeams && !both) return "Vyber oba tímy.";
    if (both && d.home_id === d.away_id) return "Tím nemôže hrať sám so sebou — vyber dva rôzne tímy.";
    if (!d.tbd && !d.date) return "Vyber dátum v kalendári alebo prepni na „Termín neznámy“.";
    if (d.status === "done" && d.tbd) return "Odohraný zápas potrebuje dátum — prepni na „Presný termín“.";
    if (d.status === "done" && !both) return "Výsledok sa dá zapísať, až keď sú známe oba tímy.";
    const goals = d.goals || [];
    const missing = goals.findIndex((g) => !g.scorer);
    if (d.status === "done" && missing >= 0) return `Pri góle č. ${missing + 1} chýba strelec (môžeš dať aj „Neznámy hráč“).`;
    const self = goals.findIndex((g) => g.scorer && g.scorer !== UNKNOWN && g.assist === g.scorer);
    if (self >= 0) return `Pri góle č. ${self + 1} je strelec aj asistent ten istý hráč.`;
    const s = score(goals);
    if (d.status === "done" && d.stage !== "R" && s.h === s.a) return "V playoff musí byť víťaz — výsledok nemôže byť remíza.";
    return "";
  }

  /* ---------- Admin: zápas ↔ rozpracovaná úprava ---------- */
  // zápas z databázy → draft pre editor (dátum a čas v Bratislave, góly so strelcom/asistenciou)
  function draftOf(m, goals, defaultTime) {
    return {
      id: m.id, season_id: m.season_id, stage: m.stage, round: m.round, home_id: m.home_id || null, away_id: m.away_id || null,
      tbd: !m.starts_at, date: m.starts_at ? matchDate(m) : "", time: m.starts_at ? matchTime(m) : defaultTime || DEFAULTS.defaultTime,
      status: m.status, note: m.note || "", moved: !!m.moved, orig_starts_at: m.orig_starts_at || null,
      window_from: m.window_from || null, window_to: m.window_to || null, markMoved: true, showOrig: true, origPick: "last",
      goals: (goals || []).map((g) => ({ side: g.side, scorer: g.scorer_id || UNKNOWN, assist: g.assist_id || "" })),
    };
  }

  /* draft → riadok do databázy. Keď sa mení už zadaný termín a je zapnuté „Presunutý“
     (alebo sa termín zruší), pôvodný termín sa zapamätá do orig_starts_at:
     origPick "last" = termín, z ktorého sa práve presúva; "first" = úplne prvý termín;
     showOrig false = presunutý bez prečiarknutého pôvodného termínu.
     Tímy playoff, ktoré sa dopĺňajú samé (SF podľa tabuľky, B3, F), sa neukladajú. */
  function rowOf(d, saved, seedMode) {
    const starts = d.tbd ? null : toUtc(d.date, d.time);
    let orig = d.orig_starts_at || null;
    let moved = !!d.moved;
    if (saved && saved.starts_at) {
      const changed = d.tbd || new Date(starts).getTime() !== new Date(saved.starts_at).getTime();
      if (changed && (d.markMoved || d.tbd)) {
        const first = saved.orig_starts_at || saved.starts_at;
        orig = d.showOrig === false && !d.tbd ? null : d.origPick === "first" ? first : saved.starts_at;
        moved = !d.tbd;
      }
    }
    if (d.tbd) moved = false;
    const own = d.stage === "R" || (seedMode === "manual" && (d.stage === "SF1" || d.stage === "SF2"));
    return {
      id: d.id, season_id: d.season_id, stage: d.stage, round: d.stage === "R" ? d.round : null,
      home_id: own ? d.home_id : null, away_id: own ? d.away_id : null,
      window_from: d.window_from || null, window_to: d.window_to || null,
      starts_at: starts, orig_starts_at: orig, moved, status: d.status, note: (d.note || "").trim(),
    };
  }

  const goalRowsOf = (d, matchId) => d.goals.map((g, i) => ({
    id: `${matchId}-g${i + 1}`, match_id: matchId, seq: i + 1, side: g.side,
    scorer_id: g.scorer && g.scorer !== UNKNOWN ? g.scorer : null, assist_id: g.assist || null,
  }));

  /* ---------- Zálohy: porovnanie aktuálneho stavu so zálohou ----------
     cur = dáta z DB.load() (settings je priamo objekt), snap = záloha z fulka_backups.data (settings = [{ id, data }]).
     Porovnávajú sa iba stĺpce, ktoré má aj cur (časy vytvorenia/úpravy nie). Vráti { tabuľka: { added, removed, changed } }
     z pohľadu návratu: added = pribudne, removed = zmizne, changed = zmení sa. */
  const BACKUP_KEYS = { seasons: ["id"], teams: ["id"], season_teams: ["season_id", "team_id"], players: ["id"], roster: ["season_id", "player_id"], matches: ["id"], goals: ["match_id", "seq"] };
  function compareData(cur, snap) {
    const out = {};
    Object.keys(BACKUP_KEYS).forEach((t) => {
      const keyOf = (r) => BACKUP_KEYS[t].map((k) => r[k]).join("|");
      const now = new Map((cur[t] || []).map((r) => [keyOf(r), r]));
      const then = new Map((snap[t] || []).map((r) => [keyOf(r), r]));
      const r = { added: 0, removed: 0, changed: 0 };
      then.forEach((row, k) => {
        const c = now.get(k);
        if (!c) { r.added++; return; }
        if (Object.keys(c).some((f) => JSON.stringify(c[f] === undefined ? null : c[f]) !== JSON.stringify(row[f] === undefined ? null : row[f]) && !sameTime(c[f], row[f]))) r.changed++;
      });
      now.forEach((row, k) => { if (!then.has(k)) r.removed++; });
      out[t] = r;
    });
    const sset = ((snap.settings || [])[0] || {}).data || {};
    out.settings = { added: 0, removed: 0, changed: JSON.stringify(sortKeys(cur.settings || {})) === JSON.stringify(sortKeys(sset)) ? 0 : 1 };
    return out;
  }
  // "2026-10-06T19:15:00+00:00" a "2026-10-06T19:15:00.000Z" sú ten istý okamih
  const sameTime = (a, b) => typeof a === "string" && typeof b === "string" && /^\d{4}-\d\d-\d\dT/.test(a) && /^\d{4}-\d\d-\d\dT/.test(b) && new Date(a).getTime() === new Date(b).getTime();
  const sortKeys = (o) => (o && typeof o === "object" && !Array.isArray(o) ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, sortKeys(o[k])])) : o);

  /* ---------- Admin: drobnosti ---------- */
  const slug = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  // „Jakub Štefaňák“ → „p-stefanak-jakub“ (priezvisko prvé, ako v štartovacích dátach)
  function playerId(name) {
    const parts = name.trim().split(/\s+/);
    const last = parts.pop();
    return `p-${slug([last].concat(parts).join(" "))}`;
  }
  // „Jarná sezóna 2027“ → „Jar 2027“
  const shortName = (name) => name.replace(/sez[oó]na\s*/i, "").replace("Jarná", "Jar").replace("Zimná", "Zima").replace("Letná", "Leto").replace("Jesenná", "Jeseň").replace(/\s+/g, " ").trim() || name;
  function shiftTime(t, delta) {
    const [h, m] = (t || DEFAULTS.defaultTime).split(":").map(Number);
    const total = (((h * 60 + m + delta) % 1440) + 1440) % 1440;
    return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
  }
  const longDate = (date) => { const [y, m, d] = date.split("-").map(Number); return `${dayName(date)} ${d}. ${m}. ${y}`; };
  // dni do kalendára na mesiac (od pondelka, celé týždne) ako "YYYY-MM-DD"
  function monthDays(y, m0) {
    const first = new Date(Date.UTC(y, m0, 1));
    const start = (first.getUTCDay() + 6) % 7;
    const dim = new Date(Date.UTC(y, m0 + 1, 0)).getUTCDate();
    const cells = Math.ceil((start + dim) / 7) * 7;
    return Array.from({ length: cells }, (_, i) => new Date(Date.UTC(y, m0, i - start + 1)).toISOString().slice(0, 10));
  }

  /* ---------- Pripravovaná sezóna: termíny a počet tímov ---------- */
  // tri termíny na stránke „Pripravujeme“ = stĺpce v fulka_seasons (supabase/4-terminy-sezony.sql); prázdny termín = „čoskoro“
  const SEASON_STEPS = [["signup_date", "Prihlasovanie"], ["draft_date", "Draft tímov"], ["start_date", "Prvý zápas"]];
  const isDate = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const seasonSteps = (s) => SEASON_STEPS.map(([key, label]) => ({ key, label, date: isDate(s && s[key]) ? s[key] : "" }));
  // najbližší termín od dnes (vrátane dneška) → ten na webe pulzuje; keď prejde, pulzuje ďalší. Žiadny = ""
  const nextStep = (steps, today) => (steps.filter((x) => x.date && x.date >= today).sort((a, b) => (a.date < b.date ? -1 : 1))[0] || {}).key || "";
  // "2027-01-12" → "Ut 12. 1. 2027", prázdne → "čoskoro"
  const stepDate = (date) => (isDate(date) ? `${shortDate(date)} ${date.slice(0, 4)}` : "čoskoro");
  // pripravovaná sezóna smie mať 0 tímov (pribúdajú postupne), prebiehajúca a skončená potrebuje aspoň 2
  const seasonTeamsError = (state, n) => (state !== "soon" && n < 2 ? "Prebiehajúca alebo skončená sezóna potrebuje aspoň 2 tímy." : "");

  /* ---------- SEO: štruktúrované dáta (schema.org JSON-LD) – liga a zápasy sezóny, pre vyhľadávače, na stránke neviditeľné ---------- */
  const SEO = { site: "https://ful.upcba.sk/", upece: "https://www.upcba.sk/" };
  const STAGE_NAMES = { SF1: "Semifinále", SF2: "Semifinále", B3: "Zápas o 3. miesto", F: "Finále" };
  // sezóna + zápasy (s doplnenými tímami playoff) + tímy { id: { name, svg } } + adresa stránky → objekt JSON-LD
  // dĺžka zápasu z nastavení → celé číslo 1–240 minút (nezmysel = predvolených 8)
  const matchMinutes = (v) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n >= 1 ? Math.min(240, n) : DEFAULTS.matchMinutes; };
  const plusMinutes = (iso, min) => new Date(Date.parse(iso) + min * 60000).toISOString().replace(".000Z", "Z");

  // minutes = dĺžka zápasu (endDate); vstup pre divákov je zadarmo (offers s cenou 0, Lonzi 15. 12.)
  function jsonLd(season, matches, gm, T, url, minutes) {
    const abs = (p) => new URL(p, SEO.site).href;
    const org = { "@type": "SportsOrganization", "@id": SEO.site + "#liga", name: "FULka", alternateName: "Florbalová Upece Liga",
      sport: "Floorball", url: SEO.site, logo: abs("assets/logos/ful-mark-white.png"),
      sponsor: { "@type": "Organization", name: "UPeCe Bratislava", url: SEO.upece } };
    const image = [abs("assets/og.png")];
    const free = { "@type": "Offer", price: 0, priceCurrency: "EUR", availability: "https://schema.org/InStock", url };
    const min = matchMinutes(minutes);
    const place = { "@type": "Place", name: "UPeCe Bratislava", address: { "@type": "PostalAddress", addressLocality: "Bratislava", addressCountry: "SK" } };
    const team = (t) => Object.assign({ "@type": "SportsTeam", name: t.name, sport: "Floorball" }, t.svg ? { logo: abs(t.svg) } : {});
    const events = matches.filter((m) => m.starts_at && T[m.home_id] && T[m.away_id]).map((m) => {
      const h = T[m.home_id], a = T[m.away_id];
      const stage = m.stage === "R" ? (m.round ? `${m.round}. kolo` : "") : STAGE_NAMES[m.stage] || "";
      const sc = isPlayed(m) ? score(gm[m.id]) : null;
      return Object.assign({ "@type": "SportsEvent", name: `${h.name} – ${a.name}`,
        description: [season.name, stage, sc ? `výsledok ${sc.h}:${sc.a}` : ""].filter(Boolean).join(" · "),
        startDate: m.starts_at, endDate: plusMinutes(m.starts_at, min), sport: "Floorball", url, image, location: place, organizer: { "@id": org["@id"] },
        homeTeam: team(h), awayTeam: team(a), competitor: [team(h), team(a)], performer: [team(h), team(a)],
        isAccessibleForFree: true, offers: free,
        eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
        eventStatus: m.moved ? "https://schema.org/EventRescheduled" : "https://schema.org/EventScheduled" },
        m.moved && m.orig_starts_at ? { previousStartDate: m.orig_starts_at } : {});
    });
    return { "@context": "https://schema.org", "@graph": [org].concat(events) };
  }

  /* ---------- Drobnosti ---------- */
  const initials = (name) => name.split(" ").filter(Boolean).map((x) => x[0]).join("").slice(0, 2).toUpperCase();
  const settingsOf = (data) => Object.assign({}, DEFAULTS, data || {});
  // pásik „Hráč dňa“: limit z nastavení → celé číslo 0–99 (nezmysel = 0 = stále); viditeľný pri n-tom otvorení dňa, kým n ≤ limit
  const peekLimit = (v) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? Math.min(99, n) : 0; };
  const peekVisible = (limit, count) => peekLimit(limit) === 0 || count <= peekLimit(limit);

  const Logic = {
    TZ, UNKNOWN, STAGES, DEFAULTS, TABLE_CRITERIA, SCORER_CRITERIA, SCORER_TIES, validOrder,
    localParts, toUtc, dayName, dShort, shortDate, slot, weekLabel, matchDate, matchTime,
    goalsByMatch, score, isPlayed, winner, loser, goalTimeline,
    standings, scorers,
    playoff, resolveMatches, champion, places, regularDone,
    rounds, byTime, nextMatches, matchState,
    validateMatch, compareData, initials, settingsOf, peekLimit, peekVisible,
    draftOf, rowOf, goalRowsOf, slug, playerId, shortName, shiftTime, longDate, monthDays,
    SEASON_STEPS, seasonSteps, nextStep, stepDate, seasonTeamsError,
    SEO, jsonLd, matchMinutes,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = Logic;
  else window.Logic = Logic;
})();
