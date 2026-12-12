/* Glossopoeia Studio service worker.
   Online: the app's own files always come from the network, so a new version shows up on the next
   load with nothing to tap. Offline (or a very slow network): the last copy from the cache is used. */
var CACHE = "conlang-glosso-36";
var CORE = ["./index.html", "./style.css", "./evolve.js", "./tags.js", "./phono.js", "./tutorial.js", "./app.js", "./xlsx.js", "./chart.js", "./pdf.js", "./translate.js", "./sounds.js", "./cloud.js", "./theme.js", "./manifest.webmanifest", "./example.json", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-512.png", "./icons/apple-touch-icon.png", "./icons/favicon-64.png"];
self.addEventListener("install", function (e) {
  self.skipWaiting();   // take over straight away: no "update available" step
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(CORE.map(function (f) { return new Request(f, { cache: "reload" }); })); }).catch(function () {}));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf("conlang-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("message", function (e) { if (e.data === "skipWaiting") self.skipWaiting(); });

function save(req, res) { if (res && res.ok && res.type === "basic") { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); } return res; }
/* network first, cache when offline; a slow network falls back to the cache after a few seconds */
function fresh(req, cacheKey) {
  return new Promise(function (resolve) {
    var done = false;
    var timer = setTimeout(function () { caches.match(cacheKey || req, { ignoreSearch: true }).then(function (hit) { if (hit && !done) { done = true; resolve(hit); } }); }, 4000);
    fetch(req, { cache: "no-cache" }).then(function (res) {
      clearTimeout(timer); save(cacheKey ? new Request(cacheKey) : req, res);
      if (!done) { done = true; resolve(res); }
    }).catch(function () {
      clearTimeout(timer);
      caches.match(cacheKey || req, { ignoreSearch: true }).then(function (hit) { if (!done) { done = true; resolve(hit || new Response("Offline", { status: 503 })); } });
    });
  });
}
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === "navigate") { e.respondWith(fresh(req, "./index.html")); return; }
  if (/\.(js|css|json|html|webmanifest)$/.test(url.pathname)) { e.respondWith(fresh(req)); return; }
  // icons and other static files: the cache is fine
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (hit) { return hit || fetch(req).then(function (res) { return save(req, res); }); }));
});
