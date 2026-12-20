// Die Kontoseite (account.html): anmelden mit Discord ueber den Konto-Server (Spiel/tools/konto-worker),
// dasselbe Konto wie im Launcher. Ablauf wie im Launcher, nur kommt Discord hierher zurueck:
//  1. Ein Geheimnis G wird gewuerfelt und nur in diesem Tab gemerkt (sessionStorage).
//  2. Weiter zu SERVER/anmelden?s=SHA256(G)&w=1, von dort zu Discord.
//  3. Zurueck kommt account.html#c=EINMALCODE (oder #fehler=...). Mit G und dem Code holt die Seite
//     ihre Sitzung (POST /anmelden/abholen). Ohne G aus diesem Tab nuetzt ein abgefangener Code nichts.
// Die Sitzung liegt danach im localStorage dieses Browsers, bis man sich abmeldet.
(function () {
  "use strict";
  var cfg = window.JAYRAID || {};
  var server = cfg.kontoApi || "https://jayraid-konto.jayraid-tester.workers.dev";
  // Zum Pruefen auf dem eigenen Rechner: ?server=http://127.0.0.1:PORT (nur wenn die Seite selbst lokal laeuft).
  // Der Testserver bleibt fuer diesen Tab gemerkt, auch ueber den Umweg zu Discord.
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    var probe = new URLSearchParams(location.search).get("server");
    try { if (probe) sessionStorage.setItem("jayraid-konto-server", probe); else probe = sessionStorage.getItem("jayraid-konto-server"); } catch (e) { }
    if (probe && /^http:\/\/127\.0\.0\.1:\d+$/.test(probe)) server = probe;
  }

  var TOKEN = "jayraid-konto", GEHEIM = "jayraid-konto-geheim";
  var $ = function (id) { return document.getElementById(id); };
  var me = null;

  function token() { try { return localStorage.getItem(TOKEN); } catch (e) { return null; } }
  function setToken(t) { try { if (t) localStorage.setItem(TOKEN, t); else localStorage.removeItem(TOKEN); } catch (e) { } }

  function api(pfad, body) {
    var kopf = {};
    var t = token();
    if (t) kopf.Authorization = "Bearer " + t;
    if (body !== undefined) kopf["Content-Type"] = "application/json";
    return fetch(server + pfad, { method: body === undefined ? "GET" : "POST", headers: kopf, body: body === undefined ? undefined : JSON.stringify(body) })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (r.status === 401 && t) { setToken(null); show(null); }
          return { ok: r.ok, status: r.status, data: j };
        });
      }, function () { return { ok: false, status: 0, data: { fehler: "offline" } }; });
  }

  var refusals = {
    offline: "No connection to the account server. Please try again.",
    vergeben: "That name is taken.", warten: "Too many tries. Please wait a little.",
    unbekannt: "No player with that name.", selbst: "That is you.", voll: "That friend list is full.",
    laenge: "The name needs 3 to 20 characters.",
    zeichen: "Only letters, digits, spaces, _ and - please.", code: "The sign-in expired. Please try again.",
    abgebrochen: "Sign-in cancelled.", discord: "Discord did not confirm the sign-in. Please try again.",
    abgelaufen: "The sign-in expired. Please try again."
  };
  function refusal(code) { return refusals[code] || "Something went wrong. Please try again."; }
  function say(id, text, good) { var el = $(id); el.textContent = text || ""; el.className = "msg" + (good ? " good" : ""); }

  // --- Anmelden ---

  function b64url(bytes) {
    var s = ""; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function sha256hex(text) {
    return crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)).then(function (h) {
      return Array.prototype.map.call(new Uint8Array(h), function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
    });
  }

  function signIn() {
    var g = b64url(crypto.getRandomValues(new Uint8Array(32)));
    try { sessionStorage.setItem(GEHEIM, g); } catch (e) { say("out-msg", "Your browser blocks storage for this page, so signing in can't work."); return; }
    $("go").disabled = true;
    sha256hex(g).then(function (s) { location.href = server + "/anmelden?s=" + s + "&w=1"; });
  }

  /** Zurueck von Discord: den Einmal-Code gegen eine Sitzung tauschen. */
  function finish() {
    var hash = new URLSearchParams(location.hash.slice(1));
    if (!hash.has("c") && !hash.has("fehler")) return Promise.resolve(false);
    // Den Code sofort aus der Adresszeile nehmen (Verlauf, Lesezeichen).
    history.replaceState(null, "", location.pathname + location.search);
    var g = null;
    try { g = sessionStorage.getItem(GEHEIM); sessionStorage.removeItem(GEHEIM); } catch (e) { }
    if (hash.has("fehler")) { show(null); say("out-msg", refusal(hash.get("fehler"))); return Promise.resolve(true); }
    if (!g) { show(null); say("out-msg", refusal("code")); return Promise.resolve(true); }
    return api("/anmelden/abholen", { geheim: g, code: hash.get("c"), geraet: "Web" }).then(function (r) {
      if (!r.ok || !r.data.token) { show(null); say("out-msg", refusal(r.data.fehler)); return true; }
      setToken(r.data.token);
      show(r.data.ich);
      if (r.data.neu) say("profile-msg", "Welcome! You can change your name here.", true);
      loadFriends();
      return true;
    });
  }

  // --- Anzeige ---

  function picture(box, url, name) {
    box.textContent = "";
    if (url) {
      var img = document.createElement("img");
      img.alt = ""; img.referrerPolicy = "no-referrer"; img.src = server + url;
      img.onerror = function () { picture(box, null, name); };
      box.appendChild(img);
    } else {
      var s = document.createElement("span");
      s.textContent = (name || "?").charAt(0).toUpperCase();
      box.appendChild(s);
    }
  }

  function date(ms) { var d = new Date(ms); return ("0" + d.getDate()).slice(-2) + "." + ("0" + (d.getMonth() + 1)).slice(-2) + "." + d.getFullYear(); }

  function show(ich) {
    me = ich;
    $("out").hidden = !!ich;
    $("in").hidden = !ich;
    $("go").disabled = false;
    if (!ich) return;
    picture($("me-pic"), ich.avatar, ich.name);
    $("me-name").textContent = ich.name;
    $("me-dot").className = "dot" + (ich.sichtbar ? " on" : "");
    $("me-seen").textContent = ich.sichtbar ? "Online for your friends" : "Hidden from your friends";
    $("me-since").textContent = "Member since " + date(ich.seit);
    var tag = $("me-tag");
    tag.textContent = ich.abzeichen === "dev" ? "DEVELOPER" : ich.abzeichen === "tester" ? "TESTER" : "DISCORD";
    tag.className = "tag" + (ich.abzeichen ? " badge" : "");
    if (document.activeElement !== $("name")) $("name").value = ich.name;
    $("seen").textContent = ich.sichtbar ? "Online: visible" : "Online: hidden";
  }

  function ago(ms) {
    var min = Math.max(1, Math.round((Date.now() - ms) / 60000));
    if (min < 60) return "Last seen " + min + " min ago";
    var h = Math.round(min / 60);
    if (h < 48) return "Last seen " + h + " h ago";
    return "Last seen " + Math.round(h / 24) + " days ago";
  }

  function status(p) {
    if (p.status === "spielt") return ["play", "Playing Jayraid"];
    if (p.status === "launcher") return ["on", "In the launcher"];
    return ["", p.zuletzt ? ago(p.zuletzt) : "Offline"];
  }

  function section(box, title, people, row) {
    box.textContent = "";
    if (!people.length && title !== "friends") return;
    var h = document.createElement("h3");
    h.textContent = title === "friends" ? "Your friends" : title;
    box.appendChild(h);
    if (!people.length) {
      var p = document.createElement("p"); p.className = "empty";
      p.textContent = "No friends yet. Add one by their player name.";
      box.appendChild(p); return;
    }
    var ul = document.createElement("ul"); ul.className = "people";
    people.forEach(function (person) { ul.appendChild(row(person)); });
    box.appendChild(ul);
  }

  function person(p, line, dotClass, buttons) {
    var li = document.createElement("li");
    var pic = document.createElement("div"); pic.className = "hexpic small"; picture(pic, p.avatar, p.name);
    var who = document.createElement("div"); who.className = "who";
    var b = document.createElement("b"); b.textContent = p.name;
    if (p.abzeichen) b.textContent += p.abzeichen === "dev" ? "  · developer" : "  · tester";
    var sub = document.createElement("div");
    if (dotClass !== null) { var d = document.createElement("span"); d.className = "dot" + (dotClass ? " " + dotClass : ""); sub.appendChild(d); }
    sub.appendChild(document.createTextNode(line));
    who.appendChild(b); who.appendChild(sub);
    li.appendChild(pic); li.appendChild(who);
    buttons.forEach(function (spec) {
      var btn = document.createElement("button");
      btn.type = "button"; btn.className = "btn" + (spec[2] ? " main" : ""); btn.textContent = spec[0];
      btn.onclick = function () { btn.disabled = true; spec[1](); };
      li.appendChild(btn);
    });
    return li;
  }

  function act(was, id, confirmText) {
    if (confirmText && !confirm(confirmText)) { loadFriends(); return; }
    api("/freunde/" + was, { id: id }).then(function (r) {
      say("friends-msg", r.ok ? "" : refusal(r.data.fehler));
      loadFriends();
    });
  }

  function loadFriends() {
    if (!me) return;
    api("/freunde").then(function (r) {
      if (!r.ok) { if (r.status !== 401) say("friends-msg", refusal(r.data.fehler)); return; }
      var f = r.data;
      var order = { spielt: 0, launcher: 1, offline: 2 };
      f.freunde.sort(function (a, b) { return order[a.status] - order[b.status] || a.name.localeCompare(b.name); });
      section($("requests"), "Requests", f.rein, function (p) {
        return person(p, "wants to be your friend", null, [["Accept", function () { act("annehmen", p.id); }, true], ["Decline", function () { act("ablehnen", p.id); }]]);
      });
      section($("friends"), "friends", f.freunde, function (p) {
        var s = status(p);
        return person(p, s[1], s[0], [["Remove", function () { act("entfernen", p.id, "Remove " + p.name + " from your friends?"); }]]);
      });
      section($("sent"), "Sent", f.raus, function (p) {
        return person(p, "request sent", null, [["Cancel", function () { act("ablehnen", p.id); }]]);
      });
    });
  }

  // --- Knoepfe ---

  $("go").onclick = signIn;

  $("name-form").onsubmit = function (e) {
    e.preventDefault();
    var name = $("name").value.trim();
    if (!me || name === me.name) return;
    api("/ich", { name: name }).then(function (r) {
      if (!r.ok) { say("profile-msg", refusal(r.data.fehler)); return; }
      show(r.data); say("profile-msg", "Name saved.", true);
    });
  };

  $("seen").onclick = function () {
    if (!me) return;
    $("seen").disabled = true;
    api("/ich", { sichtbar: !me.sichtbar }).then(function (r) {
      $("seen").disabled = false;
      if (!r.ok) { say("profile-msg", refusal(r.data.fehler)); return; }
      show(r.data);
    });
  };

  $("add-form").onsubmit = function (e) {
    e.preventDefault();
    var name = $("add").value.trim();
    if (!name) return;
    api("/freunde/anfragen", { name: name }).then(function (r) {
      if (!r.ok) { say("friends-msg", refusal(r.data.fehler)); return; }
      $("add").value = "";
      say("friends-msg", r.data.freunde ? "You are friends now." : r.data.schon === "freunde" ? "You are already friends." : "Request sent.", true);
      loadFriends();
    });
  };

  $("signout").onclick = function () {
    api("/abmelden", {}).then(function () { setToken(null); show(null); });
  };
  $("everywhere").onclick = function () {
    if (!confirm("Sign out on every PC and browser where you are signed in, this one included?")) return;
    api("/abmelden/ueberall", {}).then(function () { setToken(null); show(null); });
  };
  $("delete").onclick = function () {
    if (!confirm("Delete your Jayraid account with your name, your friends and the linked key? Your key itself stays valid, and your worlds stay on your PC.")) return;
    api("/loeschen", {}).then(function (r) {
      if (!r.ok) { say("profile-msg", refusal(r.data.fehler)); return; }
      setToken(null); show(null); say("out-msg", "Your account is deleted.", true);
    });
  };

  // --- Start ---

  finish().then(function (handled) {
    if (handled) return;
    if (!token()) { show(null); return; }
    api("/ich").then(function (r) {
      if (r.ok) { show(r.data); loadFriends(); }
      else if (r.status !== 401) { show(null); say("out-msg", refusal(r.data.fehler)); }
    });
  });
  // Freunde frisch halten, solange die Seite offen ist.
  setInterval(function () { if (me && !document.hidden) loadFriends(); }, 60000);
})();
