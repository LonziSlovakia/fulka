/* Fotky hráčov počas načítania (web aj hra): fotka má triedu „ld“ a je neviditeľná, kým sa nenačíta.
   Pod ňou je zatiaľ niečo iné: pri malých avatarech iniciály (statické), pri veľkých fotkách pulzujúca silueta (skeleton, trieda „skel“).
   Po načítaní dostane fotka triedu „ok“ (ukáže sa, silueta zmizne), pri chybe „err“ (fotka sa skryje, silueta prestane pulzovať).
   Už načítané adresy si pamätá → pri prekreslení stránky (menu, rozbalenie…) sa fotka ukáže hneď, bez bliknutia. Vzhľad je v styles.css. */
(function () {
  const loaded = new Set();
  // DOČASNÉ ladenie: ?debug=skeleton → fotky sa nikdy neukážu, ostanú iba siluety a iniciály (na pozretie vzhľadu; po odsúhlasení zmazať)
  const DEBUG = new URLSearchParams(location.search).get("debug") === "skeleton";
  const mark = (cls) => (e) => {
    if (DEBUG) return;
    const img = e.target;
    if (!img.classList || !img.classList.contains("ld")) return;
    img.classList.add(cls);
    if (cls === "ok") loaded.add(img.getAttribute("src"));
  };
  // udalosť load/error neprebubláva, preto sa chytá vo fáze zachytávania (true) na celom dokumente
  document.addEventListener("load", mark("ok"), true);
  document.addEventListener("error", mark("err"), true);

  // trieda pre <img> s fotkou: „ld“, a ak už bola raz načítaná, rovno aj „ok“
  const ld = (src) => (!DEBUG && loaded.has(src) ? "ld ok" : "ld");
  // silueta človeka; skeleton = pulzuje, kým sa fotka pred ňou načítava (patrí hneď ZA <img class="ld">)
  const ghost = (style, skeleton) => `<svg class="ghost${skeleton ? " skel" : ""}" aria-hidden="true" viewBox="0 0 100 120" fill="currentColor" style="${style}"><circle cx="50" cy="34" r="21"></circle><path d="M8 120c0-28 19-46 42-46s42 18 42 46z"></path></svg>`;

  window.Photos = { ld, ghost };
})();
