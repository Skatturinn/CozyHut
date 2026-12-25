// Makes the standalone version: everything in one folder, no outside links except the chat library and model, which are fetched once if the player wants them.
import fs from 'node:fs'; import path from 'node:path';
const src = 'game', out = 'docs', V = out + '/vendor'; fs.rmSync(out, { recursive: true, force: true }); fs.cpSync(src, out, { recursive: true }); fs.mkdirSync(V, { recursive: true });
const tj = 'node_modules/', cp = (a, b) => fs.copyFileSync(a, `${V}/${b}`);
for (const e of ['mjs', 'wasm']) cp(`${tj}onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.${e}`, `ort-wasm-simd-threaded.asyncify.${e}`);
cp(tj + 'three/build/three.min.js', 'three.min.js'); for (const w of [500, 600]) cp(`${tj}@fontsource/fredoka/files/fredoka-latin-${w}-normal.woff2`, `fredoka-${w}.woff2`);
cp(tj + '@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2', 'lilita-one.woff2');
fs.writeFileSync(V + '/fredoka.css', `@font-face{font-family:"Lilita One";font-display:swap;src:url(lilita-one.woff2) format("woff2")}\n` + [500, 600].map(w => `@font-face{font-family:Fredoka;font-weight:${w};font-display:swap;src:url(fredoka-${w}.woff2) format("woff2")}`).join('\n'));
let h = fs.readFileSync(out + '/index.html', 'utf8');
h = h.replace(/<link rel="preconnect"[^>]*>\n/, '').replace(/<link rel="stylesheet" href="https:\/\/fonts[^>]*>/, '<link rel="stylesheet" href="vendor/fredoka.css">\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" href="icon-192.png">\n<link rel="apple-touch-icon" href="icon-192.png">\n<meta name="theme-color" content="#62bfe8">\n<meta name="cozy-build" content="standalone">')
  .replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/three[^"]*/, 'vendor/three.min.js').replace('</body>', '<script>if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});</script>\n</body>');
if (/https?:\/\/(?!www\.w3)/.test(h)) throw Error('outside link left in index.html'); fs.writeFileSync(out + '/index.html', h);
fs.writeFileSync(out + '/manifest.webmanifest', JSON.stringify({ name: 'Cozy-Arcane fishing demo', short_name: 'Cozy-Arcane', start_url: './', display: 'standalone', orientation: 'portrait', background_color: '#62bfe8', theme_color: '#62bfe8', icons: [192, 512].map(s => ({ src: `icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose: 'any maskable' })) }, null, 2));
for (const s of [192, 512]) if (fs.existsSync(`icons/icon-${s}.png`)) fs.copyFileSync(`icons/icon-${s}.png`, `${out}/icon-${s}.png`);
fs.writeFileSync(out + '/LICENSES.txt', `Third-party software and model\n\nthree.js 0.160.0: MIT License, Copyright 2010-2023 three.js authors\nTransformers.js 4.3.2: Apache License 2.0, Hugging Face\nONNX Runtime Web: MIT License, Microsoft Corporation\nFredoka and Lilita One fonts: SIL Open Font License 1.1, their project authors\nQwen3.5 chat models (downloaded by the player): Apache License 2.0, Alibaba Cloud\nGemma 4 chat model (downloaded by the player): Apache License 2.0, Google\n\n`
  + [['three.js (MIT)', tj + 'three/LICENSE'], ['Transformers.js (Apache 2.0)', tj + '@huggingface/transformers/LICENSE'], ['Fredoka (OFL 1.1)', tj + '@fontsource/fredoka/LICENSE']].filter(x => fs.existsSync(x[1])).map(([n, f]) => `===== ${n} =====\n${fs.readFileSync(f, 'utf8')}`).join('\n\n'));
const list = fs.readdirSync(out, { recursive: true }).filter(f => fs.statSync(path.join(out, f)).isFile() && f !== 'sw.js' && f !== 'LICENSES.txt').map(f => f.replaceAll('\\', '/'));
fs.writeFileSync(out + '/sw.js', `// Keeps the whole game on the device so it opens without internet. The chat model has its own cache.
const NAME = 'cozy-arcane-${Date.now()}', FILES = ${JSON.stringify(['./', ...list])};
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('cozy-arcane-') && x !== NAME).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin && u.host !== 'cdn.jsdelivr.net') return;
  if (u.host === 'cdn.jsdelivr.net') return e.respondWith(caches.open('cozy-lib').then(async c => (await c.match(e.request.url)) || fetch(e.request).then(r => { if (r.ok) c.put(e.request.url, r.clone()); return r; })));
  const saved = () => caches.open(NAME).then(c => c.match(e.request, { ignoreSearch: true }));
  // Big libraries come from the saved copy. The game itself is checked for updates first, so one refresh is enough.
  e.respondWith(u.pathname.includes('/vendor/') ? saved().then(r => r || fetch(e.request)) : fetch(e.request, { cache: 'no-cache' }).then(r => r.ok ? r : saved().then(x => x || r)).catch(saved)); });
`);
fs.writeFileSync(out + '/.nojekyll', '');
console.log(list.length, 'files');
