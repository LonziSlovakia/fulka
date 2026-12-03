// Simulácia balíkov hry (iba lokálne, nič nezapisuje): rovnaký kód ako hra (hra/cards.js openPack, tradeCard, spend).
// node tools/hra-sim.js [počet dní=20] [počet hráčov=100000] [vymena=1|0]
// Karty: 10 legendary / 5 epic / 10 rare / 19 common (stav zimy 2026) + 3 tajné.
const C = require("../hra/cards.js");

const DAYS = +(process.argv[2] || 20);
const RUNS = +(process.argv[3] || 100000);
const TRADES = process.argv[4] !== "0";
const COUNTS = { legendary: 10, epic: 5, rare: 10, common: 19 };
const CARDS = Object.entries(COUNTS).flatMap(([r, n]) => Array.from({ length: n }, (_, i) => ({ id: `${r}${i}`, rarity: r })));
const MYTHS = C.MYTHICALS;

// jeden hráč: DAYS denných balíkov, po každom (ak sa dá) výmeny 5 kusov za balík → stav kolekcie
function player(rng) {
  let save = { d: "", c: {}, l: [], w: 0 };
  const stat = { packs: 0, drawn: { legendary: 0, epic: 0, rare: 0, common: 0, mythical: 0 } };
  const open = (base, bonus) => {
    const pack = C.openPack(CARDS, rng, MYTHS, base.c);
    pack.forEach((c) => { stat.drawn[c.rarity]++; });
    stat.packs++;
    return C.addPack(base, pack.map((c) => c.id), "x", bonus);
  };
  for (let d = 0; d < DAYS; d++) {
    save = open(save, false);
    for (let t = C.tradeCard(CARDS.concat(MYTHS), save); TRADES && t; t = C.tradeCard(CARDS.concat(MYTHS), save)) save = open(C.spend(save, t.id), true);
  }
  const uniq = (r) => (r === "mythical" ? MYTHS : CARDS.filter((c) => c.rarity === r)).filter((c) => save.c[c.id] > 0).length;
  return { stat, uniq: Object.fromEntries(Object.keys(stat.drawn).map((r) => [r, uniq(r)])) };
}

const pct = (x) => `${(x * 100).toFixed(1)} %`;
const res = Array.from({ length: RUNS }, () => player(Math.random));
const avg = (f) => res.reduce((s, x) => s + f(x), 0) / RUNS;
const share = (f) => res.filter(f).length / RUNS;

console.log(`${RUNS} hráčov × ${DAYS} dní, výmena ${TRADES ? "áno" : "nie"}; balíkov priemerne ${avg((x) => x.stat.packs).toFixed(1)}`);
console.log("trieda      kariet padlo  rôznych / všetkých  celá trieda");
for (const r of ["legendary", "epic", "rare", "common", "mythical"]) {
  const n = r === "mythical" ? MYTHS.length : COUNTS[r];
  console.log(`${r.padEnd(11)} ${avg((x) => x.stat.drawn[r]).toFixed(1).padStart(12)}  ${avg((x) => x.uniq[r]).toFixed(1).padStart(7)} / ${n}`.padEnd(40) + `  ${pct(share((x) => x.uniq[r] === n))}`);
}
console.log(`žiadna tajná karta: ${pct(share((x) => x.uniq.mythical === 0))}`);
console.log(`legendary najviac 1 rôzna: ${pct(share((x) => x.uniq.legendary <= 1))}`);
console.log(`Lonziho stav (celé epic + rare + common, legendary ≤ 1, žiadna tajná): ${pct(share((x) => x.uniq.epic === 5 && x.uniq.rare === 10 && x.uniq.common === 19 && x.uniq.legendary <= 1 && x.uniq.mythical === 0))}`);
