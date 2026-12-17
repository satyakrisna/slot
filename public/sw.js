// Static image caching only; never cache API calls, authentication, or player state.
const CACHE='nyros-festival-static-v3';
const STATIC=['/art/realm.webp','/offline.html','/icons/nyros-192.png','/icons/nyros-512.png','/art/nyros.webp','/art/god-sty.webp','/art/festival.webp','/art/symbols.webp'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(STATIC)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('nyros-festival-static-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/'))return;
 if(req.mode==='navigate'){event.respondWith(fetch(req).catch(()=>caches.match('/offline.html')));return;}
 if(STATIC.includes(url.pathname)) event.respondWith(caches.match(req).then(cached=>cached||fetch(req)));
});
