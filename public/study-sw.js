// Navigation stays network-first. Never cache signed-in pages, AI responses or files.
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || request.mode !== "navigate") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !["/","/quiz","/progress","/companion","/planner","/settings"].includes(url.pathname)) return;
  event.respondWith(fetch(request).catch(() => new Response(
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Cognexa offline</title><body style="font:18px system-ui;background:#f8f5ed;color:#35463b;margin:12%"><h1>Cognexa</h1><p>You’re offline. Reconnect to open your study space.</p><a href="">Try again</a></body></html>',
    {headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}}
  )));
});
