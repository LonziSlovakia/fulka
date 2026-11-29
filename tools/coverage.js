/* Pokrytie kódu v prehliadači: ktoré funkcie JS sa nespustili ani v jednom behu (kandidáti na mŕtvy kód alebo chýbajúci test/skúšku).
   Najprv niekoľko behov: COVERAGE=/tmp/c1.json node tools/shot.js <url> <šírka> /dev/null [kroky…]  (každý beh iná stránka / klikanie)
   Potom: node tools/coverage.js /tmp/c*.json   → pre každý súbor počet funkcií, koľko sa spustilo, a zoznam nespustených (riadok + začiatok kódu).
   Nespustená ≠ zbytočná: môže to byť zriedkavý prípad (chyba siete, prázdna sezóna…). Rozhoduje človek. */
"use strict";
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
// adresa skriptu → súbor v projekte („http://127.0.0.1:8770/fulka/hra/hra.js?v=…“ → „hra/hra.js“)
const fileOf = (url) => (url.match(/\/fulka\/([^?#]+\.js)/) || [])[1];
const key = (r) => `${r.startOffset}-${r.endOffset}`;

// všetky behy → { súbor: { rozsahy funkcií, spustené rozsahy } }
function collect(runs) {
  const files = {};
  for (const scripts of runs) for (const s of scripts) {
    const file = fileOf(s.url);
    if (!file || !fs.existsSync(path.join(ROOT, file))) continue;
    const f = files[file] || (files[file] = { all: new Map(), ran: new Set() });
    for (const fn of s.functions) {
      fn.ranges.forEach((r, i) => {
        if (i === 0 && !fn.functionName && r.startOffset === 0) return; // celý skript, nie funkcia
        f.all.set(key(r), r);
        if (i === 0 && r.count > 0) f.ran.add(key(r)); // ranges[0] = funkcia sama; vnorené rozsahy s 0 = nevolané vnútorné funkcie
      });
    }
  }
  return files;
}

// nespustené funkcie bez tých, ktoré ležia vnútri inej nespustenej (stačí vypísať vonkajšiu)
function unused(f) {
  const list = [...f.all.values()].filter((r) => !f.ran.has(key(r))).sort((a, b) => a.startOffset - b.startOffset || b.endOffset - a.endOffset);
  return list.filter((r, i) => !list.slice(0, i).some((o) => o.startOffset <= r.startOffset && o.endOffset >= r.endOffset));
}

const lineOf = (src, offset) => src.slice(0, offset).split("\n").length;

if (require.main === module) {
  const runs = process.argv.slice(2).map((p) => JSON.parse(fs.readFileSync(p, "utf8")));
  if (!runs.length) { console.error("Použitie: node tools/coverage.js <beh1.json> [beh2.json …]"); process.exit(1); }
  const files = collect(runs);
  for (const file of Object.keys(files).sort()) {
    const f = files[file];
    const src = fs.readFileSync(path.join(ROOT, file), "utf8");
    const miss = unused(f);
    console.log(`\n${file}: funkcií ${f.all.size}, spustených ${f.ran.size}, nespustených (vonkajších) ${miss.length}`);
    for (const r of miss) console.log(`  ${String(lineOf(src, r.startOffset)).padStart(4)}: ${src.slice(r.startOffset, r.startOffset + 90).split("\n")[0].trim()}`);
  }
}

module.exports = { fileOf, collect, unused };
