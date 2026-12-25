const C='sadhama-v46',OFF='sadhama-offline';const SHELL=['/app/','/app/app.css','/app/app.js','/app/verses.json','/app/quotes.json','/app/dana.json','/app/courses.json','/app/articles.json','/app/icon-192.png','/app/plait.svg','/app/unity-main.svg','/app/fonts/cormorant-garamond-latin-600-normal.woff2','/app/fonts/source-sans-3-latin-400-normal.woff2','/timer.html','/library.html','/assets/buddha-eyes.svg','/ask-ananda.html','/read.html','/assets/site.css','/assets/site.js','/assets/timer.js','/assets/reader.js','/assets/ananda.js','/assets/ananda-data.json','/library/catalog.json','/assets/gong/gong-soft.mp3'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>Promise.all(SHELL.map(u=>c.add(u).catch(()=>{})))));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('sadhama-v')&&k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()).then(refreshOffline))});
async function refreshOffline(){try{const c=await caches.open('sadhama-offline');for(const r of await c.keys()){if(new URL(r.url).pathname.startsWith('/library/')){const res=await fetch(r.url,{cache:'no-cache'});if(res.ok)await c.put(r,res)}}}catch(e){}}
// audio from the cache must answer "Range" requests with 206, or iPhones will not play it offline
async function ranged(r,res){const range=r.headers.get('range');if(!range||!res)return res;const blob=await res.blob(),n=blob.size;
 const m=/bytes=(\d*)-(\d*)/.exec(range);let a,b;if(m&&!m[1]&&m[2]){a=Math.max(0,n-+m[2]);b=n-1}else{a=m&&m[1]?+m[1]:0;b=m&&m[2]?+m[2]:n-1}if(b>=n)b=n-1;
 return new Response(blob.slice(a,b+1),{status:206,headers:{'Content-Type':res.headers.get('Content-Type')||'audio/mpeg','Content-Range':`bytes ${a}-${b}/${n}`,'Content-Length':String(b-a+1),'Accept-Ranges':'bytes'}})}
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);
 // course media saved for offline (Downloads): kept without the unlock key; anything not saved goes to the network as before
 if(r.method==='GET'&&u.origin===location.origin&&u.pathname==='/api/media'){const k=new URL(u);k.searchParams.delete('key');e.respondWith(caches.open(OFF).then(c=>c.match(k.pathname+k.search)).then(hit=>hit?ranged(r,hit):fetch(r)).catch(()=>fetch(r)));return}
 if(r.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api/'))return;
 const isStatic=/\/(assets\/(fonts|gong|guided)|library|app\/fonts)\/|\.(png|jpe?g|webp|svg|woff2|mp3)$/.test(u.pathname);
 if(isStatic){e.respondWith(caches.match(u.pathname.endsWith('.mp3')?u.href.split('#')[0]:r,{ignoreSearch:true}).then(hit=>hit?ranged(r,hit):fetch(r).then(res=>{if(res.ok&&res.status===200&&!r.headers.has('range')){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp))}return res})));return}
 e.respondWith(fetch(r,/\.(css|js)$/.test(u.pathname)?{cache:'no-cache'}:{}).then(res=>{if(res.ok){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp))}return res}).catch(()=>caches.match(r,{ignoreSearch:true}).then(hit=>hit||caches.match('/app/'))));});
// opt-in reminders and bells (switched on by the person in the app)
const MSG={bell:{title:'Bell of mindfulness',body:'Stop for a moment. Three mindful breaths.',url:'/app/#bell',tag:'bell'},
 reminder:{title:'Time to sit',body:'Your daily sit is waiting. Even ten minutes is good.',url:'/app/#meditate',tag:'reminder'}};
self.addEventListener('push',e=>{e.waitUntil((async()=>{let kind='bell';try{const id=(await (await caches.open('sadhama-prefs')).match('/push-id'))?.headers.get('x-id');
 if(id){const j=await (await fetch('/api/push/last?id='+encodeURIComponent(id))).json();kind=j.kind||kind}}catch(x){}
 const m=MSG[kind]||MSG.bell;return self.registration.showNotification(m.title,{body:m.body,tag:m.tag,icon:'/app/icon-192.png',badge:'/app/icon-192.png',data:{url:m.url},silent:false})})())});
self.addEventListener('notificationclick',e=>{e.notification.close();const url=e.notification.data&&e.notification.data.url||'/app/';
 e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(ws=>{for(const w of ws){if(w.url.includes('/app/')){w.navigate(url);return w.focus()}}return clients.openWindow(url)}))});