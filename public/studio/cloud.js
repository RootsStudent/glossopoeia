/* Glossopoeia: saves the studio workspace to the signed-in account, keeps a copy on this device for
   offline use, and syncs when the connection comes back. Loaded before app.js, which uses
   window.GlossoCloud as its storage when it exists. */
(function () {
  "use strict";
  var qs = new URLSearchParams(location.search), pid = qs.get("p");
  var preview = qs.get("view") === "1";   // owner/editor previewing what viewers see
  if (!pid || !/^[0-9a-f-]{36}$/i.test(pid)) { location.replace("/dashboard"); return; }

  var API = "/api/workspace/" + pid;
  var version = 0, readOnly = false, pending = null, timer = null, inFlight = false, conflict = false, warnedRO = false;

  /* ---- device cache (IndexedDB) ---- */
  var dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise(function (res, rej) {
      if (!window.indexedDB) return rej(new Error("no indexedDB"));
      var r = indexedDB.open("glossopoeia-studio", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("kv"); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
    return dbp;
  }
  function cacheGet() {
    return db().then(function (d) { return new Promise(function (res) { var q = d.transaction("kv").objectStore("kv").get(pid); q.onsuccess = function () { res(q.result || null); }; q.onerror = function () { res(null); }; }); }).catch(function () { return null; });
  }
  function cachePut(v) {
    return db().then(function (d) { return new Promise(function (res) { var t = d.transaction("kv", "readwrite"); t.objectStore("kv").put(v, pid); t.oncomplete = res; t.onerror = res; }); }).catch(function () {});
  }

  /* ---- status in the header ---- */
  function status(text, kind) {
    var el = document.getElementById("g-sync"); if (!el) return;
    el.hidden = !text; el.textContent = text || ""; el.className = "gsync" + (kind ? " " + kind : "");
  }
  function say(msg) {
    var t = document.getElementById("toast"); if (!t) return;
    t.textContent = msg; t.hidden = false; clearTimeout(say.t); say.t = setTimeout(function () { t.hidden = true; }, 5000);
  }

  function setupPage(name, role) {
    function go() {
      if (name) document.title = name + " · Glossopoeia";
      var share = document.getElementById("g-share");
      if (share) { share.href = "/p/" + pid + "/settings"; share.hidden = false; }
      var menu = document.getElementById("g-menu");
      if (menu) { menu.hidden = false; menu.onclick = function () { openMenu(name, role); }; }
      var eye = document.getElementById("g-view");
      if (eye && role !== "viewer") {
        eye.hidden = false;
        eye.href = location.pathname + "?p=" + pid + (role === "preview" ? "" : "&view=1");
        eye.title = role === "preview" ? "Exit view mode" : "View mode: see what viewers see";
        eye.setAttribute("aria-label", eye.title);
        if (role === "preview") eye.classList.add("on");
      }
      var more = document.getElementById("v-more");
      if (more && !document.getElementById("g-projcard")) {
        var card = document.createElement("div"); card.className = "card"; card.id = "g-projcard";
        card.innerHTML = '<h3></h3><p class="hint"></p><div class="inline">' +
          '<a class="btn primary" href="/p/' + pid + '/settings">Share and members</a>' +
          (role === "preview" || role === "viewer" ? '' : '<a class="btn" id="g-preview" href="">View mode</a>') +
          '<a class="btn" href="/dashboard">All projects</a><a class="btn" href="/settings">Account</a></div>' +
          '<label class="lab" for="g-theme">Appearance</label><select id="g-theme" class="inp"><option value="system">Match this device</option><option value="light">Light</option><option value="dark">Dark</option></select>' +
          '<form method="post" action="/auth/signout" class="inline"><button class="btn danger" type="submit">Sign out</button></form>';
        card.querySelector("h3").textContent = name || "This project";
        var pv = card.querySelector("#g-preview"); if (pv) pv.href = location.pathname + "?p=" + pid + "&view=1" + (location.hash || "");
        card.querySelector("p").textContent = role === "preview" ? "View mode: this is what viewers see." : role === "viewer" ? "You can view this project. Ask the owner to make you an editor to change it." : "Saved to your Glossopoeia account as you work.";
        var head = more.querySelector("h2"); more.insertBefore(card, head ? head.nextSibling : more.firstChild);
        var th = card.querySelector("#g-theme"), cur = "system";
        try { cur = localStorage.getItem("theme") || "system"; } catch (e) {}
        th.value = cur === "light" || cur === "dark" ? cur : "system";
        th.onchange = function () {
          try { localStorage.setItem("theme", th.value); } catch (e) {}
          if (th.value === "system") document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", th.value);
        };
      }
      if (role === "viewer") status("View only", "ro");
      if (role === "preview") {
        status("Viewer preview", "ro");
        var bar = document.createElement("div"); bar.className = "previewbar"; bar.setAttribute("role", "status");
        bar.innerHTML = "<span>You’re seeing this project the way people you share it with see it. Nothing can be changed here.</span>";
        var exit = document.createElement("a"); exit.className = "btn small"; exit.textContent = "Exit view mode";
        exit.href = location.pathname + "?p=" + pid + location.hash;
        bar.appendChild(exit);
        var app = document.querySelector(".appbar"); if (app) app.parentNode.insertBefore(bar, app.nextSibling);
      }
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
  }

  /* ☰ menu: every project, this project's sharing, account, appearance, sign out */
  function openMenu(name, role) {
    if (document.getElementById("g-drawer")) return;
    var wrap = document.createElement("div"); wrap.id = "g-drawer"; wrap.setAttribute("role", "dialog"); wrap.setAttribute("aria-modal", "true"); wrap.setAttribute("aria-label", "Menu");
    var shade = document.createElement("button"); shade.className = "gd-shade"; shade.type = "button"; shade.setAttribute("aria-label", "Close menu");
    var panel = document.createElement("aside"); panel.className = "gd-panel";
    function close() { wrap.remove(); document.removeEventListener("keydown", esc); }
    function esc(e) { if (e.key === "Escape") close(); }
    shade.onclick = close; document.addEventListener("keydown", esc);
    function el(tag, cls, text) { var x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; }
    function linkTo(href, text, cls) { var a = el("a", cls || "gd-link", text); a.href = href; return a; }
    var head = el("div", "gd-head"); head.appendChild(el("div", "gd-title", "Glossopoeia")); var who = el("div", "gd-who", ""); head.appendChild(who);
    panel.appendChild(head);
    var body = el("nav", "gd-body");
    body.appendChild(el("p", "gd-sec", "This project"));
    var cur = el("p", "gd-cur", name || "This project"); body.appendChild(cur);
    body.appendChild(linkTo("/p/" + pid + "/settings", "Share and members"));
    if (role !== "viewer") body.appendChild(linkTo(location.pathname + "?p=" + pid + (role === "preview" ? "" : "&view=1") + location.hash, role === "preview" ? "Exit view mode" : "View mode (what viewers see)"));
    body.appendChild(linkTo("#/more", "Settings and data"));
    body.appendChild(el("p", "gd-sec", "Your projects"));
    var list = el("div", "gd-list"); list.appendChild(el("p", "gd-muted", "Loading…")); body.appendChild(list);
    body.appendChild(linkTo("/projects/new", "+ New project"));
    body.appendChild(linkTo("/dashboard", "Dashboard"));
    body.appendChild(el("p", "gd-sec", "Account"));
    body.appendChild(linkTo("/settings", "Account settings"));
    var th = el("select", "inp gd-theme"); th.setAttribute("aria-label", "Appearance");
    [["system", "Appearance: match this device"], ["light", "Appearance: light"], ["dark", "Appearance: dark"]].forEach(function (o) { var op = el("option", null, o[1]); op.value = o[0]; th.appendChild(op); });
    try { th.value = localStorage.getItem("theme") || "system"; } catch (e) {}
    th.onchange = function () { try { localStorage.setItem("theme", th.value); } catch (e) {} if (th.value === "system") document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", th.value); var t2 = document.getElementById("g-theme"); if (t2) t2.value = th.value; };
    body.appendChild(th);
    if (window.GlossoSound) {
      var snd = el("label", "gd-sound"), cb = el("input"); cb.type = "checkbox"; cb.checked = window.GlossoSound.get().on;
      cb.onchange = function () { window.GlossoSound.set({ on: cb.checked }); if (cb.checked) window.GlossoSound.play("saved", true); };
      snd.appendChild(cb); snd.appendChild(el("span", null, "Sound effects")); body.appendChild(snd);
      body.appendChild(linkTo("#/more", "Volume and sound settings"));
    }
    var out = el("form", "gd-out"); out.method = "post"; out.action = "/auth/signout"; var ob = el("button", "btn danger", "Sign out"); ob.type = "submit"; out.appendChild(ob); body.appendChild(out);
    panel.appendChild(body);
    body.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("a")) close(); });
    wrap.appendChild(shade); wrap.appendChild(panel); document.body.appendChild(wrap);
    fetch("/api/projects", { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (o) {
      list.textContent = "";
      if (!o) { list.appendChild(el("p", "gd-muted", "Couldn’t load your projects (offline?).")); return; }
      who.textContent = o.user || "";
      o.projects.forEach(function (p) {
        var a = linkTo("/studio/index.html?p=" + p.id, p.name + (p.shared ? " · shared" : ""), "gd-link" + (p.id === pid ? " on" : ""));
        if (p.id === pid) a.setAttribute("aria-current", "page");
        list.appendChild(a);
      });
    }).catch(function () { list.textContent = ""; list.appendChild(el("p", "gd-muted", "Couldn’t load your projects (offline?).")); });
  }

  function fail(msg) {
    var b = document.getElementById("boot");
    if (b) { b.hidden = false; b.textContent = msg; }
    var a = document.createElement("p"); a.innerHTML = '<a href="/dashboard">Back to your projects</a>';
    if (b) b.appendChild(a);
  }

  function load() {
    var ctl = window.AbortController ? new AbortController() : null;
    var to = setTimeout(function () { if (ctl) ctl.abort(); }, 15000);
    return fetch(API, { credentials: "same-origin", cache: "no-store", signal: ctl ? ctl.signal : undefined }).then(function (r) {
      clearTimeout(to);
      if (r.status === 401) { location.replace("/login?next=" + encodeURIComponent(location.pathname + location.search)); return new Promise(function () {}); }
      if (r.status === 404 || r.status === 403) { fail("This project doesn't exist, or you don't have access to it."); return new Promise(function () {}); }
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json().then(function (o) {
        version = o.version || 0; readOnly = o.role === "viewer" || preview; GC.readOnly = readOnly; GC.name = o.name || "";
        setupPage(o.name, preview ? "preview" : o.role);
        return cacheGet().then(function (c) {
          // edits made offline on this device that the server hasn't seen yet win
          if (c && c.dirty && c.version === version && !readOnly) { pending = c.data; schedule(500); status("Syncing…"); return c.data; }
          var str = o.data ? JSON.stringify(o.data) : null;
          if (str) cachePut({ data: str, version: version, dirty: false });
          return str;
        });
      });
    }).catch(function (err) {
      clearTimeout(to);
      return cacheGet().then(function (c) {
        if (c) { version = c.version; setupPage("", ""); status("Offline", "warn"); if (c.dirty) pending = c.data; return c.data; }
        throw err;
      });
    });
  }

  function schedule(ms) { clearTimeout(timer); timer = setTimeout(push, ms); }

  function push(force) {
    if (!pending || inFlight || (conflict && !force)) return;
    inFlight = true; status("Saving…");
    var body = pending; pending = null;
    fetch(API, { method: "PUT", credentials: "same-origin", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ baseVersion: version, force: !!force, data: JSON.parse(body) }) })
      .then(function (r) {
        if (r.status === 409) return r.json().then(function (o) { conflict = true; pending = pending || body; showConflict(); status("Not saved", "bad"); });
        if (r.status === 401) { pending = pending || body; status("Signed out", "bad"); say("You were signed out. Sign in again in another tab, then come back; your changes are kept on this device."); return; }
        if (r.status === 403) { readOnly = true; status("View only", "ro"); return; }
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json().then(function (o) {
          version = o.version; conflict = false;
          if (!pending) { cachePut({ data: body, version: version, dirty: false }); status("Saved", "ok"); setTimeout(function () { if (!pending && !inFlight) status(""); }, 2500); }
        });
      })
      .catch(function () { pending = pending || body; status("Offline: will sync", "warn"); schedule(30000); })
      .then(function () { inFlight = false; if (pending && !conflict) schedule(800); });
  }

  function showConflict() {
    if (document.getElementById("g-conflict")) return;
    var box = document.createElement("div"); box.id = "g-conflict"; box.className = "update"; box.setAttribute("role", "alert");
    box.innerHTML = "<span>Someone changed this project on another device.</span>";
    var reload = document.createElement("button"); reload.className = "btn primary small"; reload.type = "button"; reload.textContent = "Load theirs";
    reload.onclick = function () { cachePut({ data: null, version: 0, dirty: false }).then(function () { location.reload(); }); };
    var keep = document.createElement("button"); keep.className = "btn small"; keep.type = "button"; keep.textContent = "Keep mine";
    keep.onclick = function () { box.remove(); conflict = false; push(true); };
    box.appendChild(reload); box.appendChild(keep); document.body.appendChild(box);
  }

  window.addEventListener("online", function () { if (pending) schedule(200); });
  window.addEventListener("beforeunload", function (e) { if (pending || inFlight) { if (pending) push(); e.preventDefault(); e.returnValue = ""; } });

  var GC = window.GlossoCloud = {
    projectId: pid, readOnly: false, name: "",
    load: load,
    save: function (str) {
      if (readOnly) { if (!warnedRO) { warnedRO = true; say("You can view this project but not change it. Ask the owner to make you an editor."); } return Promise.resolve("cloud"); }
      pending = str;
      cachePut({ data: str, version: version, dirty: true });
      status("Unsaved…"); schedule(1200);
      return Promise.resolve("cloud");
    },
    clear: function () { return Promise.resolve(); },
    flush: function () { if (pending) push(); }
  };
})();
