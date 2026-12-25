const C='flemme-v10';
const A=['./','index.html','manifest.json','icon-192.png','icon-512.png','icon-180.png',
'img/reveil.webp','img/pont.webp','img/pont-une-jambe.webp','img/donkey-kick.webp','img/fire-hydrant.webp','img/abduction.webp','img/marche.webp','img/kinect.webp','img/pesee.webp','ocr/lire.js',
'img/repas-matin.webp','img/repas-midi.webp','img/repas-gouter.webp','img/repas-soir.webp','img/p-ech.webp','img/p-squat.webp','img/p-rdl.webp','img/p-fente.webp','img/p-pompes.webp','img/p-row.webp','img/p-gain.webp','img/c-perc.webp','img/c-palp.webp','img/c-matin.webp','img/c-soir.webp','img/c-cou.webp','img/p-mousse.webp','img/p-serum.webp','img/p-topicrem.webp','img/p-nad.webp','img/p-yeux.webp','img/p-capsule.webp','img/p-spf.webp','img/p-tonique.webp','img/p-retinal.webp'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(A)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;const u=new URL(e.request.url);if(u.origin!==location.origin)return;
  e.respondWith(fetch(e.request,{cache:'no-store'}).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));return r}).catch(()=>caches.match(e.request).then(r=>r||caches.match('index.html'))))});
self.addEventListener('push',e=>{let d={};try{d=e.data?e.data.json():{}}catch(x){d={body:e.data?e.data.text():''}}
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.title||'Le sport de la flemme',{body:d.body||'Ta séance t\'attend !',icon:'icon-192.png',badge:'icon-192.png',data:{url:d.url||'./'}}),
    (async()=>{try{if(self.navigator&&navigator.setAppBadge)await navigator.setAppBadge(d.badge||1)}catch(x){}})()
  ]))});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{for(const c of l){if('focus' in c)return c.focus()}return self.clients.openWindow((e.notification.data&&e.notification.data.url)||'./')}))});
