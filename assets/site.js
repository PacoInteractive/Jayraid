// Jayraid website: the latest version from the signed version list and the tester places.
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";

  // Tixx' Sechseckschrift (hexfont.js, wie Look.HexText im Launcher): jede Zelle ein Sechseck.
  // <span data-hex="18">News</span> wird zu einem SVG mit Versalhoehe 18 px.
  function hexText(text, cap, shadow) {
    var m = window.hexFontMetrics(cap), cells = [], top = 0, bottom = m.cap;
    // Immer gleich viel Platz unter der Grundlinie und ueber der Versalhoehe (wie bei Buchstaben mit
    // Unterlaenge), sonst sitzt "Home" tiefer als "Changelog", weil die Box nur mit Unterlaenge hoeher wird.
    var below = 0;
    window.hexFontLayout("gjpqy", 0, 0, cap, function (x, y, w, h) { below = Math.max(below, y + h - m.cap); });
    top = -below;
    bottom = m.cap + below;
    var pen = window.hexFontLayout(text, 0, 0, cap, function (x, y, w, h) {
      cells.push([x, y, w, h]);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y + h);
    });
    var off = shadow ? Math.max(1, Math.round(cap * 0.08)) : 0;
    var w = Math.max(1, pen - m.gap + off), h = bottom - top + off;
    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 " + top.toFixed(2) + " " + w.toFixed(2) + " " + h.toFixed(2));
    svg.setAttribute("width", w.toFixed(1));
    svg.setAttribute("height", h.toFixed(1));
    svg.setAttribute("aria-hidden", "true");
    function layer(dx, fill) {
      var d = "";
      cells.forEach(function (c) {
        var r = c[2] / 2 * window.HEX_FILL, mx = c[0] + dx + c[2] / 2, my = c[1] + dx + c[3] / 2;
        for (var s = 0; s < 6; s++) {
          var a = s * Math.PI / 3;
          d += (s ? "L" : "M") + (mx + r * Math.cos(a)).toFixed(2) + " " + (my + r * Math.sin(a)).toFixed(2);
        }
        d += "Z";
      });
      var p = document.createElementNS(NS, "path");
      p.setAttribute("d", d);
      p.setAttribute("fill", fill);
      svg.appendChild(p);
    }
    if (shadow) layer(off, "rgba(0,0,0,.8)");
    layer(0, "currentColor");
    return svg;
  }
  function hex(el) {
    if (!window.hexFontLayout) return;
    var text = el.textContent.trim();
    el.textContent = "";
    el.appendChild(hexText(text, parseFloat(el.getAttribute("data-hex")) || 16, el.hasAttribute("data-shadow")));
    // Das SVG ist nur Zeichnung. Der Text bleibt daneben im Dokument, fuer Vorleseprogramme, Suche und Suchmaschinen.
    // Die Masse stehen hier und nicht in site.css: mit einem alten Stylesheet aus dem Browser-Cache waere er sonst sichtbar.
    var words = document.createElement("span");
    words.textContent = text;
    words.style.cssText = "position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap";
    el.appendChild(words);
  }
  document.querySelectorAll("[data-hex]").forEach(hex);
  window.jayraidHex = hex;

  // Bearbeitungsmodus: mit ?edit an der Adresse (assets/editor.js).
  if (/[?&]edit\b/.test(location.search)) {
    var ed = document.createElement("script");
    ed.src = "assets/editor.js";
    document.body.appendChild(ed);
  }

  // The latest version from the signed list (the same one the launcher reads).
  // The newest one goes big into NEWS, the ones before as rows like in the launcher.
  function split(v) {
    var t = v.neuEn || v.neu || "", i = t.indexOf(": ");
    return i > 0 && i < 50 ? [t.slice(0, i), t.slice(i + 2)] : ["", t];
  }
  fetch("update/blockwelt-versionen.json", { cache: "no-store" })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (list) {
      if (!list) return;
      var all = (list.versionen || []).slice().reverse();
      var v = all.filter(function (x) { return x.id === list.neueste; })[0];
      if (v && document.getElementById("news-name")) {
        var t = split(v);
        document.getElementById("news-name").textContent = v.nameEn || v.name;
        hex(document.getElementById("news-name"));
        document.getElementById("news-date").textContent = v.datum + (t[0] ? ", " + t[0] : "");
        document.getElementById("news-text").textContent = t[1];
      }
      if (v && document.getElementById("version")) document.getElementById("version").textContent = v.nameEn || v.name;
      var rows = document.getElementById("versions");
      all.filter(function (x) { return x !== v; }).slice(0, 3).forEach(function (x) {
        if (!rows) return;
        var t = split(x), row = document.createElement("li");
        row.innerHTML = "<b></b> <span class=\"small\"></span><br>";
        row.children[0].textContent = x.nameEn || x.name;
        row.children[1].textContent = x.datum;
        row.appendChild(document.createTextNode((t[0] ? t[0] + ". " : "") + t[1]));
        rows.appendChild(row);
      });
    })
    .catch(function () { /* without the list the default text stays */ });

  // Discord link from config.js (empty: tab, banner and footer link disappear).
  var cfgLinks = window.JAYRAID || {};
  document.querySelectorAll("[data-discord]").forEach(function (a) {
    if (cfgLinks.discord) a.href = cfgLinks.discord;
    else a.hidden = true;
  });
  var band = document.getElementById("discord");
  if (band && !cfgLinks.discord) band.hidden = true;

  // ── The full game: every click gets a code and the launcher (Cloudflare Worker, see config.js) ──
  // Die Beta ist offen: kein Zaehler mehr auf der Seite. Die Grenze im Worker gilt noch, bis sie dort angehoben ist.
  var cfg = window.JAYRAID || {};
  var api = (cfg.testerApi || "").replace(/\/$/, "");
  // Nur beim Testen auf diesem PC: ?api=http://localhost:8787 statt des echten Zaehlers.
  if (location.hostname === "localhost" && new URLSearchParams(location.search).get("api")) api = new URLSearchParams(location.search).get("api");
  var claim = document.getElementById("claim");
  if (!claim) return;
  // Weder Windows noch Mac (Linux, Handy, iPad): den Hinweis beim Knopf hervorheben, damit niemand aus Versehen einen Platz nimmt.
  var osNote = document.getElementById("tester-os");
  var desktopMac = /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints < 2;
  if (osNote && !/Win/i.test(navigator.userAgent) && !desktopMac) osNote.classList.add("warn");
  var countEl = document.getElementById("tester-count"), textEl = document.getElementById("tester-text");
  if (cfg.preview) document.getElementById("preview-link").href = cfg.preview;

  function showCells(total, free) {
    if (countEl) countEl.textContent = "";
  }

  function full(total) {
    showCells(total, 0);
    claim.disabled = true;
    textEl.textContent = "The download is closed for a moment. Ask on the Discord, I'll open it again soon.";
    document.getElementById("preview").hidden = !cfg.preview;
  }

  function done(r) {
    showCells(r.gesamt, Math.max(0, r.gesamt - r.nr));
    document.getElementById("done-nr").textContent = "#" + r.nr;
    document.getElementById("done-code").textContent = r.code;
    var file = document.getElementById("done-file");
    file.href = URL.createObjectURL(new Blob([r.datei], { type: "text/plain" }));
    claim.hidden = true;
    textEl.hidden = true;
    var have = document.getElementById("have-code");
    if (have) have.hidden = true;
    document.getElementById("tester-done").hidden = false;
    // Gleich beides: erst die Code-Datei, dann den Launcher.
    file.click();
    setTimeout(function () { document.getElementById("done-launcher").click(); }, 700);
  }

  // Eine Zufallsmarke, die dieser Browser behaelt: wer noch einmal klickt, bekommt denselben Code
  // zurueck statt eines zweiten Platzes. Ohne Speicher (privates Fenster) gilt sie fuer diesen Besuch.
  function mark() {
    var m = null;
    try { m = localStorage.getItem("jayraid-platz"); } catch (e) { /* kein Speicher */ }
    if (m && /^[A-Za-z0-9_-]{16,64}$/.test(m)) return m;
    var bytes = new Uint8Array(18);
    crypto.getRandomValues(bytes);
    m = btoa(String.fromCharCode.apply(null, bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    try { localStorage.setItem("jayraid-platz", m); } catch (e) { /* kein Speicher */ }
    return m;
  }

  // Cloudflare Turnstile (config.js, turnstile: Site-Key; leer: ohne Pruefung).
  var check = null;
  if (cfg.turnstile && api) {
    var box = document.createElement("div");
    box.id = "turnstile";
    claim.parentNode.insertBefore(box, claim);
    window.jayraidTurnstile = function () {
      window.turnstile.render("#turnstile", { sitekey: cfg.turnstile, theme: "dark", callback: function (t) { check = t; } });
    };
    var ts = document.createElement("script");
    ts.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?onload=jayraidTurnstile";
    ts.async = true;
    document.head.appendChild(ts);
  }

  var refusals = {
    anschluss: "This connection already has a code. If you lost it, open this page in the browser you used before.",
    warten: "Many people are joining right now. Please try again in a few minutes.",
    pruefung: "Please complete the check above the button and try again."
  };

  if (!api) {
    // Noch kein Zaehler eingerichtet: die Plaetze sind noch nicht offen.
    showCells(50, 50);
    countEl.textContent = "";
    claim.disabled = true;
    textEl.textContent = "The download opens soon.";
  } else {
    fetch(api + "/stand", { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (s) { if (s.frei <= 0) full(s.gesamt); else showCells(s.gesamt, s.frei); })
      .catch(function () { countEl.textContent = ""; });
    claim.addEventListener("click", function () {
      claim.disabled = true;
      fetch(api + "/platz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ marke: mark(), turnstile: check || undefined })
      })
        .then(function (r) { return r.json(); })
        .then(function (r) {
          if (r.code) done(r);
          else if (r.fehler === "voll") full(r.gesamt || 50);
          else {
            claim.disabled = false;
            textEl.textContent = refusals[r.fehler] || "Something went wrong. Please try again.";
            if (r.fehler === "pruefung" && window.turnstile) { check = null; window.turnstile.reset("#turnstile"); }
          }
        })
        .catch(function () { claim.disabled = false; textEl.textContent = "No connection. Please try again in a moment."; });
    });
  }
})();
