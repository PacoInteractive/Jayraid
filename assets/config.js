// Wohin die Seite fragt (wird von tools/tester-worker/Einrichten.ps1 geschrieben).
//   testerApi: der Cloudflare Worker mit den Tester-Plaetzen (leer: Plaetze noch nicht offen)
//   preview:   die Browser-Vorschau (seit 2026-11-07 hier unter play/; leer: kein Link)
window.JAYRAID = {
  testerApi: "https://jayraid-tester.jayraid-tester.workers.dev",
  preview: "play/",
  // kontoApi: der Konto-Server (Spiel/tools/konto-worker) fuer account.html
  kontoApi: "https://jayraid-konto.jayraid-tester.workers.dev",
  // turnstile: Site-Key von Cloudflare Turnstile (leer: ohne Pruefung). Nur zusammen mit dem
  // Geheimnis TURNSTILE im Worker setzen, sonst lehnt er jeden Klick ab. Dazu in index.html die
  // Content-Security-Policy um https://challenges.cloudflare.com erweitern (script-src und frame-src).
  turnstile: "",
  // discord: der Einladungslink (leer: Reiter, Banner und Fusszeilen-Link verschwinden)
  discord: "https://discord.gg/SNkbBtUwEf"
};
