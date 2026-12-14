/* Glossopoeia: saves the studio workspace to the signed-in account, keeps a copy on this device for
   offline use, and syncs when the connection comes back. Loaded before app.js, which uses
   window.GlossoCloud as its storage when it exists. */
(function () {
  "use strict";
  var qs = new URLSearchParams(location.search), pid = qs.get("p");
  var preview = qs.get("view") === "1";   // owner/editor previewing what viewers see
  if (!pid || !/^[0-9a-f-]{36}$/i.test(pid)) { location.replace("/dashboard"); return; }

  var API = "/api/workspace/" + pid;
  var version = 0, readOnly = false, pending = null, timer = null, inFlight = false, conflict = false, warnedRO = false, activity = [];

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
      // the ☰ menu is global navigation (projects, Explore, account); on phones it also carries the project's items
      var menu = document.getElementById("g-menu");
      if (menu) { menu.hidden = false; menu.onclick = function () { openMenu(name, role); }; }
      ["g-share", "g-guide", "g-more"].forEach(function (id) { var x = document.getElementById(id); if (x) x.hidden = true; });
      var eye = document.getElementById("g-view");
      if (eye) {
        eye.hidden = role !== "preview";   // only while previewing, as the way back out
        eye.href = location.pathname + "?p=" + pid;
        eye.title = "Exit view mode"; eye.setAttribute("aria-label", eye.title); eye.classList.add("on");
      }
      if (role === "viewer") status("View only", "ro");
      if (role === "guest") status("Published", "ro");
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

  /* ☰ menu: this project, a few recent projects, account. Short on purpose. */
  var ICON = {
    share: '<path d="M16 8a3 3 0 1 0-2.9-3.7L8.6 6.9a3 3 0 1 0 0 4.2l4.5 2.6A3 3 0 1 0 14 12l-4.5-2.6a3 3 0 0 0 0-.8L14 6"/>',
    eye: '<path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    book: '<path d="M5 4.5h9.5a2.5 2.5 0 0 1 2.5 2.5v12.5H7.5A2.5 2.5 0 0 1 5 17z"/><path d="M5 17a2.5 2.5 0 0 1 2.5-2.5H17"/>',
    grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    user: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 19.5c1.2-3.5 4-5 7-5s5.8 1.5 7 5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    moon: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
    auto: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" stroke="none"/>',
    sound: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
    mute: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
    out: '<path d="M14 4.5h4.5v15H14"/><path d="M10 8l-4 4 4 4M6 12h9"/>',
    globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.5 3.5 5.5 3.5 8.5s-1 6-3.5 8.5c-2.5-2.5-3.5-5.5-3.5-8.5s1-6 3.5-8.5z"/>',
    star: '<path d="M12 4l2.4 5 5.4.7-4 3.8 1 5.4L12 16.3 7.2 18.9l1-5.4-4-3.8 5.4-.7z"/>',
    folder: '<path d="M3.5 6.5A1.5 1.5 0 0 1 5 5h4.3l2 2.2H19a1.5 1.5 0 0 1 1.5 1.5v9.8A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5z"/>'
  };
  var THEMES = [["system", "Auto", "auto"], ["light", "Light", "sun"], ["dark", "Dark", "moon"]];
  var PUBLISHED = false;
  function openMenu(name, role) {
    if (document.getElementById("g-drawer")) return;
    var wrap = document.createElement("div"); wrap.id = "g-drawer"; wrap.setAttribute("role", "dialog"); wrap.setAttribute("aria-modal", "true"); wrap.setAttribute("aria-label", "Menu");
    var shade = document.createElement("button"); shade.className = "gd-shade"; shade.type = "button"; shade.setAttribute("aria-label", "Close menu");
    var panel = document.createElement("aside"); panel.className = "gd-panel";
    function close() { wrap.remove(); document.removeEventListener("keydown", esc); }
    function esc(e) { if (e.key === "Escape") close(); }
    shade.onclick = close; document.addEventListener("keydown", esc);
    function el(tag, cls, text) { var x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; }
    function icon(k) { var sp = el("span", "gd-ic"); sp.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICON[k] + "</svg>"; return sp; }
    function row(tag, k, text, extra) { var r = el(tag, "gd-row"); r.appendChild(icon(k)); var t = el("span", "gd-txt", text); r.appendChild(t); if (extra) r.appendChild(el("span", "gd-val", extra)); return r; }
    function linkRow(href, k, text, extra) { var a = row("a", k, text, extra); a.href = href; return a; }
    function btnRow(k, text, extra, fn) { var b = row("button", k, text, extra); b.type = "button"; b.onclick = fn; return b; }
    function sec(text) { return el("p", "gd-sec", text); }

    var head = el("div", "gd-head"); var tt = el("div", "gd-title"); var mk = el("span", "gd-mk", "γ"); tt.appendChild(mk); tt.appendChild(document.createTextNode("Glossopoeia")); head.appendChild(tt); var who = el("div", "gd-who", ""); head.appendChild(who); panel.appendChild(head);
    var body = el("nav", "gd-body");

    if (role === "guest") {
      // someone without an account looking at a published project
      body.appendChild(sec(name || "This project"));
      body.appendChild(linkRow("/explore/" + pid, "star", "About this project"));
      body.appendChild(linkRow("#/guide", "book", "Guide"));
      body.appendChild(sec("Glossopoeia"));
      body.appendChild(linkRow("/explore", "globe", "Explore published work"));
      body.appendChild(linkRow("/signup?next=" + encodeURIComponent("/explore/" + pid), "plus", "Create an account", ""));
      body.appendChild(linkRow("/login?next=" + encodeURIComponent(location.pathname + location.search), "user", "Sign in"));
      panel.appendChild(body); wrap.appendChild(shade); wrap.appendChild(panel); document.body.appendChild(wrap);
      body.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("a")) close(); });
      return;
    }
    // the same menu as on the rest of the site, with this conlang's own section added
    var nb = el("a", "gd-new"); nb.href = "/projects/new"; nb.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>'; nb.appendChild(document.createTextNode("New project")); body.appendChild(nb);
    body.appendChild(linkRow("/dashboard", "grid", "Home"));
    body.appendChild(linkRow("/projects", "folder", "My projects"));
    body.appendChild(linkRow("/shared", "user", "Shared with me"));
    body.appendChild(linkRow("/starred", "star", "Starred"));
    body.appendChild(linkRow("/trash", "out", "Trash"));
    body.appendChild(linkRow("/explore", "globe", "Explore published work"));

    // this project: on a computer these are in the sidebar, so the menu shows them on phones only
    var projSec = el("div", "gd-proj");
    projSec.appendChild(sec(name || "This project"));
    if (PUBLISHED) projSec.appendChild(linkRow("/explore/" + pid, "star", "Its Explore page"));
    projSec.appendChild(linkRow("/p/" + pid + "/settings", "share", role === "viewer" ? "Sharing" : "Share and publish"));
    if (role !== "viewer") projSec.appendChild(linkRow(location.pathname + "?p=" + pid + (role === "preview" ? "" : "&view=1") + location.hash, "eye", role === "preview" ? "Exit view mode" : "View as a viewer"));
    projSec.appendChild(linkRow("#/more", "gear", "Import and export"));
    projSec.appendChild(linkRow("#/guide", "book", "Guide"));
    body.appendChild(projSec);


    body.appendChild(sec("Recent"));
    var recent = el("div", "gd-recent"); body.appendChild(recent);

    body.appendChild(sec("You"));
    body.appendChild(linkRow("/settings", "user", "Account settings"));
    // one button that cycles the appearance
    function curTheme() { var t = "system"; try { t = localStorage.getItem("theme") || "system"; } catch (e) {} return THEMES.filter(function (x) { return x[0] === t; })[0] || THEMES[0]; }
    function applyTheme(t) { try { localStorage.setItem("theme", t); } catch (e) {} if (t === "system") document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", t); var t2 = document.getElementById("g-theme"); if (t2) t2.textContent = "Appearance: " + ({ system: "Auto", light: "Light", dark: "Dark" }[t]); }
    var themeBtn = btnRow(curTheme()[2], "Appearance", curTheme()[1], function () {
      var c = curTheme(), nx = THEMES[(THEMES.indexOf(c) + 1) % THEMES.length]; applyTheme(nx[0]);
      themeBtn.querySelector(".gd-val").textContent = nx[1]; themeBtn.querySelector(".gd-ic").innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICON[nx[2]] + "</svg>";
      themeBtn.setAttribute("aria-label", "Appearance: " + nx[1] + ". Tap to change.");
    });
    themeBtn.setAttribute("aria-label", "Appearance: " + curTheme()[1] + ". Tap to change.");
    body.appendChild(themeBtn);
    if (false && window.GlossoSound) {   // sound effects are off in the workspace
      var S = window.GlossoSound, sndBtn = btnRow(S.get().on ? "sound" : "mute", "Sound effects", S.get().on ? "On" : "Off", function () {
        var on = !S.get().on; S.set({ on: on }); if (on) S.play("saved", true);
        sndBtn.querySelector(".gd-val").textContent = on ? "On" : "Off"; sndBtn.querySelector(".gd-ic").innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICON[on ? "sound" : "mute"] + "</svg>";
      });
      body.appendChild(sndBtn);
    }
    var out = el("form", "gd-out"); out.method = "post"; out.action = "/auth/signout";
    var ob = row("button", "out", "Sign out"); ob.type = "submit"; ob.classList.add("danger"); out.appendChild(ob); body.appendChild(out);

    panel.appendChild(body);
    body.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("a")) close(); });
    wrap.appendChild(shade); wrap.appendChild(panel); document.body.appendChild(wrap);
    var first = body.querySelector("a, button"); if (first) first.focus({ preventScroll: true });

    fetch("/api/projects", { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (o) {
      if (!o) return;
      who.textContent = o.user || "";
      o.projects.filter(function (p) { return p.id !== pid; }).slice(0, 4).forEach(function (p) {
        recent.appendChild(linkRow("/studio/index.html?p=" + p.id, "folder", p.name, p.shared ? "shared" : ""));
      });
    }).catch(function () {});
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
        version = o.version || 0; readOnly = o.role === "viewer" || o.role === "guest" || preview; GC.readOnly = readOnly; GC.name = o.name || "";
        PUBLISHED = !!o.published; GC.guest = o.role === "guest";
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
    // what changed since the last save, for the activity list on Home; kept for the next try if this one fails
    var acts = activity; activity = [];
    fetch(API, { method: "PUT", credentials: "same-origin", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ baseVersion: version, force: !!force, data: JSON.parse(body), activity: acts.length ? acts : undefined }) })
      .then(function (r) {
        if (!r.ok) activity = acts.concat(activity).slice(-40);
        if (r.status === 409) return r.json().then(function (o) { conflict = true; pending = pending || body; showConflict(); status("Not saved", "bad"); });
        if (r.status === 401) { pending = pending || body; status("Signed out", "bad"); say("You were signed out. Sign in again in another tab, then come back; your changes are kept on this device."); return; }
        if (r.status === 403) { readOnly = true; status("View only", "ro"); return; }
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json().then(function (o) {
          version = o.version; conflict = false;
          if (!pending) { cachePut({ data: body, version: version, dirty: false }); status("Saved", "ok"); setTimeout(function () { if (!pending && !inFlight) status(""); }, 2500); }
        });
      })
      .catch(function () { pending = pending || body; if (acts.length && activity.indexOf(acts[0]) < 0) activity = acts.concat(activity).slice(-40); status("Offline: will sync", "warn"); schedule(30000); })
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
    /* the studio describes each save; repeated changes of one kind to one language are folded together */
    addActivity: function (items) {
      (items || []).forEach(function (it) {
        var same = activity.filter(function (x) { return x.kind === it.kind && x.lang === it.lang; })[0];
        if (same) { same.n += it.n; same.sample = it.sample.concat(same.sample.filter(function (z) { return it.sample.indexOf(z) < 0; })).slice(0, 3); same.target = it.target; same.area = it.area; }
        else activity.push(it);
      });
      if (activity.length > 40) activity = activity.slice(-40);
    },
    save: function (str) {
      if (readOnly) { if (!warnedRO) { warnedRO = true; say(GC.guest ? "This is a published conlang, so it can't be changed here. Sign in and make your own copy from its Explore page to change it." : "You can view this project but not change it. Ask the owner to make you an editor."); } return Promise.resolve("cloud"); }
      pending = str;
      cachePut({ data: str, version: version, dirty: true });
      status("Unsaved…"); schedule(1200);
      return Promise.resolve("cloud");
    },
    clear: function () { return Promise.resolve(); },
    flush: function () { if (pending) push(); }
  };
})();
