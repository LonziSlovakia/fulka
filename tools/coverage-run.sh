#!/usr/bin/env bash
# Pokrytie kódu v prehliadači: prejde web, archív, admin (všetky záložky), tabuľu, „Pripravujeme“ a hru a vypíše funkcie JS, ktoré sa nespustili.
# Nič nezapisuje do Supabase (admin cez fake-login + mock-db). Pri pomalom pripojení môže niektorý beh nestihnúť načítať dáta – spusti znova.
# Použitie: bash tools/coverage-run.sh [priečinok na výsledky]   (najprv bash tools/setup.sh)
set -u
cd "$(dirname "$0")/.."
OUT=${1:-/tmp/fulka-coverage}
rm -rf "$OUT"; mkdir -p "$OUT"
U=http://127.0.0.1:8770/fulka
WAIT='(async()=>{for(let t=0;t<120&&!document.querySelector(".page section, .a-tabs, .hra, .sb");t++)await new Promise(r=>setTimeout(r,250));return 1})()'
# verejný web: kliknúť raz na každé tlačidlo/odkaz s data-act (menu, sezóny, rozbalenia, zápasy…)
CLICK='(async()=>{const w=(ms)=>new Promise(r=>setTimeout(r,ms));const seen=new Set();let n=0;for(let i=0;i<80;i++){const b=[...document.querySelectorAll("[data-act]")].find(x=>!seen.has(x.dataset.act+"|"+(x.dataset.id||"")));if(!b)break;seen.add(b.dataset.act+"|"+(b.dataset.id||""));b.click();n++;await w(150)}scrollTo(0,3000);await w(300);document.querySelector(".to-top, .top-btn, [aria-label*=hore]")?.click();return n})()'
run() { local name=$1; shift; COVERAGE="$OUT/$name.json" node tools/shot.js "$@" 2>&1 | grep -E "krok|CHYBA|console" | sed "s/^/  [$name] /"; }

run web      "$U/" 1440 /dev/null "$WAIT" "$CLICK"
run web-m    "$U/" 390 /dev/null "$WAIT" "$CLICK"
run archiv   "$U/?sezona=z26" 1440 /dev/null "$WAIT" "$CLICK"
run archiv-m "$U/?sezona=z26&rozlozenie=uzke&fotky=nie" 390 /dev/null "$WAIT" "$CLICK"
run bez-upc  "$U/?upece=nie&rozlozenie=siroke&fotky=ano" 1440 /dev/null "$WAIT"
run future   "$U/tools/future-demo.html" 1440 /dev/null "$WAIT" @tools/future-demo.js
run admin    "$U/?edit" 1440 /dev/null @tools/fake-login.js RELOAD "$WAIT" @tools/mock-db.js @tools/admin-explore.js
run admin-m  "$U/?edit" 390 /dev/null @tools/fake-login.js RELOAD "$WAIT" @tools/mock-db.js @tools/admin-explore.js
run timy     "$U/?edit#pridat" 1440 /dev/null @tools/fake-login.js RELOAD "$WAIT" @tools/mock-db.js @tools/team-scope.js
run terminy  "$U/?edit" 1440 /dev/null @tools/fake-login.js RELOAD "$WAIT" @tools/mock-db.js @tools/season-dates.js
run tabula1  "$U/?edit" 1440 /dev/null @tools/fake-login.js RELOAD "$WAIT" @tools/mock-db.js @tools/board-flow.js
run tabula2  "$U/?edit" 1440 /dev/null @tools/fake-login.js RELOAD "$WAIT" @tools/mock-db.js @tools/board-flow2.js
run tabula3  "$U/?edit" 1440 /dev/null @tools/fake-login.js RELOAD "$WAIT" @tools/mock-db.js @tools/board-end.js
run tabula4  "$U/?edit" 1440 /dev/null @tools/fake-login.js RELOAD "$WAIT" @tools/mock-db.js @tools/board-sync.js
run obrazov  "$U/tabula.html" 1440 /dev/null @tools/board-demo.js
run hra      "$U/hra/" 1440 /dev/null "$WAIT" @tools/hra-all.js RELOAD "$WAIT" "$CLICK" @tools/hra-pack.js
run hra-m    "$U/hra/?sance=popis" 390 /dev/null "$WAIT" @tools/hra-pack.js
TOUCH=1 run hra-t "$U/hra/?sance=nie" 390 /dev/null "$WAIT" "window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{beta:40,gamma:20}))"

node tools/coverage.js "$OUT"/*.json
