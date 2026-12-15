// Testy zberateľských kariet (hra/cards.js). Spustenie: node --test tests/*.test.js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../hra/cards.js");

// malá liga: 2 tímy, 1 zápas, Ana dala 2 góly (Bob asistoval pri jednom), Cyril bez bodu
const D = {
  settings: {},
  seasons: [
    { id: "s1", name: "Sezóna 1", short: "S1", state: "done", sort: 10 },
    { id: "s2", name: "Sezóna 2", short: "S2", state: "soon", sort: 20 },
  ],
  teams: [
    { id: "aaa", name: "Ants", logo: "a.svg", logo_anim: "" },
    { id: "bbb", name: "Bees", logo: "b.svg", logo_anim: "b.webp" },
    { id: "ccc", name: "Cats", logo: "c.svg", logo_anim: "c.webp" },
  ],
  season_teams: [{ season_id: "s1", team_id: "aaa" }, { season_id: "s1", team_id: "bbb" }],
  players: [{ id: "p-ana", name: "Ana" }, { id: "p-bob", name: "Bob" }, { id: "p-cyril", name: "Cyril" }],
  roster: [
    { season_id: "s1", player_id: "p-ana", team_id: "aaa", captain: true },
    { season_id: "s1", player_id: "p-bob", team_id: "aaa" },
    { season_id: "s1", player_id: "p-cyril", team_id: "bbb" },
    { season_id: "s2", player_id: "p-ana", team_id: "aaa" },
  ],
  matches: [{ id: 1, season_id: "s1", stage: "R", round: 1, home_id: "aaa", away_id: "bbb", status: "done", starts_at: "2026-10-06T19:15:00Z" }],
  goals: [
    { id: 1, match_id: 1, seq: 1, side: "h", scorer_id: "p-ana", assist_id: "p-bob" },
    { id: 2, match_id: 1, seq: 2, side: "h", scorer_id: "p-ana", assist_id: null },
  ],
};
const seq = (...xs) => { let i = 0; return () => xs[i++ % xs.length]; };

test("ID karty je krátke a stále rovnaké", () => {
  assert.equal(C.cardId("p:s1:p-ana"), C.cardId("p:s1:p-ana"));
  assert.notEqual(C.cardId("p:s1:p-ana"), C.cardId("p:s2:p-ana"));
  assert.ok(C.cardId("p:z26:p-stefanak-jakub").length <= 7);
});

test("vzácnosť podľa priečky; bez bodu vždy common", () => {
  assert.equal(C.rarityOf(1, 13), "legendary");
  assert.equal(C.rarityOf(5, 10), "legendary");
  assert.equal(C.rarityOf(6, 8), "epic");
  assert.equal(C.rarityOf(10, 7), "epic");
  assert.equal(C.rarityOf(11, 7), "rare");
  assert.equal(C.rarityOf(20, 1), "rare");
  assert.equal(C.rarityOf(21, 1), "common");
  assert.equal(C.rarityOf(1, 0), "common");
});

test("karty z dát: hráči každej sezóny, tímy iba legendary s animovaným logom, tím bez sezóny", () => {
  const cards = C.buildCards(D);
  const by = (key) => cards.find((c) => c.key === key);
  assert.equal(by("p:s1:p-ana").rarity, "legendary"); // 2 b, 1. miesto
  assert.equal(by("p:s1:p-ana").captain, true);
  assert.equal(by("p:s1:p-bob").rarity, "legendary"); // 1 b, 2. miesto
  assert.equal(by("p:s1:p-cyril").rarity, "common"); // 0 b
  assert.equal(by("p:s2:p-ana").rarity, "common"); // pripravovaná sezóna bez gólov
  assert.equal(by("T:s1:aaa"), undefined); // Ants nemá animované logo → bez karty
  assert.ok(!cards.some((c) => c.kind === "team" && c.rarity !== "legendary")); // statické tímové karty nie sú
  assert.equal(by("T:s1:bbb").rarity, "legendary");
  assert.equal(by("T:s1:bbb").pos, 2);
  assert.equal(by("T:-:ccc").season, null); // Cats nie sú v žiadnej sezóne
  assert.equal(by("T:-:ccc").anim, true);
  assert.equal(new Set(cards.map((c) => c.id)).size, cards.length);
});

test("kolekcia: najvzácnejšie hore, tímy pred hráčmi", () => {
  const list = C.sortCards(C.buildCards(D));
  assert.equal(list[0].rarity, "legendary");
  assert.equal(list[0].kind, "team");
  assert.equal(list[list.length - 1].rarity, "common");
});

test("balík: 5 kariet od najbežnejšej, bez opakovania a vždy aspoň rare", () => {
  const cards = C.RARITY.flatMap((r) => [1, 2, 3, 4, 5, 6].map((i) => ({ id: `${r}${i}`, rarity: r })));
  const pack = C.openPack(cards, seq(0.1, 0.2, 0.3, 0.4, 0.5, 0.15, 0.25, 0.35, 0.45, 0.05));
  assert.equal(pack.length, 5);
  assert.equal(new Set(pack.map((c) => c.id)).size, 5);
  const ranks = pack.map((c) => C.RARITY.indexOf(c.rarity));
  assert.deepEqual(ranks, ranks.slice().sort((a, b) => a - b));
  // „smola“: náhoda stále 0 → common, ale posledná karta musí byť aspoň rare
  const bad = C.openPack(cards, () => 0);
  assert.ok(bad.some((c) => c.rarity !== "common"));
});

test("šance: z 10 000 balíkov sedí podiel legendary okolo 4 %", () => {
  const cards = C.RARITY.flatMap((r) => [1, 2, 3, 4, 5, 6].map((i) => ({ id: `${r}${i}`, rarity: r })));
  let s = 7;
  const rng = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  let leg = 0, all = 0;
  for (let i = 0; i < 10000; i++) C.openPack(cards, rng).forEach((c) => { all++; if (c.rarity === "legendary") leg++; });
  assert.ok(leg / all > 0.03 && leg / all < 0.07, `legendary ${leg / all}`);
});

test("uložený stav: pokazené dáta → prázdny, pridanie balíka zvýši počty", () => {
  assert.deepEqual(C.readSave(null), { d: "", c: {}, l: [], w: 0 });
  assert.deepEqual(C.readSave({ d: 5, c: { a: "x", b: 2 }, l: [1, "b"], w: "1" }), { d: "", c: { b: 2 }, l: ["b"], w: 0 });
  assert.equal(C.readSave({ w: 1 }).w, 1);
  const s = C.addPack({ d: "2026-11-20", c: { a: 1 }, l: [] }, ["a", "b", "a"], "2026-11-21");
  assert.deepEqual(s, { d: "2026-11-21", c: { a: 3, b: 1 }, l: ["a", "b", "a"], w: 0 });
  assert.equal(C.addPack({ d: "", c: {}, l: [], w: 1 }, ["a"], "2026-11-21").w, 1); // veniec sa balíkom nestratí
  assert.equal(C.canOpen(s, "2026-11-21"), false);
  assert.equal(C.canOpen(s, "2026-11-22"), true);
});

test("hráč dňa: rovnaký pre všetkých, každý príde na rad raz za N dní", () => {
  assert.equal(C.nextDay("2026-12-31"), "2027-01-01");
  const p = C.playerOfDay(D.players, "2026-11-21");
  assert.equal(C.playerOfDay(D.players.slice().reverse(), "2026-11-21").id, p.id);
  const three = ["2026-11-21", "2026-11-22", "2026-11-23"].map((d) => C.playerOfDay(D.players, d).id);
  assert.equal(new Set(three).size, 3);
  assert.equal(C.playerOfDay([], "2026-11-21"), null);
});

test("karta hráča dňa: najnovšia odohraná sezóna pred pripravovanou", () => {
  const c = C.latestCard(C.buildCards(D), "p-ana");
  assert.equal(c.season.id, "s1");
});

test("modlitba dňa: náhodná, nikdy nie tá istá ako včera, každá príde na rad, pre všetkých rovnaká", () => {
  const days = [];
  for (let d = C.dayNumber("2026-11-21"), i = 0; i < 400; i++) days.push(new Date((d + i) * 864e5).toISOString().slice(0, 10));
  const p = days.map((d) => C.prayerOfDay(5, d));
  p.forEach((x, i) => { assert.ok(x >= 0 && x < 5); if (i) assert.notEqual(x, p[i - 1], days[i]); });
  assert.equal(new Set(p).size, 5);
  assert.deepEqual(days.slice(0, 30).map((d) => C.prayerOfDay(5, d)), p.slice(0, 30)); // znova rovnako
  assert.ok(p.slice(1).some((x, i) => x !== (p[i] + 1) % 5)); // nie je to obyčajné poradie dookola
  assert.equal(C.prayerOfDay(1, "2026-11-21"), 0);
});

test("tajná karta: padne iba so šancou, je posledná v balíku a nie je medzi kartami z dát", () => {
  const cards = C.RARITY.flatMap((r) => [1, 2, 3, 4, 5, 6].map((i) => ({ id: `${r}${i}`, rarity: r })));
  assert.ok(!C.buildCards(D).some((c) => c.rarity === "mythical"));
  assert.ok(!C.openPack(cards, () => 0.5, C.MYTHICAL).includes(C.MYTHICAL)); // 0,5 ≥ 0,005 → nepadne
  const lucky = C.openPack(cards, seq(0.001, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5), C.MYTHICAL);
  assert.equal(lucky.length, 5);
  assert.equal(lucky[4], C.MYTHICAL);
  assert.ok(!C.openPack(cards, () => 0).includes(C.MYTHICAL)); // bez tajnej karty v parametri nikdy
  let s = 11, n = 0;
  const rng = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 20000; i++) if (C.openPack(cards, rng, C.MYTHICAL).includes(C.MYTHICAL)) n++;
  assert.ok(n / 20000 > 0.012 && n / 20000 < 0.03, `balíkov s tajnou kartou ${n / 20000}`); // 1 − 0,995⁴ ≈ 2 %
});

test("tri tajné karty: každá má vlastnú šancu, padne tá podľa náhody", () => {
  const cards = C.RARITY.flatMap((r) => [1, 2, 3, 4, 5, 6].map((i) => ({ id: `${r}${i}`, rarity: r })));
  assert.equal(C.MYTHICALS.length, 3);
  assert.equal(new Set(C.MYTHICALS.map((m) => m.id)).size, 3);
  const first = C.openPack(cards, seq(0.004, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5), C.MYTHICALS);
  const second = C.openPack(cards, seq(0.007, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5), C.MYTHICALS);
  assert.ok(first.includes(C.MYTHICALS[0]) && !first.includes(C.MYTHICALS[1]));
  assert.ok(second.includes(C.MYTHICALS[1]) && !second.includes(C.MYTHICALS[0]));
  assert.ok(C.openPack(cards, seq(0.012, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5), C.MYTHICALS).includes(C.MYTHICALS[2]));
  assert.ok(!C.openPack(cards, () => 0.016, C.MYTHICALS).some((c) => c.rarity === "mythical")); // 1,6 % > 3 × 0,5 %
});

test("veniec: celá kolekcia = všetky karty z dát (tajné sa nerátajú)", () => {
  const cards = C.buildCards(D);
  const all = Object.fromEntries(cards.map((c) => [c.id, 1]));
  assert.equal(C.complete(cards, { c: all }), true);
  const one = Object.assign({}, all);
  delete one[cards[0].id];
  assert.equal(C.complete(cards, { c: one }), false);
  assert.equal(C.complete(cards, { c: Object.assign({ [C.MYTHICAL.id]: 1 }, one) }), false); // tajná karta nenahradí chýbajúcu
  assert.equal(C.complete([], { c: {} }), false);
});

test("tajná pomoc: v triede častejšie príde chýbajúca karta, šance tried sa nemenia", () => {
  const cards = C.RARITY.flatMap((r) => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => ({ id: `${r}${i}`, rarity: r })));
  const have = Object.fromEntries(cards.filter((c) => c.id !== "legendary1").map((c) => [c.id, 1])); // chýba jediná legendary
  let s = 7, miss = 0, leg = 0;
  const rng = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 20000; i++) {
    const p = C.openPack(cards, rng, null, have);
    p.forEach((c) => { if (c.rarity === "legendary") { leg++; if (c.id === "legendary1") miss++; } });
  }
  assert.ok(miss / leg > 0.5, `chýbajúca ${miss / leg}`); // bez pomoci 10 %, s pomocou 50 % + 5 %
  assert.ok(leg / 100000 > 0.035 && leg / 100000 < 0.055, `legendary ${leg / 100000}`); // trieda stále okolo 4 %
});

test("výmena: 6 rovnakých kariet → 5 preč za balík, jedna ostane; balík za výmenu nemení deň denného balíka", () => {
  const cards = [{ id: "a", rarity: "common" }, { id: "b", rarity: "rare" }, { id: "x", rarity: "legendary" }];
  assert.equal(C.tradeCard(cards, { c: { a: 5, b: 2 } }), null);
  assert.equal(C.tradeCard(cards, { c: { a: 6, b: 6, zmazana: 9 } }).id, "a"); // zhoda → najbežnejšia; neznáma karta sa nepočíta
  assert.equal(C.tradeCard(cards, { c: { a: 6, b: 7 } }).id, "b"); // viac kusov vyhráva
  const save = C.readSave({ d: "2026-11-25", c: { a: 6 }, l: [] });
  const after = C.spend(save, "a");
  assert.equal(after.c.a, 1);
  assert.equal(C.tradeCard(cards, after), null); // možnosť zmizne
  assert.equal(C.spend(after, "a"), after); // s jednou kartou sa vymeniť nedá
  assert.equal(C.addPack(after, ["b"], "2026-11-26", true).d, "2026-11-25");
  assert.equal(C.addPack(after, ["b"], "2026-11-26").d, "2026-11-26");
});

/* ---------- Náklon telefónu (gyroskop) ---------- */
// skutočná poloha telefónu (kvaternión) → uhly alpha/beta/gamma tak, ako ich dáva prehliadač (beta −180…180, gamma −90…90)
function eulerOf(q) {
  const [w, x, y, z] = q;
  const R = [
    [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)],
    [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
    [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)],
  ];
  const deg = 180 / Math.PI;
  let g = Math.atan(-R[2][0] / R[2][2]) * deg;
  const cb = R[2][2] / Math.cos(g / deg);
  const b = Math.atan2(R[2][1], cb) * deg;
  const m = C.orientQuat(0, b, g); // alpha = to, čo ostane
  const r = (p, q2) => [p[0] * q2[0] - p[1] * q2[1] - p[2] * q2[2] - p[3] * q2[3], p[0] * q2[1] + p[1] * q2[0] + p[2] * q2[3] - p[3] * q2[2],
    p[0] * q2[2] - p[1] * q2[3] + p[2] * q2[0] + p[3] * q2[1], p[0] * q2[3] + p[1] * q2[2] - p[2] * q2[1] + p[3] * q2[0]];
  const za = r(q, [m[0], -m[1], -m[2], -m[3]]);
  return { alpha: 2 * Math.atan2(za[3], za[0]) * deg, beta: b, gamma: g };
}
// prejde polohy (po 1/60 s) cez uhly prehliadača a vráti náklony karty
function run(poses) {
  let base = null;
  return poses.map((q, i) => {
    const e = eulerOf(q);
    const t = C.gyroTilt(base, C.orientQuat(e.alpha, e.beta, e.gamma), i ? 1 / 60 : Infinity);
    base = t.base;
    return t;
  });
}
const pose = (beta, roll, twist) => {
  const q = (i, d) => { const v = [Math.cos(d * Math.PI / 360), 0, 0, 0]; v[i] = Math.sin(d * Math.PI / 360); return v; };
  const mul = (p, r) => [p[0] * r[0] - p[1] * r[1] - p[2] * r[2] - p[3] * r[3], p[0] * r[1] + p[1] * r[0] + p[2] * r[3] - p[3] * r[2],
    p[0] * r[2] - p[1] * r[3] + p[2] * r[0] + p[3] * r[1], p[0] * r[3] + p[1] * r[2] - p[2] * r[1] + p[3] * r[0]];
  return mul(mul(q(1, beta), q(3, roll)), q(2, twist)); // naklonený dopredu, trochu pootočený ako volant, otočený okolo dlhej osi
};

test("gyroskop: telefón zvislo (v ľahu), pohyb hore-dole netočí kartu do boku", () => {
  // beta 75° → 105° (cez zvislú polohu), telefón mierne pootočený (5°) – staré odčítanie gamma by skočilo o ~170°
  const poses = Array.from({ length: 31 }, (_, i) => pose(75 + i, 5, 0));
  const e0 = eulerOf(poses[14]), e1 = eulerOf(poses[16]);
  assert.ok(Math.abs(e1.gamma - e0.gamma) > 90, "uhly prehliadača naozaj skáču");
  const out = run(poses);
  assert.ok(out.every((t) => Math.abs(t.x) < 3), "do boku najviac pár stupňov");
  assert.ok(out[30].y > 12, "dopredu/dozadu sa karta nakloní");
});

test("gyroskop: náklon doľava/doprava a dopredu má správny smer", () => {
  const twist = run([pose(50, 0, 0), pose(50, 0, 10)]);
  assert.ok(Math.abs(twist[1].x - 10) < 0.5 && Math.abs(twist[1].y) < 0.5);
  const tilt = run([pose(50, 0, 0), pose(60, 0, 0)]);
  assert.ok(Math.abs(tilt[1].y - 10) < 0.5 && Math.abs(tilt[1].x) < 0.5);
});

test("gyroskop: ľahnutie si = bez skoku, karta sa vráti rovno", () => {
  // za 1 s z 45° na 160° (ľahnutie, telefón nad hlavou), potom 3 s pokoj
  const poses = [...Array.from({ length: 61 }, (_, i) => pose(45 + (115 * i) / 60, 3, 0)), ...Array(180).fill(pose(160, 3, 0))];
  const out = run(poses);
  assert.ok(out.every((t) => Math.hypot(t.x, t.y) <= C.GYRO_LEASH + 1e-6), "nikdy ďalej než vôdzka");
  for (let i = 1; i < out.length; i++) assert.ok(Math.hypot(out[i].x - out[i - 1].x, out[i].y - out[i - 1].y) < 3, `bez skoku (krok ${i})`);
  assert.ok(Math.hypot(out.at(-1).x, out.at(-1).y) < 1, "po chvíli rovno");
});

test("gyroskop: po dlhej prestávke začína rovno", () => {
  const a = C.gyroTilt(null, C.orientQuat(0, 40, 0), Infinity);
  const b = C.gyroTilt(a.base, C.orientQuat(0, 60, 10), 5);
  assert.deepEqual([b.x, b.y], [0, 0]);
});
