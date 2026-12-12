/* Cache public application shell only. API requests, images and private data are never cached here. */
const CACHE = 'trip-bloom-shell-v2.7';
const SHELL = ['index.html','api.js','config.js','map-config.js','manifest.webmanifest','icon-192.png','icon-512.png'];
const URLS = SHELL.map(p=>new URL(p,self.registration.scope).href);
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(URLS.map(url=>new Request(url,{cache:"reload"})))));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('trip-bloom-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin)return;
  if(request.mode==='navigate' && (url.pathname===new URL('./',self.registration.scope).pathname || url.pathname===new URL('index.html',self.registration.scope).pathname)){
    // Serve the cached UI immediately. A new deployment uses a new cache version; close/reopen all tabs to update.
    event.respondWith(caches.open(CACHE).then(cache=>cache.match(URLS[0])).then(hit=>hit||fetch(request)));
  } else if(URLS.includes(url.href)){
    event.respondWith(caches.open(CACHE).then(cache=>cache.match(url.href)).then(hit=>hit||fetch(request)));
  }
});
