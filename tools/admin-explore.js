/* Krok pre shot.js: prejde v admine všetky záložky a v každej poklikáme po tlačidlách (data-a), aby sa spustilo čo najviac kódu (pokrytie).
   Iba po fake-login.js RELOAD mock-db.js – zápisy idú do pamäte, nie do Supabase. Potvrdzovacie okná zruší („Zrušiť“), odhlásenie preskočí.
   Vráti počet kliknutí na záložku. */
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const SKIP = /^(tab|logout|signOut|signout)$/;
  const tabs = () => [...document.querySelectorAll('[data-a="tab"]')];
  const out = {};
  for (let ti = 0; ti < tabs().length; ti++) {
    const tab = tabs()[ti];
    const name = tab.dataset.id;
    tab.click(); await wait(250);
    const seen = new Set();
    let clicks = 0;
    for (let round = 0; round < 60; round++) {
      const btn = [...document.querySelectorAll("[data-a]")].find((b) => !SKIP.test(b.dataset.a) && !seen.has(b.dataset.a + "|" + (b.dataset.id || "") + "|" + b.textContent.trim().slice(0, 20)) && b.offsetParent);
      if (!btn) break;
      seen.add(btn.dataset.a + "|" + (btn.dataset.id || "") + "|" + btn.textContent.trim().slice(0, 20));
      btn.click(); clicks++; await wait(120);
      const no = document.querySelector('.a-modal [data-m="no"]'); if (no) { no.click(); await wait(80); }
      if (!document.querySelector(`[data-a="tab"][data-id="${name}"][aria-pressed="true"]`)) { const t = document.querySelector(`[data-a="tab"][data-id="${name}"]`); if (t) { t.click(); await wait(200); } }
    }
    out[name] = clicks;
  }
  return out;
})()
