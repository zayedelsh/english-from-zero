/* إنجليزي من الصفر — offline cache */
const CACHE = 'efz-v4';
const FILES = [
 "app.js",
 "data.js",
 "icon-192.png",
 "icon-512.png",
 "icon.svg",
 "index.html",
 "manifest.webmanifest",
 "style.css",
 "a.mp3",
 "a_s.mp3",
 "b.mp3",
 "b_s.mp3",
 "c.mp3",
 "c_s.mp3",
 "d.mp3",
 "d_s.mp3",
 "e.mp3",
 "e_s.mp3",
 "f.mp3",
 "f_s.mp3",
 "g.mp3",
 "g_s.mp3",
 "h.mp3",
 "h_s.mp3",
 "i.mp3",
 "i_s.mp3",
 "j.mp3",
 "j_s.mp3",
 "k.mp3",
 "k_s.mp3",
 "l.mp3",
 "l_s.mp3",
 "m.mp3",
 "m_s.mp3",
 "n.mp3",
 "n_s.mp3",
 "o.mp3",
 "o_s.mp3",
 "p.mp3",
 "p_s.mp3",
 "q.mp3",
 "q_s.mp3",
 "r.mp3",
 "r_s.mp3",
 "s.mp3",
 "s_s.mp3",
 "t.mp3",
 "t_s.mp3",
 "u.mp3",
 "u_s.mp3",
 "v.mp3",
 "v_s.mp3",
 "w.mp3",
 "w_s.mp3",
 "x.mp3",
 "x_s.mp3",
 "y.mp3",
 "y_s.mp3",
 "z.mp3",
 "z_s.mp3"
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
  e.respondWith((async () => {
    const cached = await caches.match(req, { ignoreSearch: true });
    if (cached) return req.headers.get('range') ? ranged(req, cached) : cached;
    try {
      const res = await fetch(req);
      if (res && res.status === 200) {
        const c = await caches.open(CACHE);
        c.put(req, res.clone());
      }
      return res;
    } catch (err) {
      const idx = await caches.match('index.html');
      return idx || Response.error();
    }
  })());
});
