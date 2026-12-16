const C='flemme-v4';
const A=['./','index.html','manifest.json','icon-192.png','icon-512.png','icon-180.png',
'img/reveil.webp','img/pont.webp','img/pont-une-jambe.webp','img/donkey-kick.webp','img/fire-hydrant.webp','img/abduction.webp','img/marche.webp','img/kinect.webp','img/pesee.webp','ocr/lire.js',
'img/repas-matin.webp','img/repas-midi.webp','img/repas-gouter.webp','img/repas-soir.webp'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(A)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;e.respondWith(fetch(e.request).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));return r}).catch(()=>caches.match(e.request)))});
