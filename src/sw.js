(() => {
  const CACHE_NAME = "pf-audio-v4";
  const inflight = new Map();

  const isAudio = (url) =>
    /\.(wav|mp3|ogg|opus|m4a|aac|flac)$/i.test(
      new URL(url).pathname
    );

  const getAudio = async (request) => {
    const cache = await caches.open(CACHE_NAME);
    const key = new Request(request.url);

    const cached = await cache.match(key);

    if (cached) return cached;

    if (!inflight.has(request.url)) {
      const headers = new Headers(request.headers);
      headers.delete("range");

      const fullRequest = new Request(request, {
        headers,
        cache: "no-cache"
      });

      const promise = fetch(fullRequest)
        .then((response) => {
          if (response.ok && response.status === 200) {
            // Fire-and-forget: do not block the response on cache write.
            cache.put(key, response.clone()).catch((err) =>
              console.warn("Cache put failed:", err)
            );
          }
          return response;
        })
        .finally(() => inflight.delete(request.url));

      inflight.set(request.url, promise);
    }

    return inflight.get(request.url);
  };

  const getRangeResponse = async (response, rangeHeader) => {
    const blob = await response.blob();
    const size = blob.size;

    const match = rangeHeader.match(/bytes=(\d*)-(\d*)/);

    if (!match) {
      return new Response(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${size}` }
      });
    }

    let start = match[1] ? Number(match[1]) : null;
    let end = match[2] ? Number(match[2]) : null;

    if (start === null) {
      const suffixLength = end;
      start = Math.max(size - suffixLength, 0);
      end = size - 1;
    } else {
      end = end === null ? size - 1 : Math.min(end, size - 1);
    }

    if (start >= size || start > end) {
      return new Response(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${size}` }
      });
    }

    const chunk = blob.slice(start, end + 1);

    return new Response(chunk, {
      status: 206,
      headers: {
        "Content-Type": response.headers.get("Content-Type") || "audio/mpeg",
        "Content-Length": String(chunk.size),
        "Content-Range": `bytes ${start}-${end}/${size}`,
        "Accept-Ranges": "bytes"
      }
    });
  };

  self.addEventListener("install", (event) => {
    event.waitUntil(self.skipWaiting());
  });

  self.addEventListener("activate", (event) => {
    event.waitUntil(
      Promise.all([
        self.clients.claim(),
        caches.keys().then((keys) =>
          Promise.all(
            keys
              .filter((key) =>
                key.startsWith("pf-audio-") &&
                key !== CACHE_NAME
              )
              .map((key) => caches.delete(key))
          )
        )
      ])
    );
  });

  self.addEventListener("fetch", (event) => {
    const request = event.request;

    if (
      request.method !== "GET" ||
      !isAudio(request.url) ||
      new URL(request.url).origin !== self.location.origin
    ) return;

    event.respondWith(
      (async () => {
        const response = await getAudio(request);

        if (request.headers.has("range") && response.status === 200) {
          return getRangeResponse(
            response,
            request.headers.get("range")
          );
        }

        return response;
      })().catch(() => new Response(null, { status: 503 }))
    );
  });
})();