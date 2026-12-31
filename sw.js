// שומר את האפליקציה בטלפון כדי שתיפתח גם בלי אינטרנט. להעלות את המספר בכל עדכון.
const C = 'p365-2';
const F = ['./', 'index.html', 'style.css', 'app.js', 'logic.js', 'store.js', 'pose.js', 'icon.png', 'manifest.webmanifest',
  ...['vision_bundle.mjs', 'vision_wasm_internal.js', 'vision_wasm_internal.wasm', 'pose_landmarker_lite.task',
    ...['hebrew', 'latin'].flatMap(l => [`karantina-${l}-700-normal.woff2`, `heebo-${l}-400-normal.woff2`, `heebo-${l}-700-normal.woff2`])].map(f => 'vendor/' + f)];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(F.map(f => new Request(f, { cache: 'reload' }))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(caches.match(e.request).then(r => r || fetch(e.request))); });
