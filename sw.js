
const VERSION = "2.1.0";

const PREFIX = "jarvis-fusion-offline-";

const CACHE = PREFIX + VERSION;

const FILES = [
    "./index.html",
    "./app.js",
    "./style.css",
    "./manifest.json",
    "./icon-192.png",
    "./icon-512.png",
    "./vision.js",
    "./document.js",
    "./sentinel.js",
    "./voice.js",
    "./android.js",
    "./ui.js",
"./performance.js"
];

const APP_URL = new URL(
    "./index.html",
    self.registration.scope
).href;

const FILE_URLS = FILES.map(file =>
    new URL(
        file,
        self.registration.scope
    ).href
);

// INSTALL OFFLINE ENGINE

self.addEventListener("install", event => {

    event.waitUntil(

        (async () => {

            const cache = await caches.open(CACHE);

            const requests = FILE_URLS.map(url =>
                new Request(url, {
                    cache: "reload"
                })
            );

            await cache.addAll(requests);

            console.log(
                "JARVIS Offline Engine installed:",
                VERSION
            );

        })()
    );
});

// REMOVE OUTDATED APPLICATION CACHES

self.addEventListener("activate", event => {

    event.waitUntil(

        (async () => {

            const keys = await caches.keys();

            await Promise.all(

                keys.filter(key =>

                    (
                        key.startsWith(PREFIX) ||
                        key === "jarvis-ultimate-v1"
                    ) && key !== CACHE

                ).map(key => caches.delete(key))
            );

            await self.clients.claim();

            console.log(
                "JARVIS Offline Engine activated."
            );

        })()
    );
});

// OFFLINE APPLICATION ACCESS

self.addEventListener("fetch", event => {

    const request = event.request;

    if (request.method !== "GET") return;

    const url = new URL(request.url);

    if (url.origin !== self.location.origin) {
        return;
    }

    const isAppNavigation =

        request.mode === "navigate" &&

        (
            url.pathname ===
                new URL(self.registration.scope).pathname ||

            url.pathname ===
                new URL(APP_URL).pathname
        );

    if (
        !isAppNavigation &&
        !FILE_URLS.includes(url.href)
    ) {
        return;
    }

    event.respondWith(

        (async () => {

            const cache = await caches.open(CACHE);

            const target = isAppNavigation
                ? APP_URL
                : request;

            const cached = await cache.match(target);

            if (cached) {
                return cached;
            }

            try {

                return await fetch(request);

            } catch {

                return new Response(
                    "JARVIS resource unavailable offline.",
                    {
                        status: 503,
                        headers: {
                            "Content-Type":
                                "text/plain"
                        }
                    }
                );
            }

        })()
    );
});
