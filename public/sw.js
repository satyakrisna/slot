// Static asset caching only; never cache API calls, authentication, or player state.
const CACHE='nyros-festival-static-v6';
const STATIC=['/art/courtyard.webp','/art/spin-jade.webp','/fonts/manrope-regular.woff','/fonts/manrope-bold.woff','/fonts/eczar-bold.woff','/fonts/barlow-bold.woff','/art/profile-jade.webp','/art/profile-tide.webp','/art/profile-emberlord.webp','/art/profile-sakura.webp','/art/profile-lunar.webp','/art/profile-nebula.webp','/art/profile-solar.webp','/art/profile-crystal-knight.webp','/art/profile-obsidian.webp','/art/avatar-billionaire.webp', '/art/avatar-lantern.webp', '/art/avatar-storm.webp', '/art/avatar-sultan.webp', '/art/profile-billionaire.webp', '/art/profile-legend.webp', '/art/profile-mythic.webp','/art/god-banner.webp', '/audio/award-collection.mp3', '/audio/award-first-match.mp3', '/audio/award-triple.mp3', '/audio/award-ultra.mp3', '/audio/combo2.mp3', '/audio/combo3.mp3', '/audio/double.mp3', '/audio/rampage.mp3', '/audio/triple.mp3', '/audio/ultra.mp3','/art/realm.webp','/offline.html','/icons/nyros-192.png','/icons/nyros-512.png','/art/nyros.webp','/art/god-sty.webp','/art/festival.webp','/art/symbols.webp'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(STATIC)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('nyros-festival-static-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/'))return;
 if(req.mode==='navigate'){event.respondWith(fetch(req).catch(()=>caches.match('/offline.html')));return;}
 if(STATIC.includes(url.pathname)) event.respondWith(caches.match(req).then(cached=>cached||fetch(req)));
});
