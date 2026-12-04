(() => {
  if (!("serviceWorker" in navigator)) return;
  const WIPE_KEY = "pf-cache-wiped-v2";
  if (!localStorage.getItem(WIPE_KEY)) {
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(k => k.startsWith("precision-floats-"))
            .map(k => caches.delete(k))
      )
    ).then(() => {
      localStorage.setItem(WIPE_KEY, "1");
      console.log("[temp] cache wiped once");
    });
  }
  const script = document.currentScript;
  const workerURL = new URL("./sw.js", script.src);
  const scopeURL = new URL("./", script.src);

  window.addEventListener("load", () => {
    navigator.serviceWorker.register(workerURL.href, {
      scope: scopeURL.pathname
    }).catch(console.error);
  });
})();