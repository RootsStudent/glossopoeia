/* Conlang Workbench service worker: works offline, updates when a new version is uploaded. */
var CACHE = "conlang-glosso-30";
var CORE = ["./index.html", "./style.css", "./evolve.js", "./tags.js", "./phono.js", "./tutorial.js", "./app.js", "./xlsx.js", "./chart.js", "./pdf.js", "./translate.js", "./sounds.js", "./cloud.js", "./theme.js", "./manifest.webmanifest", "./example.json", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-512.png", "./icons/apple-touch-icon.png", "./icons/favicon-64.png"];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(CORE.map(function (f) { return new Request(f, { cache: "reload" }); })); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf("conlang-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("message", function (e) { if (e.data === "skipWaiting") self.skipWaiting(); });
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  /* the site's published languages: always try the network first so visitors see updates */
  if (/\/published\.json$/.test(url.pathname)) {
    e.respondWith(fetch(req).then(function (res) { if (res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); } return res; }).catch(function () { return caches.match(req).then(function (hit) { return hit || new Response("", { status: 404 }); }); }));
    return;
  }
  if (req.mode === "navigate") {
    e.respondWith(caches.match("./index.html").then(function (hit) { return hit || fetch(req); }).catch(function () { return fetch(req); }));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (hit) {
    return hit || fetch(req).then(function (res) {
      if (res.ok && res.type === "basic") { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
      return res;
    });
  }));
});
