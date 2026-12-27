// 離線快取：把整個 App 存在手機，沒網路也能打開。
// 不用維護檔案清單，會從 index.html 開始自動找出所有用到的檔案。
// 有新版時整批換掉，不會新舊檔案混用；頁面會收到 'updated' 通知。
const PREFIX = 'app-';
const FONTS = 'fonts';
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const ROOT = new URL('./', self.location).href;

// 下載 App 的所有檔案，回傳 Map(網址 → Response)；任何一個失敗就整批放棄
async function download() {
  const files = new Map();
  let queue = [ROOT];
  while (queue.length) {
    const found = await Promise.all(queue.map(async url => {
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`${res.status} ${url}`);
      files.set(url, res.clone());
      const type = res.headers.get('content-type') || '';
      if (type.includes('html')) return links(await res.text(), /<(?:script|link)\b[^>]*?(?:src|href)="([^"]+)"/g, url);
      if (type.includes('javascript')) return links(await res.text(), /^\s*(?:import|\} from|.*? from) '(\.[^']+)'/gm, url);
      return [];
    }));
    queue = [...new Set(found.flat())].filter(u => !files.has(u));
  }
  return files;
}
function links(text, pattern, base) {
  return [...text.matchAll(pattern)].map(m => new URL(m[1], base).href).filter(u => u.startsWith(ROOT));
}

const currentName = async () => (await caches.keys()).filter(k => k.startsWith(PREFIX)).sort().at(-1);

async function store(files) {
  const old = (await caches.keys()).filter(k => k.startsWith(PREFIX));
  const temp = await caches.open('incoming');
  await Promise.all([...files].map(([url, res]) => temp.put(url, res.clone())));
  const cache = await caches.open(PREFIX + Date.now());
  await Promise.all([...files].map(([url, res]) => cache.put(url, res)));
  await Promise.all([...old, 'incoming'].map(k => caches.delete(k)));
}

// 和目前的版本比對，有任何檔案不同才更新
async function update() {
  const files = await download();
  const name = await currentName();
  const cache = name && await caches.open(name);
  let same = !!cache && (await cache.keys()).length === files.size;
  for (const [url, res] of files) {
    if (!same) break;
    const saved = await cache.match(url);
    same = !!saved && await saved.text() === await res.clone().text();
  }
  if (!same) await store(files);
  return !same;
}

self.addEventListener('install', e => e.waitUntil(update().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('message', e => {
  if (e.data !== 'check-update') return;
  e.waitUntil(update()
    .then(changed => { if (changed) e.source.postMessage('updated'); })
    .catch(() => {})); // 沒網路就下次再檢查
});

self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (request.url.startsWith(ROOT)) e.respondWith(fromApp(request));
  else if (FONT_HOSTS.includes(url.host)) e.respondWith(fromFonts(request));
  // 其他（Supabase、Gemini）直接走網路
});
async function fromApp(request) {
  const name = await currentName();
  const key = request.mode === 'navigate' && new URL(request.url).pathname.replace(/index\.html$/, '') === new URL(ROOT).pathname ? ROOT : request.url;
  return (name && await (await caches.open(name)).match(key)) || fetch(request);
}
async function fromFonts(request) {
  const cache = await caches.open(FONTS);
  const saved = await cache.match(request);
  if (saved) return saved;
  const res = await fetch(request);
  if (res.ok || res.type === 'opaque') await cache.put(request, res.clone());
  return res;
}
