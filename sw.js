const CACHE='smart-brain-v8-9';const FILES=['./','./index.html','./styles.css','./app.js','./power-tools.js','./manifest.webmanifest','./icons/icon-192.svg','./icons/icon-512.svg','./icons/icon-maskable-512.svg'];self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;
 const request=e.request;
 e.respondWith((async()=>{
  const cached=await caches.match(request);
  if(request.mode==='navigate'){
   try{const fresh=await fetch(request);if(fresh.ok){const copy=fresh.clone();caches.open(CACHE).then(c=>c.put(request,copy))}return fresh}
   catch{return cached||caches.match('./index.html')}
  }
  if(cached)return cached;
  try{const fresh=await fetch(request);if(fresh.ok){const copy=fresh.clone();caches.open(CACHE).then(c=>c.put(request,copy))}return fresh}
  catch{return caches.match('./index.html')}
 })());
});