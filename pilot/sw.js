/* HD Pilot – chạy được khi mất mạng; dữ liệu giá luôn lấy bản mới khi có mạng */
var CACHE = 'hd-pilot-v5';
var SHELL = ['/pilot/', '/assets/pilot/pilot.css', '/assets/pilot/engine.js', '/assets/pilot/pilot.js', '/assets/pilot/kb.json',
  '/assets/pilot/pilot-icon-192.png', '/assets/fonts/hdflow-sans-400.woff2', '/assets/fonts/hdflow-sans-700.woff2', '/assets/fonts/hdflow-mono-500.woff2'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.indexOf('/api/') === 0) return;
  e.respondWith(fetch(e.request).then(function (r) {
    var copy = r.clone(); if (r.ok) caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
    return r;
  }).catch(function () { return caches.match(e.request, { ignoreSearch: true }); }));
});
