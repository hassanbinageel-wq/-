// يُبقي المتجر مفتوحاً عند انقطاع الإنترنت: الصفحات من الشبكة أولاً، وآخر نسخة محفوظة عند الانقطاع فقط.
// لا تُحفظ لوحة التحكم ولا صفحات الحساب والطلبات (بيانات شخصية).
const V = 'zuhr-1'
const PAGES = `${V}-pages`
const FILES = `${V}-files`
const PRIVATE = /^\/(admin|api|account|order|track|checkout)(\/|$)/
const FILE = /^\/(_next\/static|fonts|brand|flags|demo|media)\//
const LIMIT = { [PAGES]: 40, [FILES]: 220 }

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(PAGES).then((c) => c.add('/offline.html')).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => !k.startsWith(V)).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})

async function put(name, req, res) {
  const c = await caches.open(name)
  await c.put(req, res)
  const keys = (await c.keys()).filter((k) => !k.url.endsWith('/offline.html'))
  await Promise.all(keys.slice(0, Math.max(0, keys.length - LIMIT[name])).map((k) => c.delete(k)))
}

async function clearPages() {
  const c = await caches.open(PAGES)
  await Promise.all((await c.keys()).filter((k) => !k.url.endsWith('/offline.html')).map((k) => c.delete(k)))
}

async function page(e) {
  const keep = !PRIVATE.test(new URL(e.request.url).pathname)
  try {
    const res = await fetch(e.request)
    if (keep && res.ok && !res.redirected) e.waitUntil(put(PAGES, e.request.url, res.clone()))
    return res
  } catch {
    const c = await caches.open(PAGES)
    return (keep && (await c.match(e.request.url))) || (await c.match('/offline.html'))
  }
}

async function file(e) {
  const hit = await caches.match(e.request)
  if (hit) return hit
  const res = await fetch(e.request)
  if (res.status === 200) e.waitUntil(put(FILES, e.request, res.clone()))
  return res
}

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url)
  if (u.origin !== self.location.origin) return
  // دخول الحساب أو الخروج منه: تُحذف النسخ حتى لا يبقى اسم صاحبها
  if (e.request.method !== 'GET') {
    if (/^\/api\/(account|admin)\//.test(u.pathname)) e.waitUntil(clearPages())
    return
  }
  if (e.request.mode === 'navigate') e.respondWith(page(e))
  else if (FILE.test(u.pathname)) e.respondWith(file(e))
})
