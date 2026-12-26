// Çevrimdışı çalışma: uygulama dosyalarını önbelleğe alır.
const CACHE = 'tesis-denetim-v58';
// Takip sayfasının PDF okuyucusu büyük (1,8 MB) ve değişmez: ayrı önbellekte durur, her sürümde yeniden inmez.
const PDFJS = 'tesis-denetim-pdfjs-4.10.38';
const PDFJS_FILES = ['pdfjs/pdf.min.mjs', 'pdfjs/pdf.worker.min.mjs'];
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'checklists.js', 'eksik.js', 'word.js', 'cizelge-yazi.js', 'cizelge.js', 'rapor-yazi.js', 'rapor-pdf.js', 'takip.js', 'ozel.js', 'kapasite.js', 'depolama.js', 'yedek.js', 'toplu.js', 'kilit.js', 'ayar.js', 'manifest.json', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== PDFJS).map(k => caches.delete(k)))).then(() => self.clients.claim()));
  // Arka planda indirilir; inmezse uygulama yine çalışır, ilk kullanımda yeniden denenir
  caches.open(PDFJS).then(async c => { for (const f of PDFJS_FILES) if (!(await c.match(f))) await c.add(f); }).catch(() => {});
});
// Önce önbellekten sun, arka planda güncelle
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (e.request.url.includes('/pdfjs/')) {
    e.respondWith(caches.open(PDFJS).then(async c => await c.match(e.request) || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; })));
    return;
  }
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
