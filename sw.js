self.addEventListener('push',event=>{
 const {title,body,url}=event.data.json()
 event.waitUntil(self.registration.showNotification(title,{body,icon:'./icon-192.png',data:url}))
})
self.addEventListener('notificationclick',event=>{
 event.notification.close()
 const url=event.notification.data
 event.waitUntil(clients.openWindow(/^https:\/\/business\.facebook\.com\/billing_hub\/payment_activity\?asset_id=\d+$/.test(url)?url:self.registration.scope))
})
