// Escopo exclusivo da V2. Nunca armazenar relatórios ou interceptar o push da raiz.
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.mode!=='navigate'||!req.url.startsWith(self.registration.scope))return
 event.respondWith(fetch(req,{cache:'no-store'}).catch(()=>new Response(`
 <!doctype html><html lang="pt-BR"><meta charset="utf-8">
 <meta name="viewport" content="width=device-width,initial-scale=1">
 <title>Dash V2</title>
 <style>body{background:#0c0c0f;color:#edf1f6;font:16px system-ui;margin:25vh 8vw}button{padding:14px;border:0;border-radius:8px;font:inherit}</style>
 <h1>Dash V2</h1><p>Sem conexão. Conecte-se para consultar os dados atuais.</p>
 <button onclick="location.reload()">Tentar de novo</button></html>`,
 {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})))
})
