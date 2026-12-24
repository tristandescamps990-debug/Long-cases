/* Offline-opslag voor de GitHub Pages-versie. */
var CACHE = "longcases-pages-v10";
var ASSETS = ["./", "index.html", "manifest.json", "icon-192.png", "icon-512.png", "apple-touch-icon.png"];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(ASSETS.map(function (u) {
      return c.add(new Request(u, { cache: "reload" })).catch(function () {});
    }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) { return k === CACHE ? null : caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url; try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put("index.html", copy); });
      return res;
    }).catch(function () {
      return caches.match("index.html", { ignoreSearch: true }).then(function (m) {
        return m || caches.match("./", { ignoreSearch: true });
      });
    }));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (hit) {
    var net = fetch(req).then(function (res) {
      if (res && res.status === 200 && res.type === "basic") {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
      }
      return res;
    }).catch(function () { return hit; });
    return hit || net;
  }));
});

self.addEventListener("message", function (e) {
  var d = e.data || {};
  var reply = function (m) { if (e.ports && e.ports[0]) e.ports[0].postMessage(m); };
  if (d.type !== "status" && d.type !== "precache") return;
  caches.open(CACHE).then(function (c) {
    return Promise.all(ASSETS.map(function (u) {
      return c.match(new Request(u), { ignoreSearch: true }).then(function (hit) {
        if (hit) return 1;
        if (d.type !== "precache") return 0;
        return c.add(new Request(u, { cache: "reload" })).then(function () { return 1; }).catch(function () { return 0; });
      });
    }));
  }).then(function (arr) {
    var ok = arr.reduce(function (a, b) { return a + b; }, 0);
    reply({ ok: ok, total: ASSETS.length, missing: ok < ASSETS.length });
  }).catch(function () { reply({ ok: 0, total: ASSETS.length, missing: true }); });
});
