/* Mode hors ligne : garde tous les fichiers du jeu en cache.
   VERSION suit le numéro de build : écrite par jeux-thea/tools/build.py, jamais à la main. */
const VERSION = 'bulles-20261214-0054-75fcbd';
const FILES = [
  './', './index.html', './style.css', './content.js', './art.js', './logic.js', './game.js', './thea-kit.js',
  './vendor/gsap.min.js', './vendor/Draggable.min.js', './vendor/InertiaPlugin.min.js', './vendor/MotionPathPlugin.min.js', './vendor/Flip.min.js',
  './vendor/howler.core.min.js', './vendor/confetti.browser.js',
  './art/dodo.webp',
  './art/chats/abeille.webp', './art/chats/arcenciel.webp', './art/chats/canard.webp', './art/chats/chef.webp', './art/chats/citrouille.webp', './art/chats/dino.webp',
  './art/chats/donut.webp', './art/chats/fraise.webp', './art/chats/grenouille.webp', './art/chats/lapin.webp', './art/chats/licorne.webp', './art/chats/lion.webp',
  './art/chats/magicien.webp', './art/chats/mouton.webp', './art/chats/noel.webp', './art/chats/ourson.webp', './art/chats/papillon.webp', './art/chats/pasteque.webp',
  './art/chats/pingouin.webp', './art/chats/pirate.webp', './art/chats/pompier.webp', './art/chats/princesse.webp', './art/chats/sirene.webp', './art/chats/tournesol.webp',
  './sounds/miaou1.wav', './sounds/miaou2.wav', './sounds/miaou3.wav', './sounds/pop.wav', './sounds/hop.wav', './sounds/ronron.wav', './sounds/fete.wav',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // seulement les caches de CE jeu (« <jeu>-<build> ») : tous les jeux partagent l'origine thea.montaigu.org (14/12/2026)
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION && k.split('-')[0] === VERSION.split('-')[0]).map(k => caches.delete(k))))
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
