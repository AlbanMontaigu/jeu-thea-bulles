/* Mode hors ligne : garde tous les fichiers du jeu en cache.
   VERSION suit le numéro de build : écrite par jeux-thea/tools/build.py, jamais à la main. */
const VERSION = 'bulles-20261206-0137-e1ae03';
const FILES = [
  './', './index.html', './style.css', './content.js', './art.js', './logic.js', './game.js', './thea-kit.js',
  './vendor/gsap.min.js', './vendor/Draggable.min.js', './vendor/InertiaPlugin.min.js', './vendor/MotionPathPlugin.min.js', './vendor/Flip.min.js',
  './vendor/howler.core.min.js', './vendor/confetti.browser.js',
  './art/chats/calico.webp', './art/chats/chaton.webp', './art/chats/creme.webp', './art/chats/gris.webp', './art/chats/noir.webp',
  './art/chats/roux.webp', './art/chats/siamois.webp', './art/chats/tabby.webp', './art/chats/tuxedo.webp',
  './sounds/miaou1.wav', './sounds/miaou2.wav', './sounds/miaou3.wav', './sounds/pop.wav', './sounds/hop.wav', './sounds/ronron.wav', './sounds/fete.wav',
  './manifest.json', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// D'abord le réseau (dernière version), sinon le cache (hors ligne). Seulement nos propres fichiers.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return res; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
