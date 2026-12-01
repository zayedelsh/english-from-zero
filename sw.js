/* إنجليزي من الصفر — offline cache */
const CACHE = 'efz-v29';
const FILES = [
 "index.html",
 "app.js",
 "data.js",
 "stage1.js",
 "audio_ids.js",
 "style.css",
 "theme.css",
 "fonts/thmanyah-sans-Regular.woff2",
 "fonts/thmanyah-sans-Medium.woff2",
 "fonts/thmanyah-sans-Bold.woff2",
 "fonts/thmanyah-sans-Black.woff2",
 "manifest.webmanifest",
 "icon-192.png",
 "icon-512.png",
 "icon.svg"
];


self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function ranged(req, cached) {
  const h = req.headers.get('range');
  if (!h) return cached;
  const m = /bytes=(\d+)-(\d*)/.exec(h);
  if (!m) return cached;
  const buf = await cached.clone().arrayBuffer();
  const start = +m[1];
  const end = m[2] ? +m[2] : buf.byteLength - 1;
  const chunk = buf.slice(start, end + 1);
  return new Response(chunk, {
    status: 206, statusText: 'Partial Content',
    headers: {
      'Content-Type': cached.headers.get('Content-Type') || 'audio/mpeg',
      'Content-Range': 'bytes ' + start + '-' + end + '/' + buf.byteLength,
      'Content-Length': String(chunk.byteLength),
      'Accept-Ranges': 'bytes'
    }
  });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return;
  const url = new URL(req.url);
  const media = /\.(mp3|m4a|png|jpg|jpeg|svg|webp|woff2?)$/i.test(url.pathname);
  e.respondWith((async () => {
    // audio and images: cache first (they never change)
    if (media) {
      const cached = await caches.match(req, { ignoreSearch: true });
      if (cached) return req.headers.get('range') ? ranged(req, cached) : cached;
    }
    // everything else (html, js, css, json): network first, cache only as offline fallback
    try {
      const res = await fetch(req, { cache: 'no-cache' });
      if (res && res.status === 200) {
        const c = await caches.open(CACHE);
        c.put(req, res.clone());
      }
      return res;
    } catch (err) {
      const cached = (await caches.match(req)) || (await caches.match(req, { ignoreSearch: true }));
      if (cached) return req.headers.get('range') ? ranged(req, cached) : cached;
      const idx = await caches.match('index.html');
      return idx || Response.error();
    }
  })());
});
