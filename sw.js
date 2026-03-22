
// RummiPlay Service Worker
var CACHE = 'rummiplay-v1';
var FILES = [
  '/',
  '/index.html',
  '/game.js',
  '/style.css',
  '/icon-192.png',
  '/icon-512.png'
];

// Install — cache files
self.addEventListener('install', function(e){
  e.waitUntil(
    caches.open(CACHE).then(function(cache){
      return cache.addAll(FILES);
    })
  );
  self.skipWaiting();
});

// Activate — clean old caches
self.addEventListener('activate', function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(
        keys.filter(function(k){ return k !== CACHE; })
            .map(function(k){ return caches.delete(k); })
      );
    })
  );
  self.clients.claim();
});

// Fetch — network first, cache fallback
self.addEventListener('fetch', function(e){
  // Skip Firebase and external requests
  if(e.request.url.indexOf('firebase') > -1 ||
     e.request.url.indexOf('googleapis') > -1 ||
     e.request.url.indexOf('gstatic') > -1 ||
     e.request.url.indexOf('fonts') > -1){
    return;
  }
  e.respondWith(
    fetch(e.request)
      .then(function(res){
        // Update cache with fresh response
        var clone = res.clone();
        caches.open(CACHE).then(function(cache){
          cache.put(e.request, clone);
        });
        return res;
      })
      .catch(function(){
        // Offline fallback from cache
        return caches.match(e.request).then(function(cached){
          return cached || caches.match('/index.html');
        });
      })
  );
});