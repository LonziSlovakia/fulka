// Testy čítania programu a noviniek z upcba.sk (upece.js). Spustenie: node --test tests/*.test.js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const U = require("../upece.js");

// zmenšená kópia šablóny týždenných „UPeCe oznamov“
const row = (day, liturgy, mass, events, cls = "") => `<tr${cls}> <td class="day">${day}</td> <td class="liturgy">${liturgy}</td> <td class="mass">${mass}</td> <td class="events">${events}</td> </tr>`;
const notice = (title, body) => `<div class="notice"> <div class="notice-title">${title}</div> <p class="notice-text"> ${body} </p> </div>`;
const week = (title, rows, notes = []) => ({
  title: { rendered: title },
  content: { rendered: `<style>.x{}</style><div class="doc-content"><table class="calendar"><thead><tr><th>Deň</th></tr></thead><tbody>${rows.join("")}</tbody></table>
    <div class="section-title">Aktuálne oznamy</div>${notes.join("")}</div>` },
});

const W1 = week("UPeCe oznamy 19.10.2026 &#8211; 25.10.2026", [
  row("20. 10.<br>Utorok", "", "<strong>20:00</strong><br>kaplnka", "<strong>ranná modlitba 6:45</strong><br><strong>tance a športy 21:15</strong>"),
  row("22. 10.<br>Štvrtok", "Sv. Jána Pavla II.", "<strong>20:00</strong><br>kaplnka", ""),
  row("23. 10.<br>Piatok", "", "<strong>20:00</strong><br>kaplnka", "<strong>Nikodémova noc</strong>"),
  row("24. 10.<br>Sobota", "", "–", "<strong>sme zatvorení</strong>"),
  row("25. 10.<br>Nedeľa", "30. nedeľa", " <strong>8:00</strong> (kaplnka)<br> <strong>10:00</strong> (Veľká Sála)<br> <strong>22:00</strong> (kaplnka) ", "", ' class="sunday"'),
], [
  notice("Nikodémova noc 23. 10.", "V piatok po svätej omši pozývame…"),
  notice("Súťaž o návrh merchu do 4. 11.", "Chystáme merch."),
]);

test("dátum dňa z tabuľky aj cez Nový rok", () => {
  assert.equal(U.dateOf("20. 10.", U.weekStart("UPeCe oznamy 19.10.2026 – 25.10.2026")), "2026-10-20");
  assert.equal(U.dateOf("2. 1.", U.weekStart("UPeCe oznamy 28.12.2026 – 3.1.2027")), "2027-01-02");
});

test("omša: čas, miesto, viac omší v nedeľu, liturgický deň ako podnadpis", () => {
  const days = U.parseWeek(W1);
  const thu = days.find((d) => d.date === "2026-10-22").rows[0];
  assert.deepEqual([thu.title, thu.time, thu.place, thu.sub], ["Sv. omša", "20:00", "Kaplnka", "Sv. Jána Pavla II."]);
  const sun = days.find((d) => d.date === "2026-10-25").rows[0];
  assert.deepEqual([sun.title, sun.time, sun.place], ["Sv. omše", "8:00 · 10:00 · 22:00", "Kaplnka a Veľká sála"]);
});

test("akcie: čas sa vyberie z textu, riadky sú zoradené podľa času", () => {
  const tue = U.parseWeek(W1).find((d) => d.date === "2026-10-20").rows;
  assert.deepEqual(tue.map((r) => [r.time, r.title]), [["6:45", "Ranná modlitba"], ["20:00", "Sv. omša"], ["21:15", "Tance a športy"]]);
});

test("výnimočná akcia = má v týždni vlastný oznam s dátumom; uzávierka „do …“ nie je akcia", () => {
  const fri = U.parseWeek(W1).find((d) => d.date === "2026-10-23").rows;
  assert.equal(fri.find((r) => r.title === "Nikodémova noc").kind, "special");
  assert.equal(U.noticeHead("Súťaž o návrh merchu do 4. 11.", { y: 2026, m: 10 }).date, null);
  assert.deepEqual(U.noticeHead("Jesenný víkend na horách 6. – 8. 11.", { y: 2026, m: 11 }), { name: "Jesenný víkend na horách", date: "2026-11-06" });
});

test("akcia iba v oznamoch (nie v tabuľke) sa doplní, ak má čas", () => {
  const w = week("UPeCe oznamy 2.11.2026 – 8.11.2026", [
    row("4. 11.<br>Streda", "", "<strong>20:00</strong><br>kaplnka", "<strong>adorácia po sv. omši</strong>"),
  ], [
    notice("Večer UPeCe 4. 11.", "Príď v stredu <strong>po svätej omši</strong> na Večer UPeCe!"),
    notice("Vizitácia z Ríma 4. 11.", "V stredu <strong>4. novembra o 20:00</strong> bude sláviť omšu…"),
    notice("Jesenný víkend na horách 6. – 8. 11.", "Dve túry."),
  ]);
  const wed = U.parseWeek(w)[0].rows;
  assert.deepEqual(wed.map((r) => [r.time, r.title, r.kind]), [
    ["20:00", "Sv. omša", "mass"], ["20:00", "Vizitácia z Ríma", "special"], ["", "Adorácia po sv. omši", "event"], ["po sv. omši", "Večer UPeCe", "special"],
  ]);
});

test("program: od dnes na 20 dní, výnimočné akcie sa neodrežú", () => {
  const rows = U.program([W1], "2026-10-22", 3);
  assert.equal(rows[0].date, "2026-10-22");
  assert.ok(rows.some((r) => r.title === "Nikodémova noc"));
  assert.equal(rows.length, 3);
  assert.deepEqual([rows[0].dn, rows[0].dd], ["Št", 22]);
  assert.equal(U.program([W1], "2026-11-09").length, 0); // po konci týždňa už nič
  assert.ok(U.program([W1], "2026-10-06").some((r) => r.date === "2026-10-25")); // 19 dní dopredu ešte áno
  assert.equal(U.program([W1], "2026-10-05").filter((r) => r.date === "2026-10-25").length, 0); // 20. deň už nie
  assert.ok(U.program([W1], "2026-10-20", Infinity).length > U.program([W1], "2026-10-20", 3).length); // „Celý program“ = bez stropu riadkov
});

test("novinky: dátum, nadpis s entitami, skrátený úvod, odkazy iba na upcba.sk", () => {
  const n = U.news([
    { date: "2026-10-25T17:28:06", link: "https://www.upcba.sk/3da/", title: { rendered: "41. 3DA &#8211; Žijem" }, excerpt: { rendered: "<p>Ako sa máš? Ako zvládaš každodenný život a odpovedz si úprimne, možno sa ti práve podarilo niečo [&hellip;]</p>" } },
    { date: "2026-10-20T12:00:00", link: "https://zly.example/", title: { rendered: "X" }, excerpt: { rendered: "" } },
  ]);
  assert.equal(n[0].date, "25. 10. 2026");
  assert.equal(n[0].title, "41. 3DA – Žijem");
  assert.ok(n[0].sub.endsWith("…") && n[0].sub.length <= 81);
  assert.equal(n[1].link, "https://www.upcba.sk/");
});

/* ---------- Kalendár upcba.sk: iCal → JSON (tools/kalendar.js) → dni programu (upece.js) ---------- */
const K = require("../tools/kalendar.js");
const ICS = ["BEGIN:VCALENDAR", "BEGIN:VEVENT", "SUMMARY:Sv. omša", "DTSTART;TZID=Europe/Bratislava:20260914T190000", "LOCATION:Kaplnka UPeCe",
  "RRULE:FREQ=WEEKLY;BYDAY=MO;WKST=MO", "END:VEVENT",
  "BEGIN:VEVENT", "SUMMARY:Sieversov seminár", "DTSTART;TZID=Europe/Bratislava:20261019T190000", "RRULE:FREQ=WEEKLY;UNTIL=20261224T235959Z;INTERVAL=2", "END:VEVENT",
  "BEGIN:VEVENT", "SUMMARY:Športy", "DTSTART;TZID=Europe/Bratislava:20260918T210000", "EXDATE;TZID=Europe/Bratislava:20261120T210000",
  "RRULE:FREQ=WEEKLY;UNTIL=20261225T235959Z;BYDAY=FR;WKST=MO", "END:VEVENT",
  "BEGIN:VEVENT", "SUMMARY:Ondrejská ľudová", "  veselica", "CATEGORIES;LANGUAGE=sk-SK:Akcie\\,Akcie UPeCe", "DTSTART;TZID=Europe/Bratislava:20261127T200000",
  "LOCATION:Veľká sála UPeCe @ Staré Grunty 36. Bratislava", "URL:https://www.upcba.sk/podujatie/olv/", "END:VEVENT",
  "BEGIN:VEVENT", "SUMMARY:3DA", "DTSTART;VALUE=DATE:20261113", "DTEND;VALUE=DATE:20261116", "URL:https://zly.example/", "END:VEVENT",
  "BEGIN:VEVENT", "SUMMARY:Stará akcia", "DTSTART:20250101T100000Z", "END:VEVENT", "END:VCALENDAR"].join("\r\n");

test("kalendár: iCal → udalosti (zalomené riadky, miesto, kategória, opakovanie, vynechané dni, iba odkazy na upcba.sk)", () => {
  const ev = K.parse(ICS);
  const olv = ev.find((e) => e.t.startsWith("Ondrejská"));
  assert.deepEqual(olv, { t: "Ondrejská ľudová veselica", s: "2026-11-27T20:00", p: "Veľká sála", c: "Akcie", u: "https://www.upcba.sk/podujatie/olv/" });
  assert.deepEqual(ev.find((e) => e.t === "Sieversov seminár").r, { f: "WEEKLY", i: 2, u: "2026-12-24" });
  assert.deepEqual(ev.find((e) => e.t === "Športy").x, ["2026-11-20"]);
  assert.equal(ev.find((e) => e.t === "3DA").u, undefined);
  assert.equal(K.stamp("20250101T100000Z"), "2025-01-01T11:00"); // UTC → Bratislava
  assert.deepEqual(K.keep(ev, "2026-11-26").map((e) => e.t), ["Sv. omša", "Športy", "Sieversov seminár", "Ondrejská ľudová veselica"]); // staré preč
});

test("kalendár: opakovanie každý 2. týždeň, vynechaný deň, jednorazová akcia zvýraznená", () => {
  const cal = { udalosti: K.parse(ICS) };
  assert.deepEqual(U.occurrences(cal.udalosti[1], "2026-11-01", "2026-12-31"), ["2026-11-02", "2026-11-16", "2026-11-30", "2026-12-14"]);
  assert.deepEqual(U.occurrences(cal.udalosti[2], "2026-11-13", "2026-11-28"), ["2026-11-13", "2026-11-27"]); // 20. 11. vynechaný
  assert.deepEqual(U.occurrences(cal.udalosti[4], "2026-11-14", "2026-11-20"), ["2026-11-14"]); // viacdňová, ktorá už beží
  const days = U.calendarDays(cal, "2026-11-26", "2026-12-01");
  assert.deepEqual(days["2026-11-27"].map((r) => [r.time, r.title, r.kind]), [["20:00", "Ondrejská ľudová veselica", "special"], ["21:00", "Športy", "event"]]);
  assert.deepEqual(days["2026-11-30"].map((r) => [r.time, r.title, r.place, r.kind]), [["19:00", "Sv. omša", "Kaplnka", "mass"], ["19:00", "Sieversov seminár", "", "event"]]);
});

test("program: deň z oznamu má prednosť, z kalendára sa doplní jednorazová akcia a dni bez oznamu", () => {
  const cal = { udalosti: K.parse(ICS).concat([{ t: "Nikodémova noc", s: "2026-10-23T21:00" }, { t: "Večer chvál", s: "2026-10-22T21:00" },
    { t: "Ondrejská ľudová veselica", s: "2026-10-20T22:00" }]) };
  const rows = U.program([W1], "2026-10-20", 30, cal);
  const day = (d) => rows.filter((r) => r.date === d).map((r) => `${r.title}:${r.kind}`);
  assert.ok(day("2026-10-23").includes("Nikodémova noc:special")); // v tabuľke oznamu → zvýraznená
  assert.ok(day("2026-10-22").includes("Večer chvál:special")); // iba v kalendári → doplnená
  assert.ok(!day("2026-10-22").some((r) => r.startsWith("Sv. omša") && r !== "Sv. omša:mass")); // omša z oznamu, nie dvakrát
  assert.deepEqual(day("2026-11-02"), ["Sv. omša:mass", "Sieversov seminár:event"]); // deň bez oznamu = z kalendára
  const W = week("UPeCe oznamy 19.10.2026 &#8211; 25.10.2026", [row("20. 10.<br>Utorok", "", "<strong>20:00</strong><br>kaplnka", "<strong>OĽV 22:00</strong>")]);
  assert.deepEqual(U.program([W], "2026-10-20", 30, cal).filter((r) => r.date === "2026-10-20").map((r) => `${r.time} ${r.title}:${r.kind}`), ["20:00 Sv. omša:mass", "22:00 Ondrejská ľudová veselica:special"]); // skratka = tá istá akcia, doplnená z kalendára
});

// séria omší (UID A): 16. 11. presunutá na utorok 17. 11. 18:00, 23. 11. zrušená (bez názvu); adorácia iba s dňami navyše (RDATE); zrušená akcia
const ICS2 = ["BEGIN:VCALENDAR",
  "BEGIN:VEVENT", "UID:A", "SUMMARY:Sv. omša", "DTSTART;TZID=Europe/Bratislava:20261102T190000", "RRULE:FREQ=WEEKLY;BYDAY=MO", "LOCATION:Kaplnka UPeCe", "END:VEVENT",
  "BEGIN:VEVENT", "UID:A", "RECURRENCE-ID;TZID=Europe/Bratislava:20261116T190000", "SUMMARY:Sv. omša", "DTSTART;TZID=Europe/Bratislava:20261117T180000", "END:VEVENT",
  "BEGIN:VEVENT", "UID:A", "RECURRENCE-ID:20261123T180000Z", "STATUS:CANCELLED", "DTSTART:20261123T180000Z", "END:VEVENT",
  "BEGIN:VEVENT", "UID:B", "SUMMARY:Adorácia", "DTSTART;TZID=Europe/Bratislava:20261105T200000", "RDATE;TZID=Europe/Bratislava:20261112T200000,20261126T200000", "END:VEVENT",
  "BEGIN:VEVENT", "UID:C", "SUMMARY:Zrušená akcia", "STATUS:CANCELLED", "DTSTART;TZID=Europe/Bratislava:20261118T200000", "END:VEVENT", "END:VCALENDAR"].join("\r\n");

test("kalendár: presunutý a zrušený výskyt série, dni navyše (RDATE), zrušená udalosť", () => {
  const ev = K.parse(ICS2);
  assert.deepEqual(ev.map((e) => e.t), ["Sv. omša", "Sv. omša", "Adorácia"]); // zrušené preč, pomocné polia (UID…) nie sú v JSON
  assert.deepEqual(ev[0].x, ["2026-11-16", "2026-11-23"]);
  assert.deepEqual(ev[1], { t: "Sv. omša", s: "2026-11-17T18:00", p: "Kaplnka" }); // miesto prevzaté zo série
  assert.deepEqual(U.occurrences(ev[0], "2026-11-01", "2026-12-01"), ["2026-11-02", "2026-11-09", "2026-11-30"]);
  assert.deepEqual(U.occurrences(ev[2], "2026-11-06", "2026-12-01"), ["2026-11-12", "2026-11-26"]);
  assert.deepEqual(K.keep(ev, "2026-11-30").map((e) => e.t), ["Sv. omša", "Adorácia"]); // adorácia ostane kvôli 26. 11.
  const days = U.calendarDays({ udalosti: ev }, "2026-11-16", "2026-11-27");
  assert.equal(days["2026-11-16"], undefined);
  assert.deepEqual(days["2026-11-17"].map((r) => [r.time, r.title, r.kind]), [["18:00", "Sv. omša", "mass"]]);
  assert.equal(days["2026-11-23"], undefined);
  assert.deepEqual(days["2026-11-26"].map((r) => [r.title, r.kind]), [["Adorácia", "event"]]); // opakuje sa → nie výnimočná
});

test("cache programu: čerstvá 15 minút, bez času alebo z budúcnosti nie", () => {
  const now = Date.UTC(2026, 10, 26, 12, 0);
  assert.equal(U.fresh({ at: now - 14 * 60e3 }, now), true);
  assert.equal(U.fresh({ at: now - 15 * 60e3 }, now), false);
  assert.equal(U.fresh({ at: now + 60e3 }, now), false);
  assert.equal(U.fresh({}, now), false);
  assert.equal(U.fresh(null, now), false);
});

test("kalendár: do JSON iba udalosti, ktoré začínajú najneskôr o 25 dní (web ukazuje 20 dní)", () => {
  const ev = [{ t: "Omša", s: "2026-09-14T19:00", r: { f: "WEEKLY", i: 1 } }, { t: "Turnaj", s: "2026-12-21T15:00" }, { t: "Trhy", s: "2026-12-22T21:00" }, { t: "Ples", s: "2027-02-05T20:00" }];
  assert.deepEqual(K.keep(ev, "2026-11-26").map((e) => e.t), ["Omša", "Turnaj"]); // séria z minulosti ostáva, 21. 12. = 25. deň
  assert.equal(U.DAYS, 20);
});

test("kalendár: opakovanie mesačne, ročne a neznáme; viac omší v jeden deň = jeden riadok", () => {
  assert.deepEqual(U.occurrences({ t: "X", s: "2026-01-31T10:00", r: { f: "MONTHLY", i: 1 } }, "2026-01-01", "2026-05-01"), ["2026-01-31", "2026-03-31"]); // mesiace bez 31. sa preskočia
  assert.deepEqual(U.occurrences({ t: "X", s: "2024-12-08T10:00", r: { f: "YEARLY", i: 1 } }, "2026-12-01", "2027-01-01"), ["2026-12-08"]);
  assert.deepEqual(U.occurrences({ t: "X", s: "2026-12-08T10:00", r: { f: "HOURLY", i: 1 } }, "2026-12-01", "2027-01-01"), ["2026-12-08"]); // neznáme = iba prvý deň
  const days = U.calendarDays({ udalosti: [{ t: "Sv. omša", s: "2026-12-06T10:00", p: "Veľká sála" }, { t: "Sv. omša", s: "2026-12-06T08:00", p: "Kaplnka" },
    { t: "Sv. omša", s: "2026-12-06T22:00", p: "Kaplnka" }] }, "2026-12-06", "2026-12-07");
  assert.deepEqual(days["2026-12-06"].map((r) => [r.time, r.title, r.place]), [["8:00 · 10:00 · 22:00", "Sv. omše", "Veľká sála a Kaplnka"]]);
});
