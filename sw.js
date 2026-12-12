self.addEventListener('install',event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event => {
  const url = new URL(event.request.url);
  const scope = new URL(self.registration.scope);
  if (event.request.method !== 'GET' || url.origin !== scope.origin ||
      !url.pathname.startsWith(scope.pathname + 'exports/') ||
      !/[a-f\d-]{36}\.png$/.test(url.pathname)) return;
  event.respondWith(caches.open('pubg-png-v1').then(async cache => {
    const png = await cache.match(event.request);
    return png || new Response('PNG가 만료됐습니다. 취향표의 PNG 저장에서 다시 만들어 주세요.',{
      status:404,headers:{'Content-Type':'text/plain; charset=utf-8'}
    });
  }));
});
