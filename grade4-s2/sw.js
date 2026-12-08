// يعمل الكتاب دون إنترنت: كلُّ ملفٍّ يُحفظ في الذاكرة المؤقتة ويُقدَّم منها
const CACHE = 'social4s2-book-v6';
const CORE = ['./js/pen.js', "./", "./index.html", "./manifest.webmanifest", "./precache.json", "./fonts/tajawal.css", "./js/addons/controls/OrbitControls.js", "./js/app.js", "./js/data.js", "./js/kit3d.js", "./js/lesson.js", "./js/models.js", "./js/offline.js", "./js/practice.js", "./js/three.module.min.js", "./lessons/fonts/tajawal.css", "./lessons/index.html", "./lessons/js/app.js", "./lessons/js/data.js", "./lessons/js/kit.js", "./lessons/js/nafes.js", "./lessons/js/play.js", "./lessons/js/tts.js", "./lessons/js/units/index.js", "./lessons/js/units/u5.js", "./lessons/js/units/u6.js", "./lessons/js/units/u7.js", "./lessons/js/units/u8.js", "./lessons/js/units/u9.js"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(CORE.map(u => c.add(u)))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(CACHE.replace(/v\d+$/, '')) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(hit => hit || fetch(r).then(res => {
    if (res && res.ok && new URL(r.url).origin === location.origin) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); }
    return res;
  }).catch(() => r.mode === 'navigate' ? caches.match('./index.html') : Response.error())));
});
